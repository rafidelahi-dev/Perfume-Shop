-- Seller tools part 2: drafts (import rows still missing photos), private sales log, nudge log.
-- Drafts live in their own table on purpose: public listing pages, the feed and the perfume_score
-- trigger never see them. All three tables are owner-only (nudges: service role only).
create table if not exists public.listing_drafts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists listing_drafts_user_idx on public.listing_drafts(user_id);

create table if not exists public.listing_sales (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  listing_id uuid references public.listings(id) on delete set null,
  size_ml numeric check (size_ml is null or size_ml > 0),
  qty integer not null default 1 check (qty between 1 and 1000),
  price numeric not null check (price > 0),
  sold_at timestamptz not null default now()
);
create index if not exists listing_sales_user_idx on public.listing_sales(user_id, sold_at desc);
create index if not exists listing_sales_listing_idx on public.listing_sales(listing_id);

create table if not exists public.seller_nudges (
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null,
  sent_at timestamptz not null default now()
);
create index if not exists seller_nudges_user_idx on public.seller_nudges(user_id, sent_at desc);

alter table public.listing_drafts enable row level security;
alter table public.listing_sales enable row level security;
alter table public.seller_nudges enable row level security; -- no policies: service role only

create policy listing_drafts_owner on public.listing_drafts
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy listing_sales_owner on public.listing_sales
  for all using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and (listing_id is null or exists (select 1 from public.listings l where l.id = listing_id and l.user_id = (select auth.uid())))
  );
