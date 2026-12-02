-- Seller tools: private costs + default pricing rules. Owner-only RLS (listings is publicly readable,
-- so cost data must NOT live on that table).
create table if not exists public.seller_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  default_margin_pct numeric not null default 20 check (default_margin_pct >= 0 and default_margin_pct <= 500),
  round_to integer not null default 10 check (round_to in (1, 5, 10, 50, 100)),
  per_ml_rate numeric check (per_ml_rate is null or per_ml_rate > 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.listing_costs (
  listing_id uuid primary key references public.listings(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  cost_total numeric not null check (cost_total > 0),
  cost_bottle_ml numeric check (cost_bottle_ml is null or cost_bottle_ml > 0),
  updated_at timestamptz not null default now()
);
create index if not exists listing_costs_user_idx on public.listing_costs(user_id);

alter table public.seller_settings enable row level security;
alter table public.listing_costs enable row level security;

create policy seller_settings_owner on public.seller_settings
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- also require that the listing belongs to the caller, so nobody can attach a cost to someone else's listing
create policy listing_costs_owner on public.listing_costs
  for all using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.listings l where l.id = listing_id and l.user_id = (select auth.uid()))
  );
