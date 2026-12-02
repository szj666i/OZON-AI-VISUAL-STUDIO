-- 005_taiji.sql
-- 太极图像 API 配置与模型快照

CREATE TABLE taiji_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  base_url TEXT NOT NULL,
  api_key_encrypted TEXT NOT NULL,
  is_enabled INTEGER NOT NULL DEFAULT 0,
  last_checked_at TEXT,
  last_check_status TEXT,
  last_check_message TEXT,
  updated_at TEXT NOT NULL
) STRICT;

CREATE TABLE taiji_models (
  model_id TEXT PRIMARY KEY,
  owned_by TEXT,
  raw_json TEXT,
  is_available INTEGER NOT NULL DEFAULT 1,
  first_seen_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL
) STRICT;
