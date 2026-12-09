-- Flyleaf V4 · Milestone 5
-- Why an order couldn't be printed: a reason picked from a list, and an optional message to the
-- customer. Both go in the refund email and on the customer's order page.
-- Run this once in Supabase: SQL Editor → New query → paste → Run. Safe to run again.

alter table public.orders add column if not exists decline_reason text;
alter table public.orders add column if not exists decline_message text;
