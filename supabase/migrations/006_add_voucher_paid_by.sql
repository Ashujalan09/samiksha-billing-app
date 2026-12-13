-- Migration 006: Add paid_by column to vouchers for Cash Book partner-paid tracking
alter table public.vouchers
  add column if not exists paid_by text not null default '';
