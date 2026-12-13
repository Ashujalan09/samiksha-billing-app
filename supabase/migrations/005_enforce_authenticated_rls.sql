-- Migration 005: Add shop_pin to shop_settings and enforce Authenticated RLS
-- Run this in your Supabase Dashboard -> SQL Editor (app has automatic fallback if column is not yet present)

-- 1. Add shop_pin column to shop_settings
alter table public.shop_settings 
  add column if not exists shop_pin text not null default '2026';

-- 2. Restrict financial and inventory tables to authenticated users only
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

-- Re-create policies strictly for authenticated role
create policy "auth_all_shop_settings" on public.shop_settings for all to authenticated using (true) with check (true);
create policy "auth_all_sales" on public.sales for all to authenticated using (true) with check (true);
create policy "auth_all_sale_items" on public.sale_items for all to authenticated using (true) with check (true);
create policy "auth_all_purchases" on public.purchases for all to authenticated using (true) with check (true);
create policy "auth_all_purchase_items" on public.purchase_items for all to authenticated using (true) with check (true);
create policy "auth_all_item_overrides" on public.item_overrides for all to authenticated using (true) with check (true);
create policy "auth_all_expenses" on public.expenses for all to authenticated using (true) with check (true);
create policy "auth_all_loans" on public.loans for all to authenticated using (true) with check (true);
create policy "auth_all_vouchers" on public.vouchers for all to authenticated using (true) with check (true);
create policy "auth_all_market_catalog" on public.market_catalog for all to authenticated using (true) with check (true);
