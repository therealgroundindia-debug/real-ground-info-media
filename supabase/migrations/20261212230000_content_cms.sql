create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'reader' check (role in ('reader', 'editor', 'admin')),
  created_at timestamptz not null default now()
);

create table public.articles (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  category_en text not null default 'News',
  category_te text not null default 'వార్తలు',
  title_en text not null,
  title_te text not null,
  excerpt_en text not null default '',
  excerpt_te text not null default '',
  body_en text not null,
  body_te text not null,
  status text not null default 'draft' check (status in ('draft', 'published')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.videos (
  id uuid primary key default gen_random_uuid(),
  youtube_url text not null check (youtube_url ~ '^https://www\.youtube\.com/watch\?v=[A-Za-z0-9_-]{11}$'),
  title_en text not null,
  title_te text not null,
  description_en text not null default '',
  description_te text not null default '',
  status text not null default 'draft' check (status in ('draft', 'published')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index articles_published_order on public.articles (published_at desc)
  where status = 'published';
create index videos_published_order on public.videos (published_at desc)
  where status = 'published';

create or replace function public.can_manage_newsroom()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role in ('editor', 'admin')
  );
$$;

revoke all on function public.can_manage_newsroom() from public;
grant execute on function public.can_manage_newsroom() to anon, authenticated;

create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, role)
  values (new.id, 'reader')
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.create_profile_for_new_user() from public;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.create_profile_for_new_user();

alter table public.profiles enable row level security;
alter table public.articles enable row level security;
alter table public.videos enable row level security;

grant usage on schema public to anon, authenticated;
grant select on public.profiles to authenticated;
grant select on public.articles, public.videos to anon, authenticated;
grant insert, update, delete on public.articles, public.videos to authenticated;

create policy "Users can read their own profile"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()));

create policy "Public can read published articles"
  on public.articles for select to anon, authenticated
  using (status = 'published' or (select public.can_manage_newsroom()));

create policy "Editors can create articles"
  on public.articles for insert to authenticated
  with check ((select public.can_manage_newsroom()));

create policy "Editors can update articles"
  on public.articles for update to authenticated
  using ((select public.can_manage_newsroom()))
  with check ((select public.can_manage_newsroom()));

create policy "Editors can delete articles"
  on public.articles for delete to authenticated
  using ((select public.can_manage_newsroom()));

create policy "Public can read published videos"
  on public.videos for select to anon, authenticated
  using (status = 'published' or (select public.can_manage_newsroom()));

create policy "Editors can create videos"
  on public.videos for insert to authenticated
  with check ((select public.can_manage_newsroom()));

create policy "Editors can update videos"
  on public.videos for update to authenticated
  using ((select public.can_manage_newsroom()))
  with check ((select public.can_manage_newsroom()));

create policy "Editors can delete videos"
  on public.videos for delete to authenticated
  using ((select public.can_manage_newsroom()));
