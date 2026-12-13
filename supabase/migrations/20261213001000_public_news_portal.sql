create table if not exists public.categories (
  slug text primary key,
  name_en text not null,
  name_te text not null,
  sort_order integer not null default 100,
  is_active boolean not null default true
);

insert into public.categories (slug, name_en, name_te, sort_order) values
  ('news', 'News', 'వార్తలు', 1),
  ('politics-ap', 'Andhra Pradesh Politics', 'ఆంధ్రప్రదేశ్ రాజకీయాలు', 2),
  ('politics-telangana', 'Telangana Politics', 'తెలంగాణ రాజకీయాలు', 3),
  ('politics-national', 'National Politics', 'జాతీయ రాజకీయాలు', 4),
  ('local-andhra', 'Andhra Pradesh', 'ఆంధ్రప్రదేశ్', 5),
  ('business', 'Business', 'వ్యాపారం', 6),
  ('sports', 'Sports', 'క్రీడలు', 7),
  ('cinema', 'Cinema & Entertainment', 'సినిమా & వినోదం', 8),
  ('education', 'Education', 'విద్య', 9),
  ('health', 'Health', 'ఆరోగ్యం', 10),
  ('crime-law', 'Crime & Law', 'నేరాలు & న్యాయం', 11),
  ('weather', 'Weather', 'వాతావరణం', 12),
  ('technology', 'Technology', 'సాంకేతికత', 13),
  ('lifestyle', 'Lifestyle', 'జీవనశైలి', 14),
  ('opinion', 'Opinion', 'అభిప్రాయం', 15),
  ('national', 'National', 'జాతీయం', 16),
  ('international', 'International', 'అంతర్జాతీయం', 17)
on conflict (slug) do update
set name_en = excluded.name_en,
    name_te = excluded.name_te,
    sort_order = excluded.sort_order;

alter table public.articles
  add column if not exists category_slug text not null default 'news'
    references public.categories (slug),
  add column if not exists subheadline_en text not null default '',
  add column if not exists subheadline_te text not null default '',
  add column if not exists author_name_en text not null default 'The Real Ground',
  add column if not exists author_name_te text not null default 'ది రియల్ గ్రౌండ్',
  add column if not exists author_slug text not null default 'real-ground-newsroom',
  add column if not exists district_en text not null default '',
  add column if not exists district_te text not null default '',
  add column if not exists state_code text not null default 'AP',
  add column if not exists featured_image_url text not null default '',
  add column if not exists video_url text not null default '',
  add column if not exists gallery_urls jsonb not null default '[]'::jsonb,
  add column if not exists tags text[] not null default '{}',
  add column if not exists is_breaking boolean not null default false,
  add column if not exists is_featured boolean not null default false,
  add column if not exists priority integer not null default 100,
  add column if not exists view_count bigint not null default 0,
  add column if not exists seo_title_en text not null default '',
  add column if not exists seo_title_te text not null default '',
  add column if not exists seo_description_en text not null default '',
  add column if not exists seo_description_te text not null default '',
  add column if not exists scheduled_at timestamptz;

create index if not exists articles_category_published_order
  on public.articles (category_slug, published_at desc)
  where status = 'published';
create index if not exists articles_breaking_priority
  on public.articles (priority asc, published_at desc)
  where status = 'published' and is_breaking;
create index if not exists articles_featured_priority
  on public.articles (priority asc, published_at desc)
  where status = 'published' and is_featured;
create index if not exists articles_district_published_order
  on public.articles (state_code, district_en, published_at desc)
  where status = 'published';
create index if not exists articles_tags_gin on public.articles using gin (tags);

alter table public.categories enable row level security;
grant select on public.categories to anon, authenticated;
grant insert, update, delete on public.categories to authenticated;

drop policy if exists "Public can read active categories" on public.categories;
drop policy if exists "Editors can create categories" on public.categories;
drop policy if exists "Editors can update categories" on public.categories;
drop policy if exists "Editors can delete categories" on public.categories;

create policy "Public can read active categories"
  on public.categories for select to anon, authenticated
  using (is_active or (select public.can_manage_newsroom()));

create policy "Editors can create categories"
  on public.categories for insert to authenticated
  with check ((select public.can_manage_newsroom()));

create policy "Editors can update categories"
  on public.categories for update to authenticated
  using ((select public.can_manage_newsroom()))
  with check ((select public.can_manage_newsroom()));

create policy "Editors can delete categories"
  on public.categories for delete to authenticated
  using ((select public.can_manage_newsroom()));

create or replace function public.record_article_view(p_slug text)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  updated_count bigint;
begin
  update public.articles
  set view_count = view_count + 1
  where slug = p_slug
    and status = 'published'
  returning view_count into updated_count;

  return coalesce(updated_count, 0);
end;
$$;

revoke all on function public.record_article_view(text) from public;
grant execute on function public.record_article_view(text) to anon, authenticated;

create or replace function public.search_public_articles(
  p_query text default null,
  p_category text default null,
  p_state text default null,
  p_district text default null,
  p_tag text default null,
  p_author text default null,
  p_from date default null,
  p_to date default null,
  p_featured boolean default false,
  p_limit integer default 20,
  p_offset integer default 0
)
returns setof public.articles
language sql
stable
security invoker
set search_path = ''
as $$
  select a.*
  from public.articles as a
  where a.status = 'published'
    and (
      nullif(btrim(p_query), '') is null
      or lower(concat_ws(' ', a.title_en, a.title_te, a.excerpt_en, a.excerpt_te, a.body_en, a.body_te))
        like '%' || lower(btrim(p_query)) || '%'
    )
    and (nullif(p_category, '') is null or a.category_slug = p_category)
    and (nullif(p_state, '') is null or a.state_code = p_state)
    and (
      nullif(p_district, '') is null
      or lower(a.district_en) = lower(btrim(p_district))
      or lower(a.district_te) = lower(btrim(p_district))
    )
    and (nullif(p_tag, '') is null or a.tags @> array[p_tag])
    and (nullif(p_author, '') is null or a.author_slug = p_author)
    and (not coalesce(p_featured, false) or a.is_featured)
    and (p_from is null or a.published_at >= p_from::timestamptz)
    and (p_to is null or a.published_at < (p_to + 1)::timestamptz)
  order by a.is_breaking desc, a.priority asc, a.published_at desc nulls last
  limit greatest(1, least(coalesce(p_limit, 20), 50))
  offset greatest(coalesce(p_offset, 0), 0);
$$;

revoke all on function public.search_public_articles(text, text, text, text, text, text, date, date, boolean, integer, integer) from public;
grant execute on function public.search_public_articles(text, text, text, text, text, text, date, date, boolean, integer, integer) to anon, authenticated;
