-- 009_generation_provider_mode.sql
ALTER TABLE generation_batches ADD COLUMN provider_mode TEXT NOT NULL DEFAULT 'real';
