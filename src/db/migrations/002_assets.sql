-- 002_assets.sql
-- 私有文件资产元数据（商品原图、运营参考图、生成结果、缩略图、导出）

CREATE TABLE assets (
  id INTEGER PRIMARY KEY,
  store_id INTEGER REFERENCES stores(id) ON DELETE SET NULL,
  asset_kind TEXT NOT NULL,
  storage_key TEXT NOT NULL UNIQUE,
  original_filename TEXT,
  mime_type TEXT NOT NULL,
  byte_size INTEGER NOT NULL,
  width INTEGER,
  height INTEGER,
  sha256 TEXT NOT NULL,
  source_provider TEXT,
  source_url TEXT,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  is_deleted INTEGER NOT NULL DEFAULT 0
) STRICT;

CREATE INDEX idx_assets_store_hash ON assets(store_id, sha256);
CREATE INDEX idx_assets_kind_time ON assets(asset_kind, created_at);
