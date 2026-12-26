-- ValidPay counter features: Udhaar Khata + Stock/Expiry alerts.
-- Run ONCE in Supabase SQL Editor (project VALIDPAY). Safe to re-run.
-- Creates udhaar_customers, udhaar_entries, stock_items with RLS per shop.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- udhaar_customers: people who take goods on credit from the shop
-- ---------------------------------------------------------------------------
create table if not exists public.udhaar_customers (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  phone text check (phone is null or char_length(phone) <= 20),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- udhaar_entries: kind='udhaar' goods given, kind='payment' money received
-- ---------------------------------------------------------------------------
create table if not exists public.udhaar_entries (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  customer_id uuid not null references public.udhaar_customers (id) on delete cascade,
  kind text not null check (kind in ('udhaar', 'payment')),
  amount numeric(12, 2) not null check (amount > 0 and amount <= 10000000),
  note text check (note is null or char_length(note) <= 200),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- stock_items: qty + low-stock threshold + optional expiry date
-- ---------------------------------------------------------------------------
create table if not exists public.stock_items (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 100),
  qty int not null default 0 check (qty >= 0 and qty <= 1000000),
  low_threshold int not null default 5 check (low_threshold >= 0 and low_threshold <= 100000),
  expiry_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists udhaar_customers_shop_idx
  on public.udhaar_customers (shop_id, created_at desc);
create index if not exists udhaar_entries_shop_created_idx
  on public.udhaar_entries (shop_id, created_at desc);
create index if not exists udhaar_entries_customer_idx
  on public.udhaar_entries (customer_id, created_at);
create index if not exists stock_items_shop_idx
  on public.stock_items (shop_id, expiry_date);

-- ---------------------------------------------------------------------------
-- Row Level Security: only own shop's rows (shops.owner_id = auth.uid())
-- ---------------------------------------------------------------------------
alter table public.udhaar_customers enable row level security;
alter table public.udhaar_entries enable row level security;
alter table public.stock_items enable row level security;

drop policy if exists "udhaar_customers_own_shop" on public.udhaar_customers;
create policy "udhaar_customers_own_shop"
  on public.udhaar_customers for all
  using (exists (select 1 from public.shops where shops.id = udhaar_customers.shop_id and shops.owner_id = auth.uid()))
  with check (exists (select 1 from public.shops where shops.id = udhaar_customers.shop_id and shops.owner_id = auth.uid()));

drop policy if exists "udhaar_entries_own_shop" on public.udhaar_entries;
create policy "udhaar_entries_own_shop"
  on public.udhaar_entries for all
  using (exists (select 1 from public.shops where shops.id = udhaar_entries.shop_id and shops.owner_id = auth.uid()))
  with check (exists (select 1 from public.shops where shops.id = udhaar_entries.shop_id and shops.owner_id = auth.uid()));

drop policy if exists "stock_items_own_shop" on public.stock_items;
create policy "stock_items_own_shop"
  on public.stock_items for all
  using (exists (select 1 from public.shops where shops.id = stock_items.shop_id and shops.owner_id = auth.uid()))
  with check (exists (select 1 from public.shops where shops.id = stock_items.shop_id and shops.owner_id = auth.uid()));

-- ---------------------------------------------------------------------------
-- Data API privileges (RLS above still controls which rows are visible)
-- ---------------------------------------------------------------------------
grant select, insert, update, delete on public.udhaar_customers to authenticated;
grant select, insert, update, delete on public.udhaar_entries to authenticated;
grant select, insert, update, delete on public.stock_items to authenticated;
grant all on public.udhaar_customers to service_role;
grant all on public.udhaar_entries to service_role;
grant all on public.stock_items to service_role;
