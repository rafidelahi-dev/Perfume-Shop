-- Shop pictures, price-drop alerts, and shareable perfume shelves. Additive only.

-- 1. The picture each shop shows for its product ------------------------------
alter table public.shop_offers add column if not exists image_url text;

-- 2. "Tell me when the price drops" -------------------------------------------
create table if not exists public.price_alerts (
  id           uuid primary key default gen_random_uuid(),
  perfume_id   uuid not null references public.perfumes(id) on delete cascade,
  user_id      uuid references public.profiles(id) on delete cascade,
  email        text,
  baseline     jsonb not null default '{}',   -- size in ml -> cheapest price when the person asked
  created_at   timestamptz not null default now(),
  notified_at  timestamptz,
  notified_via text check (notified_via in ('sms', 'email')),
  attempts     int not null default 0,
  last_error   text,
  constraint price_alerts_has_contact check (user_id is not null or email is not null)
);
create unique index if not exists price_alerts_open_uniq
  on public.price_alerts (user_id, perfume_id) where user_id is not null and notified_at is null;
create unique index if not exists price_alerts_open_guest_uniq
  on public.price_alerts (email, perfume_id) where email is not null and notified_at is null;
create index if not exists price_alerts_perfume_idx on public.price_alerts (perfume_id);
-- Server only: it holds people's email addresses.
alter table public.price_alerts enable row level security;
revoke all on public.price_alerts from anon, authenticated;

-- 3. Shelves ------------------------------------------------------------------
-- A shelf item is a catalogue perfume (perfume_id) or, as before, one the person typed in with their own photo.
alter table public.user_perfumes add column if not exists perfume_id uuid references public.perfumes(id) on delete set null;
create unique index if not exists user_perfumes_once on public.user_perfumes (user_id, perfume_id);
create index if not exists user_perfumes_perfume_idx on public.user_perfumes (perfume_id);
-- Private until the person turns sharing on.
alter table public.profiles add column if not exists shelf_public boolean not null default false;

-- Run this part AFTER the app with /api/notify?job=prices is live. Every day at 04:00 UTC (10:00 Dhaka).
-- do $do$
-- declare secret text := (select substring(command from 'Bearer ([^'']+)') from cron.job where jobname = 'weekly-digest');
-- begin
--   if secret is null then raise exception 'weekly-digest job not found, cannot copy the secret'; end if;
--   perform cron.schedule('price-drops', '0 4 * * *', format($$
--     select net.http_post(
--       url := 'https://www.cloudperfumebd.com/api/notify?job=prices',
--       headers := jsonb_build_object('Authorization', 'Bearer %s', 'Content-Type', 'application/json'),
--       body := '{}'::jsonb, timeout_milliseconds := 60000)
--     where exists (select 1 from public.price_alerts where notified_at is null and attempts < 5);
--   $$, secret));
-- end $do$;
-- To stop:  select cron.unschedule('price-drops');
