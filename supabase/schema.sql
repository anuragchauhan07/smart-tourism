create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  email text not null default '',
  role text not null default 'traveler' check (role in ('traveler', 'admin')),
  verification_status text not null default 'pending'
    check (verification_status in ('pending', 'verified', 'rejected')),
  id_proof_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.track_safar_profile_update()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  if new.id_proof_path is distinct from old.id_proof_path then
    new.verification_status = 'pending';
  end if;
  return new;
end;
$$;

drop trigger if exists on_safar_profile_updated on public.profiles;
create trigger on_safar_profile_updated
  before update on public.profiles
  for each row execute procedure public.track_safar_profile_update();

create table if not exists public.itineraries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  start_location text not null,
  destination text not null,
  answers jsonb not null default '[]'::jsonb,
  plan jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.itineraries
  add column if not exists checklist_state jsonb not null default '[]'::jsonb;

create table if not exists public.sos_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  location_text text,
  audio_path text,
  status text not null default 'open' check (status in ('open', 'resolved')),
  created_at timestamptz not null default now()
);

create table if not exists public.alerts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  severity text not null default 'info' check (severity in ('info', 'warning', 'urgent')),
  recipient_id uuid references public.profiles (id) on delete cascade,
  created_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now()
);

create index if not exists itineraries_user_created_idx
  on public.itineraries (user_id, created_at desc);
create index if not exists sos_events_created_idx
  on public.sos_events (created_at desc);
create index if not exists alerts_created_idx
  on public.alerts (created_at desc);

create or replace function public.is_safar_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

create or replace function public.create_safar_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.email, '')
  )
  on conflict (id) do update set
    full_name = excluded.full_name,
    email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_safar_user_created on auth.users;
create trigger on_safar_user_created
  after insert on auth.users
  for each row execute procedure public.create_safar_profile();

alter table public.profiles enable row level security;
alter table public.itineraries enable row level security;
alter table public.sos_events enable row level security;
alter table public.alerts enable row level security;

drop policy if exists "profiles_read_self_or_admin" on public.profiles;
create policy "profiles_read_self_or_admin" on public.profiles
  for select to authenticated using (id = (select auth.uid()) or public.is_safar_admin());
drop policy if exists "profiles_update_self" on public.profiles;
create policy "profiles_update_self" on public.profiles
  for update to authenticated using (id = (select auth.uid()) or public.is_safar_admin())
  with check (id = (select auth.uid()) or public.is_safar_admin());

revoke update on public.profiles from authenticated;
grant update (full_name, id_proof_path) on public.profiles to authenticated;
grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.itineraries to authenticated;
grant select, insert, update on public.sos_events to authenticated;
grant select, insert on public.alerts to authenticated;

create or replace function public.set_traveler_verification(target_user uuid, next_status text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_safar_admin() then
    raise exception 'Administrator access required';
  end if;
  if next_status not in ('verified', 'rejected', 'pending') then
    raise exception 'Invalid verification status';
  end if;
  update public.profiles
  set verification_status = next_status, updated_at = now()
  where id = target_user and role = 'traveler';
  if not found then
    raise exception 'Traveler profile not found';
  end if;
end;
$$;
revoke all on function public.set_traveler_verification(uuid, text) from public;
grant execute on function public.set_traveler_verification(uuid, text) to authenticated;

drop policy if exists "itineraries_owner_or_admin" on public.itineraries;
create policy "itineraries_owner_or_admin" on public.itineraries
  for all to authenticated
  using (user_id = (select auth.uid()) or public.is_safar_admin())
  with check (user_id = (select auth.uid()) or public.is_safar_admin());

drop policy if exists "sos_insert_owner" on public.sos_events;
create policy "sos_insert_owner" on public.sos_events
  for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "sos_read_owner_or_admin" on public.sos_events;
create policy "sos_read_owner_or_admin" on public.sos_events
  for select to authenticated using (user_id = (select auth.uid()) or public.is_safar_admin());
drop policy if exists "sos_update_admin" on public.sos_events;
create policy "sos_update_admin" on public.sos_events
  for update to authenticated using (public.is_safar_admin()) with check (public.is_safar_admin());

create or replace function public.attach_sos_audio(target_event uuid, target_path text)
returns void
language plpgsql
security definer
set search_path = public, storage
as $$
declare
  caller_id uuid := auth.uid();
begin
  if caller_id is null then
    raise exception 'Sign in to attach SOS audio';
  end if;
  if target_path is null or target_path not like (caller_id::text || '/%') then
    raise exception 'SOS audio must be stored in your private folder';
  end if;
  if not exists (
    select 1 from storage.objects
    where bucket_id = 'sos-audio' and name = target_path
  ) then
    raise exception 'SOS audio file was not found in private storage';
  end if;
  update public.sos_events
  set audio_path = target_path
  where id = target_event and user_id = caller_id and status = 'open';
  if not found then
    raise exception 'Open SOS report was not found';
  end if;
end;
$$;
revoke all on function public.attach_sos_audio(uuid, text) from public;
grant execute on function public.attach_sos_audio(uuid, text) to authenticated;

drop policy if exists "alerts_read_relevant" on public.alerts;
create policy "alerts_read_relevant" on public.alerts
  for select to authenticated
  using (recipient_id is null or recipient_id = (select auth.uid()) or public.is_safar_admin());
drop policy if exists "alerts_insert_admin" on public.alerts;
create policy "alerts_insert_admin" on public.alerts
  for insert to authenticated with check (public.is_safar_admin() and created_by = (select auth.uid()));

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'alerts'
  ) then
    alter publication supabase_realtime add table public.alerts;
  end if;
end;
$$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('id-proofs', 'id-proofs', false, 10485760, array['image/jpeg', 'image/png', 'image/webp']),
  ('sos-audio', 'sos-audio', false, 26214400, array['audio/mp4', 'audio/m4a', 'audio/aac', 'audio/webm', 'audio/ogg'])
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "private_media_upload_own_folder" on storage.objects;
create policy "private_media_upload_own_folder" on storage.objects
  for insert to authenticated with check (
    bucket_id in ('id-proofs', 'sos-audio')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
drop policy if exists "private_media_read_owner_or_admin" on storage.objects;
create policy "private_media_read_owner_or_admin" on storage.objects
  for select to authenticated using (
    bucket_id in ('id-proofs', 'sos-audio')
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or public.is_safar_admin()
    )
  );
