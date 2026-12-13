-- Migration 007: Create Customer Directory & Supplier Directory tables with Authenticated RLS
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  mobile text not null default '',
  city text not null default '',
  address text not null default '',
  tag text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  contact_person text not null default '',
  mobile text not null default '',
  gstin text not null default '',
  city text not null default '',
  address text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.customers enable row level security;
alter table public.suppliers enable row level security;

drop policy if exists "auth_all_customers" on public.customers;
drop policy if exists "auth_all_suppliers" on public.suppliers;

create policy "auth_all_customers" on public.customers for all to authenticated using (true) with check (true);
create policy "auth_all_suppliers" on public.suppliers for all to authenticated using (true) with check (true);
