-- First-party event log for the superadmin dashboard (live feed, "who is on the site").
-- No names/emails/phones: only an anonymous per-tab session id, event name, path and small meta.
create table if not exists public.site_events (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  event       text not null,
  path        text,
  session_id  text,
  meta        jsonb
);
create index if not exists site_events_created_idx on public.site_events (created_at desc);
create index if not exists site_events_event_idx on public.site_events (event, created_at desc);
-- RLS on with no policies: only the service role (our /api/events and admin routes) can touch it.
alter table public.site_events enable row level security;

-- Housekeeping: keep 90 days. Called from the dashboard API (service role).
create or replace function public.prune_site_events() returns void language sql security definer set search_path = public as $$
  delete from site_events where created_at < now() - interval '90 days';
$$;
revoke all on function public.prune_site_events() from public, anon, authenticated;
