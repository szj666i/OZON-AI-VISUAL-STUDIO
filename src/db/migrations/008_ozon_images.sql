-- 008_ozon_images.sql
-- Ozon 当前图片集、回传批次与逐商品结果

CREATE TABLE product_images (
  id INTEGER PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  image_role TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  remote_url TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(product_id, image_role, sort_order)
) STRICT;

CREATE INDEX idx_product_images_product ON product_images(product_id, image_role, sort_order);

CREATE TABLE ozon_upload_jobs (
  id INTEGER PRIMARY KEY,
  store_id INTEGER NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  strategy TEXT NOT NULL,
  dry_run INTEGER NOT NULL DEFAULT 1,
  confirmation_json TEXT,
  task_job_id INTEGER REFERENCES task_jobs(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  finished_at TEXT
) STRICT;

CREATE TABLE ozon_upload_items (
  id INTEGER PRIMARY KEY,
  upload_job_id INTEGER NOT NULL REFERENCES ozon_upload_jobs(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  target_images_json TEXT NOT NULL,
  previous_images_json TEXT NOT NULL,
  provider_task_id TEXT,
  status TEXT NOT NULL DEFAULT 'preview',
  provider_response_json TEXT,
  verification_json TEXT,
  error_message TEXT,
  updated_at TEXT NOT NULL
) STRICT;

CREATE INDEX idx_upload_items_job ON ozon_upload_items(upload_job_id, status);
