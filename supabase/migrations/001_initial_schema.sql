-- Samiksha Billing App V 2026 — Supabase PostgreSQL Schema
-- Run this SQL in your Supabase Dashboard -> SQL Editor

create extension if not exists "pgcrypto";

-- 1. Shop & Pricing Settings (single row workspace config)
create table if not exists public.shop_settings (
  id text primary key default 'default',
  shop_name text not null default 'Samiksha Ladies Fashion',
  tagline text not null default 'LADIES FASHION',
  owner text not null default 'Nirmala Shrungare',
  address text not null default 'Shop No. C 03, Ground Floor, The Atrium, Jhangir Nagar, Shinde Vasti, B. G. Shirke Road, Mundhwa, Pune - 411036, Behind Magarpatta, Near Tales & Sprit Bar',
  landmark text not null default 'Behind Magarpatta, Near Tales & Sprit Bar',
  mobile text not null default '9226193494',
  alt_mobile text not null default '',
  gstin text not null default '',
  upi_id text not null default '',
  bill_note text not null default 'Thank you for shopping with us!',
  show_gstin boolean not null default true,
  transport_per_pc numeric not null default 20,
  overhead_pct numeric not null default 15,
  best_rate_discount_pct numeric not null default 10,
  min_price numeric not null default 29,
  cash_opening numeric not null default 0,
  bank_opening numeric not null default 0,
  updated_at timestamptz not null default now()
);

-- 2. Sales & Immutable Bill Items
create table if not exists public.sales (
  id uuid primary key default gen_random_uuid(),
  bill_no text not null unique,
  bill_date date not null,
  customer_name text not null,
  mobile text not null default '',
  discount numeric not null default 0,
  received numeric not null default 0,
  mode text not null default 'Cash',
  created_at timestamptz not null default now()
);

create table if not exists public.sale_items (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.sales(id) on delete cascade,
  item_name text not null,
  category text not null,
  qty integer not null default 1,
  unit_price numeric not null default 0
);

-- 3. Purchases & Purchase Items
create table if not exists public.purchases (
  id uuid primary key default gen_random_uuid(),
  purchase_date date not null,
  supplier text not null,
  gstin text not null default '',
  invoice_no text not null,
  mode text not null default 'Bank',
  created_at timestamptz not null default now()
);

create table if not exists public.purchase_items (
  id uuid primary key default gen_random_uuid(),
  purchase_id uuid not null references public.purchases(id) on delete cascade,
  item_name text not null,
  category text not null,
  qty integer not null default 1,
  rate numeric not null default 0,
  gst_rate numeric not null default 5,
  discount numeric not null default 0
);

-- 4. Per-item MRP overrides & Online Reference Prices
create table if not exists public.item_overrides (
  item_key text primary key,
  custom_mrp numeric,
  online_ref_price numeric,
  updated_at timestamptz not null default now()
);

-- 5. Expenses
create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  expense_date date not null,
  paid_to text not null default '-',
  paid_by text not null default 'Samiksha Ladies Fashion',
  mode text not null default 'Cash',
  category text not null default 'Material Purchase',
  description text not null default '',
  amount numeric not null default 0,
  receivable numeric not null default 0,
  created_at timestamptz not null default now()
);

-- 6. Loans (with optional EMI schedule metadata)
create table if not exists public.loans (
  id uuid primary key default gen_random_uuid(),
  loan_date date not null,
  loan_type text not null default 'Loan Received',
  bank_or_party text not null,
  amount numeric not null default 0,
  mode text not null default 'Bank',
  ref text not null default '',
  note text not null default '',
  emi_months integer not null default 0,
  emi_amount numeric not null default 0,
  emi_start date,
  created_at timestamptz not null default now()
);

-- 7. Cash / Bank Vouchers
create table if not exists public.vouchers (
  id uuid primary key default gen_random_uuid(),
  voucher_date date not null,
  voucher_type text not null default 'Received Voucher',
  party text not null,
  category text not null default '',
  amount numeric not null default 0,
  mode text not null default 'Bank',
  ref text not null default '',
  note text not null default '',
  created_at timestamptz not null default now()
);

-- 8. Market Product Watchlist Catalog
create table if not exists public.market_catalog (
  id uuid primary key default gen_random_uuid(),
  category text not null,
  variety text not null,
  market_status text not null default '',
  wholesale_range text not null default ''
);

-- Enable Row-Level Security (RLS) on all tables
alter table public.shop_settings enable row level security;
alter table public.sales enable row level security;
alter table public.sale_items enable row level security;
alter table public.purchases enable row level security;
alter table public.purchase_items enable row level security;
alter table public.item_overrides enable row level security;
alter table public.expenses enable row level security;
alter table public.loans enable row level security;
alter table public.vouchers enable row level security;
alter table public.market_catalog enable row level security;

-- Drop old policies if re-running
drop policy if exists "auth_all_shop_settings" on public.shop_settings;
drop policy if exists "auth_all_sales" on public.sales;
drop policy if exists "auth_all_sale_items" on public.sale_items;
drop policy if exists "auth_all_purchases" on public.purchases;
drop policy if exists "auth_all_purchase_items" on public.purchase_items;
drop policy if exists "auth_all_item_overrides" on public.item_overrides;
drop policy if exists "auth_all_expenses" on public.expenses;
drop policy if exists "auth_all_loans" on public.loans;
drop policy if exists "auth_all_vouchers" on public.vouchers;
drop policy if exists "auth_all_market_catalog" on public.market_catalog;

-- Allow both publishable key (anon) and signed-in (authenticated) access
create policy "auth_all_shop_settings" on public.shop_settings for all to anon, authenticated using (true) with check (true);
create policy "auth_all_sales" on public.sales for all to anon, authenticated using (true) with check (true);
create policy "auth_all_sale_items" on public.sale_items for all to anon, authenticated using (true) with check (true);
create policy "auth_all_purchases" on public.purchases for all to anon, authenticated using (true) with check (true);
create policy "auth_all_purchase_items" on public.purchase_items for all to anon, authenticated using (true) with check (true);
create policy "auth_all_item_overrides" on public.item_overrides for all to anon, authenticated using (true) with check (true);
create policy "auth_all_expenses" on public.expenses for all to anon, authenticated using (true) with check (true);
create policy "auth_all_loans" on public.loans for all to anon, authenticated using (true) with check (true);
create policy "auth_all_vouchers" on public.vouchers for all to anon, authenticated using (true) with check (true);
create policy "auth_all_market_catalog" on public.market_catalog for all to anon, authenticated using (true) with check (true);

-- Insert default shop settings row
insert into public.shop_settings (id) values ('default') on conflict (id) do nothing;
