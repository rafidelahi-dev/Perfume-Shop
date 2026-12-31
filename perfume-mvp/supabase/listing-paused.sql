-- Lets a seller pause a listing ("not selling for now"). Run once in the Supabase SQL editor.
alter table public.listings
  drop constraint if exists listings_status_check;
alter table public.listings
  add constraint listings_status_check check (status in ('available', 'sold', 'paused'));
