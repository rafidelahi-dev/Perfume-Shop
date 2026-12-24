-- Hidden catalogue perfumes: invisible to every public query (pages, search, sitemap),
-- still visible to admins through the service role.
-- Unhide: update public.perfumes set is_hidden = false where slug = '...';
alter table public.perfumes add column if not exists is_hidden boolean not null default false;

alter policy perfumes_public_read on public.perfumes using (not is_hidden);

-- Security definer, so it bypasses the policy above and needs its own check.
create or replace function public.get_perfumes_to_rate(p_limit integer default 6)
 returns table(id uuid, name text, brand text, slug text, review_count bigint)
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  SELECT p.id, p.name, p.brand, p.slug,
         (SELECT count(*) FROM reviews x WHERE x.perfume_id = p.id AND NOT x.is_hidden)
  FROM perfumes p
  WHERE auth.uid() IS NOT NULL
    AND NOT p.is_hidden
    AND NOT EXISTS (SELECT 1 FROM reviews r WHERE r.perfume_id = p.id AND r.user_id = auth.uid())
  ORDER BY 5 DESC, p.name
  LIMIT LEAST(GREATEST(p_limit, 1), 12);
$function$;

-- Perfumes nobody could confirm exist as listed (2026-12-24).
update public.perfumes set is_hidden = true where slug in (
  'afnan-turquoise-blue', 'afnan-heritage-touch', 'ahmed-al-maghribi-azure-abiyad',
  'fragrance-world-abu-dhabi', 'fragrance-world-after-eight', 'orientica-velvet-oud',
  'zimaya-hawas-alternative', 'al-haramain-portfolio', 'maison-alhambra-ombre-nomade'
);
