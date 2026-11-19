-- Migration 003: Add other_charges column to purchases table
-- Run this in your Supabase Dashboard -> SQL Editor (optional, app has automatic fallback if column is not yet present)

alter table public.purchases add column if not exists other_charges numeric not null default 0;
