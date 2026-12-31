-- Seller notifications (bell icon). Run once in the Supabase SQL editor, before deploying.
-- Rows are written only by the server (buyer notes) and by the trigger below (seller reviews).

create table if not exists public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  kind       text not null check (kind in ('review', 'note')),
  ref        uuid not null default gen_random_uuid(), -- the review id, for kind = 'review'
  body       text not null check (char_length(body) <= 500),
  href       text not null,
  read_at    timestamptz,
  created_at timestamptz not null default now(),
  unique (kind, ref)
);
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);

alter table public.notifications enable row level security;
drop policy if exists notifications_select_own on public.notifications;
create policy notifications_select_own on public.notifications
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists notifications_update_own on public.notifications;
create policy notifications_update_own on public.notifications
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
-- The only thing a user may change is "I have read this".
revoke insert, update, delete on public.notifications from anon, authenticated;
grant update (read_at) on public.notifications to authenticated;

-- One notification per review: adding a comment to a star rating updates it and marks it unread again.
create or replace function public.notify_seller_review() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    delete from notifications where kind = 'review' and ref = old.id;
    return old;
  end if;
  if new.is_hidden then
    delete from notifications where kind = 'review' and ref = new.id;
    return new;
  end if;
  -- Reports and other moderation changes are not news for the seller.
  if tg_op = 'UPDATE' then
    if new.rating = old.rating and new.comment is not distinct from old.comment and new.is_hidden = old.is_hidden then
      return new;
    end if;
  end if;
  insert into notifications (user_id, kind, ref, body, href)
  values (
    new.seller_id, 'review', new.id,
    left(coalesce((select username from profiles where id = new.reviewer_id), 'A member')
         || ' rated you ' || new.rating || '/5' || coalesce(': ' || new.comment, ''), 500),
    coalesce('/perfumes/' || (select username from profiles where id = new.seller_id) || '#reviews', '/dashboard')
  )
  on conflict (kind, ref) do update set body = excluded.body, read_at = null, created_at = now();
  return new;
end $$;

drop trigger if exists seller_reviews_notify_trg on public.seller_reviews;
create trigger seller_reviews_notify_trg
  after insert or update or delete on public.seller_reviews
  for each row execute function public.notify_seller_review();
