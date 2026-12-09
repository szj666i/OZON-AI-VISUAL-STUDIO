-- 003_products.sql
-- Phase 2：Ozon 商品与图片清单、同步任务

CREATE TABLE products (
  id INTEGER PRIMARY KEY,
  store_id INTEGER NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  offer_id TEXT NOT NULL,
  product_id INTEGER,
  sku INTEGER,
  name_ru TEXT,
  name_zh TEXT,
  status_code TEXT,
  status_name TEXT,
  is_archived INTEGER NOT NULL DEFAULT 0,
  description_category_id INTEGER,
  type_id INTEGER,
  price_raw TEXT,
  old_price_raw TEXT,
  min_price_raw TEXT,
  currency_code TEXT,
  rating REAL,
  rating_json TEXT,
  created_at_ozon TEXT,
  updated_at_ozon TEXT,
  images_json TEXT,
  raw_json TEXT,
  last_synced_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(store_id, offer_id)
) STRICT;

CREATE INDEX idx_products_store_created ON products(store_id, created_at_ozon);
CREATE INDEX idx_products_store_status ON products(store_id, status_code);
CREATE INDEX idx_products_sku ON products(sku);

CREATE TABLE sync_jobs (
  id INTEGER PRIMARY KEY,
  store_id INTEGER NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  sync_type TEXT NOT NULL,
  status TEXT NOT NULL,
  total_count INTEGER NOT NULL DEFAULT 0,
  success_count INTEGER NOT NULL DEFAULT 0,
  failed_count INTEGER NOT NULL DEFAULT 0,
  cursor TEXT,
  error_summary TEXT,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  started_at TEXT,
  finished_at TEXT
) STRICT;

CREATE INDEX idx_sync_jobs_store ON sync_jobs(store_id, id);
