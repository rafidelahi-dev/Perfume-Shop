-- Footer social links, managed by the superadmin. Public read; writes only via service role (admin API).
create table if not exists public.site_socials (
  platform text primary key check (platform in ('facebook','instagram','youtube','tiktok','threads','x')),
  url text not null check (url ~* '^https://'),
  updated_at timestamptz not null default now()
);
alter table public.site_socials enable row level security;
create policy site_socials_public_read on public.site_socials for select using (true);
