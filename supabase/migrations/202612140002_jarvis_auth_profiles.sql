-- JARVIS account profiles and role-safe access.
-- The initial role is always member; users cannot promote themselves.
create table if not exists public.jarvis_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  role text not null default 'member'
    check (role in ('member', 'admin', 'super_admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.jarvis_profiles enable row level security;
revoke all on public.jarvis_profiles from anon, authenticated;
grant select on public.jarvis_profiles to authenticated;
grant update (display_name, updated_at) on public.jarvis_profiles to authenticated;

drop policy if exists "jarvis users read own profile" on public.jarvis_profiles;
create policy "jarvis users read own profile"
  on public.jarvis_profiles for select to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "jarvis users update own display name" on public.jarvis_profiles;
create policy "jarvis users update own display name"
  on public.jarvis_profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create or replace function public.jarvis_handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.jarvis_profiles (id, display_name)
  values (new.id, nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.jarvis_handle_new_user() from public, anon, authenticated;
drop trigger if exists jarvis_on_auth_user_created on auth.users;
create trigger jarvis_on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.jarvis_handle_new_user();
