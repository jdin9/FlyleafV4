-- Flyleaf V4 · Milestone 3
-- Admin settings (paper sizes, prices, layout rules) and private storage for uploaded artwork.
-- Run this once in Supabase: SQL Editor → New query → paste → Run. Safe to run again.

-- Is the signed-in person an admin? Used by the rules below.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- Admins can read every profile (needed later for orders); everyone else still only sees their own.
drop policy if exists "Admins read all profiles" on public.profiles;
create policy "Admins read all profiles" on public.profiles
  for select using (public.is_admin());

-- ---------------------------------------------------------------------------------------------
-- Site settings: one row per group of settings, stored as JSON. The designer reads them; only
-- admins can change them.
create table if not exists public.site_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);

alter table public.site_settings enable row level security;

drop policy if exists "Anyone can read site settings" on public.site_settings;
create policy "Anyone can read site settings" on public.site_settings
  for select using (true);

drop policy if exists "Admins add site settings" on public.site_settings;
create policy "Admins add site settings" on public.site_settings
  for insert with check (public.is_admin());

drop policy if exists "Admins change site settings" on public.site_settings;
create policy "Admins change site settings" on public.site_settings
  for update using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------------------------
-- Artwork storage: a private bucket. Each person's files live in a folder named after their
-- account id; they can only see and change their own. Admins can read everything (to print orders).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('artwork', 'artwork', false, 52428800, array['image/jpeg', 'image/png'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Upload own artwork" on storage.objects;
create policy "Upload own artwork" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'artwork' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Read own artwork" on storage.objects;
create policy "Read own artwork" on storage.objects
  for select to authenticated
  using (bucket_id = 'artwork' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

drop policy if exists "Replace own artwork" on storage.objects;
create policy "Replace own artwork" on storage.objects
  for update to authenticated
  using (bucket_id = 'artwork' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Delete own artwork" on storage.objects;
create policy "Delete own artwork" on storage.objects
  for delete to authenticated
  using (bucket_id = 'artwork' and (storage.foldername(name))[1] = auth.uid()::text);
