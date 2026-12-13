create table if not exists public.employee_records (
  id uuid primary key default gen_random_uuid(),
  serial_no text not null unique,
  full_name text not null,
  designation text not null default '',
  blood_group text not null default '',
  emergency_contact text not null default '',
  work_email text,
  photo_path text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint employee_records_email_format
    check (work_email is null or work_email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$')
);

create unique index if not exists employee_records_work_email_unique
  on public.employee_records (lower(work_email))
  where work_email is not null;

create table if not exists public.employee_access (
  user_id uuid primary key references auth.users (id) on delete cascade,
  employee_record_id uuid unique references public.employee_records (id) on delete cascade,
  access_role text not null check (access_role in ('employee', 'hr', 'admin')),
  created_at timestamptz not null default now(),
  constraint employee_access_role_record
    check (
      (access_role = 'employee' and employee_record_id is not null)
      or (access_role in ('hr', 'admin') and employee_record_id is null)
    )
);

create or replace function public.is_employee_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.employee_access
    where user_id = (select auth.uid())
      and access_role in ('hr', 'admin')
  );
$$;

create or replace function public.can_view_employee_record(p_record_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select public.is_employee_admin())
    or exists (
      select 1
      from public.employee_access as access
      join public.employee_records as record
        on record.id = access.employee_record_id
      join auth.users as account
        on account.id = access.user_id
      where access.user_id = (select auth.uid())
        and access.employee_record_id = p_record_id
        and access.access_role = 'employee'
        and record.is_active
        and account.email_confirmed_at is not null
        and lower(account.email) = lower(record.work_email)
    );
$$;

create or replace function public.can_view_employee_photo(p_photo_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select public.is_employee_admin())
    or exists (
      select 1
      from public.employee_records as record
      where (select public.can_view_employee_record(record.id))
        and record.photo_path = p_photo_path
    );
$$;

create or replace function public.claim_my_employee_record()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  confirmed_email text;
  matched_record_id uuid;
begin
  if current_user_id is null then
    raise exception 'Sign in with your employee account first.';
  end if;

  select lower(email)
  into confirmed_email
  from auth.users
  where id = current_user_id
    and email_confirmed_at is not null;

  if confirmed_email is null then
    raise exception 'Verify your work email before linking your employee record.';
  end if;

  if exists (
    select 1 from public.employee_access where user_id = current_user_id
  ) then
    raise exception 'This account is already linked to an employee record or HR role.';
  end if;

  select id
  into matched_record_id
  from public.employee_records
  where lower(work_email) = confirmed_email
    and is_active;

  if matched_record_id is null then
    raise exception 'Your verified work email has not been added to the employee roster yet. Contact HR.';
  end if;

  if exists (
    select 1
    from public.employee_access
    where employee_record_id = matched_record_id
  ) then
    raise exception 'This employee record is already linked. Contact HR if you need help.';
  end if;

  insert into public.employee_access (user_id, employee_record_id, access_role)
  values (current_user_id, matched_record_id, 'employee');

  return matched_record_id;
end;
$$;

revoke all on function public.is_employee_admin() from public, anon;
revoke all on function public.can_view_employee_record(uuid) from public, anon;
revoke all on function public.can_view_employee_photo(text) from public, anon;
revoke all on function public.claim_my_employee_record() from public, anon;
grant execute on function public.is_employee_admin() to authenticated;
grant execute on function public.can_view_employee_record(uuid) to authenticated;
grant execute on function public.can_view_employee_photo(text) to authenticated;
grant execute on function public.claim_my_employee_record() to authenticated;

alter table public.employee_records enable row level security;
alter table public.employee_access enable row level security;

revoke all on public.employee_records, public.employee_access from public, anon;
grant select, insert, update, delete on public.employee_records, public.employee_access to authenticated;

drop policy if exists "Employees can read their own record or HR can read all" on public.employee_records;
drop policy if exists "HR can insert employee records" on public.employee_records;
drop policy if exists "HR can update employee records" on public.employee_records;
drop policy if exists "HR can delete employee records" on public.employee_records;

create policy "Employees can read their own record or HR can read all"
  on public.employee_records for select to authenticated
  using ((select public.can_view_employee_record(id)));

create policy "HR can insert employee records"
  on public.employee_records for insert to authenticated
  with check ((select public.is_employee_admin()));

create policy "HR can update employee records"
  on public.employee_records for update to authenticated
  using ((select public.is_employee_admin()))
  with check ((select public.is_employee_admin()));

create policy "HR can delete employee records"
  on public.employee_records for delete to authenticated
  using ((select public.is_employee_admin()));

drop policy if exists "Users can read their employee access entry" on public.employee_access;
drop policy if exists "HR can insert employee access entries" on public.employee_access;
drop policy if exists "HR can update employee access entries" on public.employee_access;
drop policy if exists "HR can delete employee access entries" on public.employee_access;

create policy "Users can read their employee access entry"
  on public.employee_access for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_employee_admin()));

create policy "HR can insert employee access entries"
  on public.employee_access for insert to authenticated
  with check ((select public.is_employee_admin()));

create policy "HR can update employee access entries"
  on public.employee_access for update to authenticated
  using ((select public.is_employee_admin()))
  with check ((select public.is_employee_admin()));

create policy "HR can delete employee access entries"
  on public.employee_access for delete to authenticated
  using ((select public.is_employee_admin()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('employee-photos', 'employee-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Employees can read only their own photo" on storage.objects;
drop policy if exists "HR can upload employee photos" on storage.objects;
drop policy if exists "HR can update employee photos" on storage.objects;
drop policy if exists "HR can delete employee photos" on storage.objects;

create policy "Employees can read only their own photo"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'employee-photos'
    and (select public.can_view_employee_photo(name))
  );

create policy "HR can upload employee photos"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'employee-photos'
    and (select public.is_employee_admin())
  );

create policy "HR can update employee photos"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'employee-photos'
    and (select public.is_employee_admin())
  )
  with check (
    bucket_id = 'employee-photos'
    and (select public.is_employee_admin())
  );

create policy "HR can delete employee photos"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'employee-photos'
    and (select public.is_employee_admin())
  );
