-- Blog view counter (applied 2026-12-08). Shown in /superadmin/blog.
alter table public.blog_posts add column if not exists view_count integer not null default 0;

-- Public readers can only add 1 to a published post; nothing else is writable through this.
-- shortcut: no rate limit, a determined visitor can inflate counts; use GA4 for numbers that matter.
create or replace function public.increment_blog_view(p_slug text)
returns void language sql security definer set search_path = public as $$
  update public.blog_posts set view_count = view_count + 1
  where slug = p_slug and status = 'published';
$$;
revoke all on function public.increment_blog_view(text) from public;
grant execute on function public.increment_blog_view(text) to anon, authenticated;

-- A view-count bump must not count as an edit (it would change "Last updated" and dateModified).
create or replace function public.update_blog_updated_at()
returns trigger language plpgsql set search_path to 'public' as $function$
begin
  if (to_jsonb(new) - 'view_count' - 'updated_at') = (to_jsonb(old) - 'view_count' - 'updated_at') then
    new.updated_at = old.updated_at;
  else
    new.updated_at = now();
  end if;
  return new;
end;
$function$;
