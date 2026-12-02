-- 010_output_flags.sql
ALTER TABLE generation_outputs ADD COLUMN is_favorite INTEGER NOT NULL DEFAULT 0;
ALTER TABLE generation_outputs ADD COLUMN is_discarded INTEGER NOT NULL DEFAULT 0;
