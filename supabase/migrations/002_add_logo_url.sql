-- Migration 002: Add optional logo_url column to shop_settings
-- Run this in your Supabase Dashboard -> SQL Editor (optional, app already syncs logo automatically)

alter table public.shop_settings add column if not exists logo_url text;
