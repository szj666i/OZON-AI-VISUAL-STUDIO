import { nowIso } from '../lib/crypto.js';
import { badRequest, notFound, conflict } from '../lib/errors.js';

const RETRYABLE_DEFAULT = 3;

function backoffMs(attempt) {
  return Math.min(60_000, 1000 * 2 ** Math.max(0, attempt - 1));
}

export class TaskRunner {
  constructor({ db, logger, handlers = {}, pollMs = 1000, leaseMs = 60_000, concurrency = 1 }) {
    this.db = db;
    this.logger = logger;
    this.handlers = handlers;
    this.pollMs = pollMs;
    this.leaseMs = leaseMs;
    this.concurrency = concurrency;
    this.owner = `worker-${process.pid}-${Math.random().toString(36).slice(2, 8)}`;
    this.timer = null;
    this.active = 0;
  }

  async recover() {
    const now = nowIso();
    const r = await this.db.run(
      `UPDATE task_jobs SET status = 'queued', lease_owner = NULL, lease_until = NULL, heartbeat_at = NULL
        WHERE status = 'running' AND (lease_until IS NULL OR lease_until < ?)`,
      [now],
    );
    if (r.changes > 0) this.logger?.warn?.('恢复过期任务', { count: r.changes });
    return r.changes;
  }

  async enqueue({
    storeId = null, taskType, payload = {}, priority = 0,
    idempotencyKey = null, maxAttempts = RETRYABLE_DEFAULT, createdBy = null,
  }) {
    if (!taskType) throw badRequest('缺少任务类型');
    const ts = nowIso();
    if (idempotencyKey) {
      const existing = await this.db.get('SELECT * FROM task_jobs WHERE idempotency_key = ?', [idempotencyKey]);
      if (existing) return { task: existing, duplicated: true };
    }
    const r = await this.db.run(
      `INSERT INTO task_jobs (store_id, task_type, status, priority, payload_json, idempotency_key,
                              max_attempts, next_run_at, created_by, created_at)
       VALUES (?, ?, 'queued', ?, ?, ?, ?, ?, ?, ?)`,
      [storeId, taskType, priority, JSON.stringify(payload), idempotencyKey,
        maxAttempts, ts, createdBy, ts],
    );
    return { task: await this.db.get('SELECT * FROM task_jobs WHERE id = ?', [r.lastInsertRowid]), duplicated: false };
  }

  async claim() {
    const ts = nowIso();
    const leaseUntil = new Date(Date.now() + this.leaseMs).toISOString();
    const row = await this.db.get(
      `UPDATE task_jobs
          SET status = 'running', lease_owner = ?, lease_until = ?, heartbeat_at = ?,
              started_at = COALESCE(started_at, ?), attempt_count = attempt_count + 1
        WHERE id = (
          SELECT id FROM task_jobs
           WHERE status IN ('queued', 'retry_wait')
             AND (next_run_at IS NULL OR next_run_at <= ?)
             AND (lease_until IS NULL OR lease_until < ?)
           ORDER BY priority DESC, id ASC
           LIMIT 1
        )
        RETURNING *`,
      [this.owner, leaseUntil, ts, ts, ts, ts],
    );
    return row || null;
  }

  async heartbeat(id) {
    await this.db.run(
      'UPDATE task_jobs SET heartbeat_at = ?, lease_until = ? WHERE id = ? AND lease_owner = ?',
      [nowIso(), new Date(Date.now() + this.leaseMs).toISOString(), id, this.owner],
    );
  }

  async finishSuccess(job, result) {
    await this.db.run(
      `UPDATE task_jobs SET status = 'succeeded', finished_at = ?, lease_owner = NULL, lease_until = NULL,
              heartbeat_at = NULL, last_error_code = NULL, last_error_message = NULL
        WHERE id = ?`,
      [nowIso(), job.id],
    );
    if (result !== undefined) {
      await this.db.run(
        `INSERT INTO task_attempts (task_job_id, attempt_no, started_at, finished_at, outcome, redacted_response_json)
         VALUES (?, ?, ?, ?, 'succeeded', ?)`,
        [job.id, job.attempt_count, job.started_at || nowIso(), nowIso(),
          JSON.stringify(result).slice(0, 8000)],
      );
    }
  }

