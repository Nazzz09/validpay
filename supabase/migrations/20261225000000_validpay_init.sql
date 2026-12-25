-- ValidPay initial schema: shops + transactions with RLS.
-- Run in Supabase SQL Editor, or via `supabase db push`.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- shops: one shop per authenticated user (MVP)
-- ---------------------------------------------------------------------------
create table if not exists public.shops (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users (id) on delete cascade,
  shop_name text not null default 'My Shop',
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- transactions: one row per screenshot check.
-- Sensitive fields are application-layer AES-256-GCM encrypted and packed as
-- JSON strings: {"encrypted": "...", "iv": "...", "authTag": "..."}.
-- utr_hash / screenshot_hash are SHA-256 digests for dedup + evidence.
-- gemini_raw stores a REDACTED extraction summary (status, anomalies,
-- confidence, timestamp) — never plaintext UTR/amount/receiver.
-- ---------------------------------------------------------------------------
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  amount_encrypted text not null,
  utr_encrypted text not null,
  receiver_encrypted text,
  screenshot_hash text not null,
  utr_hash text not null,
  verdict text not null check (verdict in ('green', 'yellow', 'red')),
  risk_score int not null default 0 check (risk_score between 0 and 100),
  gemini_raw jsonb,
  created_at timestamptz not null default now()
);

create index if not exists transactions_utr_hash_idx
  on public.transactions (utr_hash);

create index if not exists transactions_shop_utr_idx
  on public.transactions (shop_id, utr_hash);

create index if not exists transactions_shop_created_idx
  on public.transactions (shop_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Row Level Security
-- A user can only touch rows belonging to their own shop:
--   shops.owner_id = auth.uid()
--   transactions.shop_id -> shops.id where shops.owner_id = auth.uid()
-- ---------------------------------------------------------------------------
alter table public.shops enable row level security;
alter table public.transactions enable row level security;

drop policy if exists "shops_select_own" on public.shops;
create policy "shops_select_own"
  on public.shops for select
  using (owner_id = auth.uid());

drop policy if exists "shops_insert_own" on public.shops;
create policy "shops_insert_own"
  on public.shops for insert
  with check (owner_id = auth.uid());

drop policy if exists "shops_update_own" on public.shops;
create policy "shops_update_own"
  on public.shops for update
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

drop policy if exists "transactions_select_own_shop" on public.transactions;
create policy "transactions_select_own_shop"
  on public.transactions for select
  using (
    exists (
      select 1 from public.shops
      where shops.id = transactions.shop_id
        and shops.owner_id = auth.uid()
    )
  );

drop policy if exists "transactions_insert_own_shop" on public.transactions;
create policy "transactions_insert_own_shop"
  on public.transactions for insert
  with check (
    exists (
      select 1 from public.shops
      where shops.id = transactions.shop_id
        and shops.owner_id = auth.uid()
    )
  );

-- No UPDATE/DELETE policies: check records are append-only for shop users.

-- ---------------------------------------------------------------------------
-- Auto-create a shop row when a user signs up.
-- Shop name comes from signup metadata (options.data.shop_name) if provided.
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.shops (owner_id, shop_name)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'shop_name', ''), 'My Shop')
  )
  on conflict (owner_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Data API privileges (RLS policies above still control which rows are visible)
-- ---------------------------------------------------------------------------
grant select, insert, update on public.shops to authenticated;
grant select, insert on public.transactions to authenticated;
grant all on public.shops to service_role;
grant all on public.transactions to service_role;
