-- Flyleaf V4 · Milestone 5
-- Every order email, logged on the order (SPEC §2.1, §8). Each kind of email is sent at most once
-- per order: the row is written first, so two attempts at the same time can't both send.
-- Run this once in Supabase: SQL Editor → New query → paste → Run. Safe to run again.

create table if not exists public.email_log (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders (id) on delete cascade,
  kind text not null,
  recipient text not null,
  subject text not null,
  status text not null default 'sending' check (status in ('sending', 'sent', 'failed', 'skipped')),
  provider_id text,
  error text,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  unique (order_id, kind)
);

alter table public.email_log enable row level security;

-- Only the website's server writes here. Customers see their own order's emails; admins see all.
drop policy if exists "Read own email log" on public.email_log;
create policy "Read own email log" on public.email_log
  for select using (
    public.is_admin() or exists (select 1 from public.orders o where o.id = order_id and o.owner = auth.uid())
  );
