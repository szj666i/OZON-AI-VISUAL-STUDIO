-- 001_init.sql
-- Phase 1 基础表：店铺、用户、角色、会话、审计、设置、持久任务队列

CREATE TABLE stores (
  id INTEGER PRIMARY KEY,
  store_code TEXT NOT NULL UNIQUE,
  store_name TEXT NOT NULL,
  platform TEXT NOT NULL DEFAULT 'ozon',
  client_id_encrypted TEXT NOT NULL,
  api_key_encrypted TEXT NOT NULL,
  encryption_key_version TEXT NOT NULL DEFAULT 'v1',
  currency_code TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  last_connection_at TEXT,
  last_connection_status TEXT,
  last_connection_message TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
) STRICT;

CREATE TABLE users (
  id INTEGER PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  display_name TEXT NOT NULL,
  role_key TEXT NOT NULL DEFAULT 'operator',
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
) STRICT;

CREATE TABLE roles (
  role_key TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT ''
) STRICT;

INSERT INTO roles (role_key, name, description) VALUES
  ('admin', '管理员', '店铺凭证、用户权限、系统设置、全部任务与审计'),
  ('operator', '运营人员', '商品同步、生图、结果管理、审核与回传'),
  ('viewer', '只读人员', '只读商品、结果与历史');

CREATE TABLE user_store_roles (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  store_id INTEGER NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  role_key TEXT NOT NULL REFERENCES roles(role_key),
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, store_id)
) STRICT;

CREATE TABLE sessions (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  csrf_token TEXT NOT NULL,
  ip TEXT,
  user_agent TEXT,
  created_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  revoked_at TEXT
) STRICT;

CREATE INDEX idx_sessions_user ON sessions(user_id, expires_at);

CREATE TABLE audit_logs (
  id INTEGER PRIMARY KEY,
  store_id INTEGER REFERENCES stores(id) ON DELETE SET NULL,
  actor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT,
  entity_id TEXT,
  request_id TEXT,
  details_json TEXT,
  created_at TEXT NOT NULL
) STRICT;

CREATE INDEX idx_audit_store_time ON audit_logs(store_id, created_at);
CREATE INDEX idx_audit_actor_time ON audit_logs(actor_id, created_at);

CREATE TABLE app_settings (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
) STRICT;

CREATE TABLE task_jobs (
  id INTEGER PRIMARY KEY,
  store_id INTEGER REFERENCES stores(id) ON DELETE SET NULL,
  task_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued',
  priority INTEGER NOT NULL DEFAULT 0,
  payload_json TEXT NOT NULL DEFAULT '{}',
  idempotency_key TEXT UNIQUE,
  attempt_count INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 3,
  next_run_at TEXT,
  lease_owner TEXT,
  lease_until TEXT,
  heartbeat_at TEXT,
  cancel_requested_at TEXT,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  started_at TEXT,
  finished_at TEXT,
  last_error_code TEXT,
  last_error_message TEXT
) STRICT;

CREATE INDEX idx_task_jobs_queue ON task_jobs(status, next_run_at, priority);
CREATE INDEX idx_task_jobs_store ON task_jobs(store_id, created_at);

CREATE TABLE task_attempts (
  id INTEGER PRIMARY KEY,
  task_job_id INTEGER NOT NULL REFERENCES task_jobs(id) ON DELETE CASCADE,
  attempt_no INTEGER NOT NULL,
  started_at TEXT NOT NULL,
  finished_at TEXT,
  outcome TEXT,
  provider_request_id TEXT,
  error_code TEXT,
  error_message TEXT,
  redacted_response_json TEXT
) STRICT;

CREATE INDEX idx_task_attempts_job ON task_attempts(task_job_id, attempt_no);
