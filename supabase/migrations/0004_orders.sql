-- Flyleaf V4 · Milestone 5
-- Orders, the agreements ticked at checkout, and private storage for each order's frozen files.
-- Run this once in Supabase: SQL Editor → New query → paste → Run. Safe to run again.
--
-- Orders are only ever created and changed by the website's server (with the secret key), so
-- customers can read their own orders here but never write to them. Admins can read every order.

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity (start with 1001) unique,
  owner uuid not null references auth.users (id) on delete restrict,
  email text not null,
  status text not null default 'awaiting_payment'
    check (status in ('awaiting_payment', 'needs_review', 'new', 'printing', 'packed', 'shipped', 'declined', 'cancelled', 'payment_failed')),
  delivery text not null default 'printed' check (delivery in ('printed', 'pdf')),
  product text not null check (product in ('fullCover', 'spineWrap')),
  book_count integer not null check (book_count > 0),
  -- Frozen copies: the print design (artwork path points at this order's own copy), the designer
  -- state (to reopen or reorder), the admin settings used, and the price charged.
  print_design jsonb not null,
  saved_design jsonb not null,
  settings_snapshot jsonb not null,
  price jsonb not null,
  total_cents integer not null check (total_cents >= 0),
  currency text not null default 'cad',
  ship_country text not null,
  shipping_name text,
  shipping_phone text,
  shipping_address jsonb,
  tracking_number text,
  saved_design_id uuid references public.saved_designs (id) on delete set null,
  stripe_session_id text unique,
  stripe_payment_intent text,
  paid_at timestamptz,
  reviewed_at timestamptz,
  shipped_at timestamptz,
  admin_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists orders_owner_created on public.orders (owner, created_at desc);
create index if not exists orders_status_created on public.orders (status, created_at desc);

alter table public.orders enable row level security;

drop policy if exists "Read own orders" on public.orders;
create policy "Read own orders" on public.orders
  for select using (owner = auth.uid() or public.is_admin());

-- touch_updated_at() comes from migration 0003.
drop trigger if exists orders_touch on public.orders;
create trigger orders_touch before update on public.orders
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------------------------
-- Every agreement ticked, word for word, with the time and IP address (SPEC §2.1).
create table if not exists public.order_agreements (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders (id) on delete cascade,
  owner uuid not null references auth.users (id) on delete restrict,
  kind text not null,
  wording text not null,
  agreed_at timestamptz not null default now(),
  ip_address text,
  user_agent text
);

create index if not exists order_agreements_order on public.order_agreements (order_id);

alter table public.order_agreements enable row level security;

drop policy if exists "Read own agreements" on public.order_agreements;
create policy "Read own agreements" on public.order_agreements
  for select using (owner = auth.uid() or public.is_admin());

-- ---------------------------------------------------------------------------------------------
-- Order files: a private copy of the artwork and the approved proof, in a folder per order.
-- Only the website's server reads and writes them; customers get them through the site.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('orders', 'orders', false, 52428800, array['image/jpeg', 'image/png', 'application/pdf'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Admins read order files" on storage.objects;
create policy "Admins read order files" on storage.objects
  for select to authenticated
  using (bucket_id = 'orders' and public.is_admin());
