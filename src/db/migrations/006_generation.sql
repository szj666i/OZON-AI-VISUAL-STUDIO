-- 006_generation.sql
-- 提示词模板、生成批次/子任务/输出、API 调用日志

CREATE TABLE prompt_templates (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  image_type TEXT NOT NULL,
  generation_mode TEXT NOT NULL DEFAULT 'text_to_image',
  description TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
) STRICT;

CREATE TABLE prompt_template_versions (
  id INTEGER PRIMARY KEY,
  template_id INTEGER NOT NULL REFERENCES prompt_templates(id) ON DELETE CASCADE,
  version_no INTEGER NOT NULL,
  template_text TEXT NOT NULL,
  variables_json TEXT,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  UNIQUE(template_id, version_no)
) STRICT;

CREATE TABLE generation_batches (
  id INTEGER PRIMARY KEY,
  store_id INTEGER NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  mode TEXT NOT NULL,
  image_type TEXT NOT NULL,
  model_id TEXT,
  prompt_template_version_id INTEGER REFERENCES prompt_template_versions(id) ON DELETE SET NULL,
  operator_prompt TEXT,
  status TEXT NOT NULL DEFAULT 'queued',
  requested_products INTEGER NOT NULL DEFAULT 0,
  success_count INTEGER NOT NULL DEFAULT 0,
  failed_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  finished_at TEXT
) STRICT;

CREATE TABLE generation_tasks (
  id INTEGER PRIMARY KEY,
  batch_id INTEGER NOT NULL REFERENCES generation_batches(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'queued',
  reference_asset_ids_json TEXT,
  facts_snapshot_json TEXT,
  prompt_snapshot TEXT,
  model_id TEXT,
  provider_request_id TEXT,
  attempt_count INTEGER NOT NULL DEFAULT 0,
  error_message TEXT,
  created_at TEXT NOT NULL,
  started_at TEXT,
  finished_at TEXT
) STRICT;

CREATE INDEX idx_generation_tasks_batch ON generation_tasks(batch_id, status);

CREATE TABLE generation_outputs (
  id INTEGER PRIMARY KEY,
  generation_task_id INTEGER NOT NULL REFERENCES generation_tasks(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  asset_id INTEGER REFERENCES assets(id) ON DELETE SET NULL,
  output_index INTEGER NOT NULL DEFAULT 0,
  model_id TEXT,
  prompt_snapshot TEXT,
  review_status TEXT NOT NULL DEFAULT 'pending',
  upload_status TEXT NOT NULL DEFAULT 'none',
  created_at TEXT NOT NULL
) STRICT;

CREATE INDEX idx_generation_outputs_product ON generation_outputs(product_id, created_at);

CREATE TABLE api_call_logs (
  id INTEGER PRIMARY KEY,
  provider TEXT NOT NULL,
  endpoint TEXT NOT NULL,
  status_code INTEGER,
  duration_ms INTEGER,
  request_id TEXT,
  model TEXT,
  outcome TEXT,
  error_code TEXT,
  error_message TEXT,
  meta_json TEXT,
  created_at TEXT NOT NULL
) STRICT;

CREATE INDEX idx_api_logs_provider_time ON api_call_logs(provider, created_at);
