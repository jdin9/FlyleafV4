-- Flyleaf V4 · Milestone 4
-- Saved designs: each customer's named designs, private to them. Admins can read all (for orders).
-- Run this once in Supabase: SQL Editor → New query → paste → Run. Safe to run again.

create table if not exists public.saved_designs (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  -- Everything set in the designer (see src/lib/layout/savedDesign.ts).
  design jsonb not null,
  -- Shown in the list of saved designs without opening the whole design.
  book_count integer not null default 0,
  product text not null default 'fullCover' check (product in ('fullCover', 'spineWrap')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists saved_designs_owner_updated on public.saved_designs (owner, updated_at desc);

alter table public.saved_designs enable row level security;

drop policy if exists "Read own designs" on public.saved_designs;
create policy "Read own designs" on public.saved_designs
  for select using (owner = auth.uid() or public.is_admin());

drop policy if exists "Add own designs" on public.saved_designs;
create policy "Add own designs" on public.saved_designs
  for insert to authenticated with check (owner = auth.uid());

drop policy if exists "Change own designs" on public.saved_designs;
create policy "Change own designs" on public.saved_designs
  for update to authenticated using (owner = auth.uid()) with check (owner = auth.uid());

drop policy if exists "Delete own designs" on public.saved_designs;
create policy "Delete own designs" on public.saved_designs
  for delete to authenticated using (owner = auth.uid());

-- Keep updated_at current on every change.
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists saved_designs_touch on public.saved_designs;
create trigger saved_designs_touch
  before update on public.saved_designs
  for each row execute function public.touch_updated_at();