  async finishFailure(job, err) {
    const ts = nowIso();
    const willRetry = job.attempt_count < job.max_attempts;
    const nextRun = willRetry ? new Date(Date.now() + backoffMs(job.attempt_count)).toISOString() : null;
    await this.db.run(
      `UPDATE task_jobs SET status = ?, next_run_at = ?, finished_at = ?, lease_owner = NULL, lease_until = NULL,
              heartbeat_at = NULL, last_error_code = ?, last_error_message = ?
        WHERE id = ?`,
      [willRetry ? 'retry_wait' : 'failed', nextRun, willRetry ? null : ts,
        err.code || 'task_error', String(err.message || err).slice(0, 1000), job.id],
    );
    await this.db.run(
      `INSERT INTO task_attempts (task_job_id, attempt_no, started_at, finished_at, outcome, error_code, error_message)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [job.id, job.attempt_count, job.started_at || ts, ts, willRetry ? 'retry' : 'failed',
        err.code || 'task_error', String(err.message || err).slice(0, 1000)],
    );
  }

  async execute(job) {
    const handler = this.handlers[job.task_type];
    if (!handler) throw Object.assign(new Error(`未注册的任务类型：${job.task_type}`), { code: 'no_handler' });
    const payload = JSON.parse(job.payload_json || '{}');
    const hb = setInterval(() => this.heartbeat(job.id).catch(() => {}), Math.max(5000, this.leaseMs / 3));
    hb.unref?.();
    try {
      return await handler(payload, { job, db: this.db, logger: this.logger });
    } finally {
      clearInterval(hb);
    }
  }

  async tick() {
    if (this.active >= this.concurrency) return false;
    const job = await this.claim();
    if (!job) return false;
    this.active += 1;
    try {
      const result = await this.execute(job);
      await this.finishSuccess(job, result);
      this.logger?.info?.('任务完成', { id: job.id, type: job.task_type });
    } catch (err) {
      await this.finishFailure(job, err);
      this.logger?.warn?.('任务失败', { id: job.id, type: job.task_type, message: err.message });
    } finally {
      this.active -= 1;
    }
    return true;
  }

  start() {
    if (this.timer) return;
    this.timer = setInterval(() => {
      this.tick().catch((e) => this.logger?.error?.('任务轮询异常', { message: e.message }));
    }, this.pollMs);
    this.timer.unref?.();
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  async cancel(id) {
    const job = await this.db.get('SELECT * FROM task_jobs WHERE id = ?', [id]);
    if (!job) throw notFound('任务不存在');
    if (['succeeded', 'failed', 'cancelled'].includes(job.status)) throw conflict('任务已结束，无法取消');
    if (job.status === 'running') {
      await this.db.run("UPDATE task_jobs SET cancel_requested_at = ?, status = 'cancel_requested' WHERE id = ?",
        [nowIso(), id]);
      return { status: 'cancel_requested' };
    }
    await this.db.run("UPDATE task_jobs SET status = 'cancelled', finished_at = ? WHERE id = ?", [nowIso(), id]);
    return { status: 'cancelled' };
  }

  async retry(id) {
    const job = await this.db.get('SELECT * FROM task_jobs WHERE id = ?', [id]);
    if (!job) throw notFound('任务不存在');
    if (!['failed', 'cancelled', 'outcome_unknown'].includes(job.status)) {
      throw conflict('仅失败/取消/结果未知的任务可重试');
    }
    await this.db.run(
      `UPDATE task_jobs SET status = 'queued', attempt_count = 0, next_run_at = ?, finished_at = NULL,
              last_error_code = NULL, last_error_message = NULL, cancel_requested_at = NULL
        WHERE id = ?`,
      [nowIso(), id],
    );
    return { ok: true };
  }
}

export function taskToPublic(row) {
  let payload = null;
  try { payload = JSON.parse(row.payload_json || '{}'); } catch { payload = null; }
  return {
    id: row.id,
    store_id: row.store_id,
    type: row.task_type,
    status: row.status,
    priority: row.priority,
    payload,
    attempt_count: row.attempt_count,
    max_attempts: row.max_attempts,
    created_at: row.created_at,
    started_at: row.started_at,
    finished_at: row.finished_at,
    last_error: row.last_error_message
      ? { code: row.last_error_code, message: row.last_error_message }
      : null,
  };
}
