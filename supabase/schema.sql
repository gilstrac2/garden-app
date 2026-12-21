-- Garden app sync schema. Paste into the Supabase SQL editor and run once.
-- Safe to run again: every statement checks before creating.

create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Home',
  created_at timestamptz not null default now()
);

create table if not exists public.household_members (
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member',
  created_at timestamptz not null default now(),
  primary key (household_id, user_id)
);

-- One table for every synced record. `kind` is the app table (spots,
-- plantings, events, photos, prepChecks, settings) and `data` the record.
create table if not exists public.records (
  household_id uuid not null references public.households(id) on delete cascade,
  kind text not null,
  id text not null,
  data jsonb,
  deleted boolean not null default false,
  updated_by uuid default auth.uid(),
  updated_at timestamptz not null default clock_timestamp(),
  primary key (household_id, kind, id)
);
create index if not exists records_pull on public.records (household_id, updated_at);

-- The server sets updated_at on every write, so clients can pull "everything
-- changed since my last pull" without trusting device clocks.
create or replace function public.touch_record() returns trigger
language plpgsql as $$
begin
  new.updated_at := clock_timestamp();
  new.updated_by := auth.uid();
  return new;
end $$;

drop trigger if exists records_touch on public.records;
create trigger records_touch before insert or update on public.records
for each row execute function public.touch_record();

create or replace function public.is_member(h uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from household_members where household_id = h and user_id = auth.uid());
$$;

-- Returns the caller's household, creating one on first sign-in.
create or replace function public.ensure_household() returns uuid
language plpgsql security definer set search_path = public as $$
declare h uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select household_id into h from household_members where user_id = auth.uid() order by created_at limit 1;
  if h is null then
    insert into households default values returning id into h;
    insert into household_members (household_id, user_id, role) values (h, auth.uid(), 'owner');
  end if;
  return h;
end $$;

alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.records enable row level security;

drop policy if exists "members read household" on public.households;
create policy "members read household" on public.households
  for select using (public.is_member(id));

drop policy if exists "members read membership" on public.household_members;
create policy "members read membership" on public.household_members
  for select using (public.is_member(household_id));

drop policy if exists "members read records" on public.records;
create policy "members read records" on public.records
  for select using (public.is_member(household_id));

drop policy if exists "members write records" on public.records;
create policy "members write records" on public.records
  for insert with check (public.is_member(household_id));

drop policy if exists "members update records" on public.records;
create policy "members update records" on public.records
  for update using (public.is_member(household_id)) with check (public.is_member(household_id));

-- Photos live in a private storage bucket under <household id>/<photo id>.jpg.
insert into storage.buckets (id, name, public)
values ('photos', 'photos', false)
on conflict (id) do nothing;

drop policy if exists "members read photos" on storage.objects;
create policy "members read photos" on storage.objects
  for select using (bucket_id = 'photos' and public.is_member(((storage.foldername(name))[1])::uuid));

drop policy if exists "members add photos" on storage.objects;
create policy "members add photos" on storage.objects
  for insert with check (bucket_id = 'photos' and public.is_member(((storage.foldername(name))[1])::uuid));

drop policy if exists "members replace photos" on storage.objects;
create policy "members replace photos" on storage.objects
  for update using (bucket_id = 'photos' and public.is_member(((storage.foldername(name))[1])::uuid));

-- Signed-in users reach these through the API; row level security above still applies.
grant select, insert, update on public.records to authenticated;
grant select on public.households, public.household_members to authenticated;
grant execute on function public.ensure_household() to authenticated;
grant execute on function public.is_member(uuid) to authenticated;
