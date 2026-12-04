-- Detailed pricing mode: per-seller cost recipe (waste, cost lines, margin). Owner-only RLS on seller_settings already covers these columns.
alter table public.seller_settings
  add column if not exists pricing_mode text not null default 'simple' check (pricing_mode in ('simple', 'detailed')),
  add column if not exists cost_recipe jsonb;

-- Per-listing overrides of cost lines: { "<ml>": { "<lineId>": amount } }
alter table public.listing_costs add column if not exists line_overrides jsonb;
