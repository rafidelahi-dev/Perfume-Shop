-- Notify Me automation, prices from other Bangladeshi shops, per-listing views for sellers.
-- Additive only. Schedules are in notify-and-shop-prices-cron.sql and run after the app is deployed.

-- 1. Notify Me -------------------------------------------------------------
alter table public.demand_requests
  add column if not exists notified_at  timestamptz,
  add column if not exists notified_via text check (notified_via in ('sms', 'email', 'manual')),
  add column if not exists listing_id   uuid references public.listings(id) on delete set null,
  add column if not exists attempts     int not null default 0,
  add column if not exists last_error   text;

-- One open request per person, perfume and kind.
create unique index if not exists demand_requests_open_uniq
  on public.demand_requests (user_id, perfume_id, request_type)
  where user_id is not null and notified_at is null;

-- Signed-in requests go through /api/demand (service role). Without this, anyone could
-- insert a request in another person's name and make the site text them.
alter policy demand_requests_public_insert on public.demand_requests with check (user_id is null);

alter table public.perfume_alerts add column if not exists notified_at timestamptz;
alter table public.perfume_alerts add column if not exists attempts int not null default 0;

-- 2. Other shops' prices ----------------------------------------------------
create table if not exists public.shop_offers (
  id          uuid primary key default gen_random_uuid(),
  perfume_id  uuid not null references public.perfumes(id) on delete cascade,
  shop        text not null,
  product_key text not null,             -- the shop's product id; an approve/reject covers all its sizes
  url         text not null,
  title       text not null,
  size_ml     numeric,
  price       numeric not null check (price > 0),
  in_stock    boolean not null,
  status      text not null default 'auto' check (status in ('auto', 'review', 'approved', 'rejected')),
  checked_at  timestamptz not null default now(),
  unique (shop, url)
);
create index if not exists shop_offers_perfume_idx on public.shop_offers (perfume_id) where status in ('auto', 'approved');
create index if not exists shop_offers_review_idx on public.shop_offers (shop, product_key) where status <> 'auto';
alter table public.shop_offers enable row level security;
drop policy if exists shop_offers_public_read on public.shop_offers;
create policy shop_offers_public_read on public.shop_offers for select to anon, authenticated
  using (status in ('auto', 'approved'));
revoke all on public.shop_offers from anon, authenticated;
grant select on public.shop_offers to anon, authenticated;

-- 3. Views and contact clicks per listing, last 30 days, people only ----------
create or replace function public.listing_stats(p_user uuid)
returns table (listing_id uuid, views bigint, visitors bigint, contacts bigint)
language sql stable security definer set search_path = public as $$
  select l.id,
         count(*) filter (where e.event = 'view_item'),
         count(distinct e.session_id) filter (where e.event = 'view_item'),
         count(*) filter (where e.event = 'contact_seller')
  from listings l
  left join site_events e
    on e.event in ('view_item', 'contact_seller')
   and e.created_at > now() - interval '30 days'
   and not coalesce(e.is_bot, false)
   and split_part(e.path, '/', 4) = l.id::text
  where l.user_id = p_user
  group by l.id;
$$;
revoke all on function public.listing_stats(uuid) from public, anon, authenticated;
grant execute on function public.listing_stats(uuid) to service_role;

-- Perfumes people ask for or keep looking at (last 30 days). Shown to sellers as counts only.
create or replace function public.wanted_perfumes()
returns table (perfume_id uuid, slug text, name text, brand text, requests bigint, viewers bigint)
language sql stable security definer set search_path = public as $$
  with r as (
    select d.perfume_id, count(*) n from demand_requests d where d.notified_at is null group by 1
  ), v as (
    select split_part(e.path, '/', 3) slug, count(distinct e.session_id) n from site_events e
    where e.event = 'page_view' and e.path like '/fragrance/%'
      and e.created_at > now() - interval '30 days' and not coalesce(e.is_bot, false)
    group by 1
  )
  select p.id, p.slug, p.name, p.brand, coalesce(r.n, 0), coalesce(v.n, 0)
  from perfumes p left join r on r.perfume_id = p.id left join v on v.slug = p.slug
  where not p.is_hidden and (r.n > 0 or v.n >= 2)
  order by coalesce(r.n, 0) * 5 + coalesce(v.n, 0) desc, p.name
  limit 100;
$$;
revoke all on function public.wanted_perfumes() from public, anon, authenticated;
grant execute on function public.wanted_perfumes() to service_role;

-- 4. Guests leave an email instead of logging in (never a phone number) -------
alter table public.demand_requests add column if not exists email text;
create unique index if not exists demand_requests_open_guest_uniq
  on public.demand_requests (email, perfume_id, request_type) where email is not null and notified_at is null;
alter table public.perfume_alerts alter column user_id drop not null;
alter table public.perfume_alerts add column if not exists email text;
alter table public.perfume_alerts drop constraint if exists perfume_alerts_has_contact;
alter table public.perfume_alerts add constraint perfume_alerts_has_contact check (user_id is not null or email is not null);
create unique index if not exists perfume_alerts_open_guest_uniq
  on public.perfume_alerts (email, query) where email is not null and notified_at is null;

-- 5. Price history: one row each time a shop's price or stock changes ---------
create table if not exists public.shop_price_history (
  id bigint generated always as identity primary key,
  shop text not null,
  url text not null,
  perfume_id uuid references public.perfumes(id) on delete cascade,
  size_ml numeric,
  price numeric not null,
  in_stock boolean not null,
  recorded_at timestamptz not null default now()
);
create index if not exists shop_price_history_perfume_idx on public.shop_price_history (perfume_id, recorded_at);
create index if not exists shop_price_history_url_idx on public.shop_price_history (shop, url, recorded_at desc);
alter table public.shop_price_history enable row level security;
revoke all on public.shop_price_history from anon, authenticated;

create or replace function public.record_shop_price() returns trigger
language plpgsql security definer set search_path = '' as $$
declare last record;
begin
  if tg_op = 'UPDATE' and new.price is not distinct from old.price and new.in_stock is not distinct from old.in_stock
     and new.perfume_id is not distinct from old.perfume_id then
    return null;
  end if;
  -- A product that vanished from the feed and came back unchanged is not a price change.
  select h.price, h.in_stock, h.perfume_id into last from public.shop_price_history h
    where h.shop = new.shop and h.url = new.url order by h.recorded_at desc, h.id desc limit 1;
  if not found or last.price is distinct from new.price or last.in_stock is distinct from new.in_stock
     or last.perfume_id is distinct from new.perfume_id then
    insert into public.shop_price_history (shop, url, perfume_id, size_ml, price, in_stock)
    values (new.shop, new.url, new.perfume_id, new.size_ml, new.price, new.in_stock);
  end if;
  return null;
end $$;
revoke all on function public.record_shop_price() from public, anon, authenticated;
drop trigger if exists shop_offers_price_history on public.shop_offers;
create trigger shop_offers_price_history after insert or update on public.shop_offers
  for each row execute function public.record_shop_price();

insert into public.shop_price_history (shop, url, perfume_id, size_ml, price, in_stock, recorded_at)
select o.shop, o.url, o.perfume_id, o.size_ml, o.price, o.in_stock, o.checked_at from public.shop_offers o
where not exists (select 1 from public.shop_price_history h where h.shop = o.shop and h.url = o.url);
