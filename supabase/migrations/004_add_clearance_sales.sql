-- Migration 004: Add Sale Clearance columns to item_overrides table
-- Run this in your Supabase Dashboard -> SQL Editor (optional, app has automatic fallback if columns are not yet present)

alter table public.item_overrides
  add column if not exists clearance_price numeric,
  add column if not exists original_sale_price numeric,
  add column if not exists clearance_discount_pct numeric,
  add column if not exists clearance_applied_at timestamptz;
