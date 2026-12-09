import { Worker } from 'node:worker_threads';
import path from 'node:path';

/**
 * 主线程的数据库客户端。
 * node:sqlite 的 DatabaseSync 是同步 API，统一放到专用 Worker 线程执行，
 * 避免阻塞 HTTP 事件循环。
 */
export class DbClient {
  constructor({ dbPath, migrationsDir }) {
    this.pending = new Map();
    this.seq = 0;
    this.sqliteVersion = null;
    this.closed = false;

    this.worker = new Worker(new URL('./worker.js', import.meta.url), {
      workerData: { dbPath, migrationsDir },
    });

    let resolveReady;
    let rejectReady;
    this.ready = new Promise((resolve, reject) => {
      resolveReady = resolve;
      rejectReady = reject;
    });

    this.worker.on('message', (msg) => {
      if (msg.type === 'migration') return;
      if (msg.type === 'ready') {
        this.sqliteVersion = msg.sqliteVersion;
        resolveReady(msg);
        return;
      }
      if (msg.type === 'fatal') {
        rejectReady(new Error(msg.message));
        return;
      }
      const entry = this.pending.get(msg.id);
      if (!entry) return;
      this.pending.delete(msg.id);
      if (msg.ok) entry.resolve(msg.result);
      else {
        const err = new Error(msg.error?.message || '数据库错误');
        err.code = msg.error?.code;
        entry.reject(err);
      }
    });

    this.worker.on('error', (err) => {
      rejectReady(err);
      for (const entry of this.pending.values()) entry.reject(err);
      this.pending.clear();
    });
  }

  call(op, payload = {}) {
    if (this.closed) return Promise.reject(new Error('数据库连接已关闭'));
    const id = ++this.seq;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.worker.postMessage({ id, op, ...payload });
    });
  }

  get(sql, params) { return this.call('get', { sql, params }); }
  all(sql, params) { return this.call('all', { sql, params }); }
  run(sql, params) { return this.call('run', { sql, params }); }
  exec(sql) { return this.call('exec', { sql }); }
  tx(statements) { return this.call('tx', { statements }); }

  async close() {
    if (this.closed) return;
    try { await this.call('close'); } catch { /* ignore */ }
    this.closed = true;
    await this.worker.terminate();
  }
}

export function createDb(dbPath, migrationsDir) {
  return new DbClient({
    dbPath,
    migrationsDir,
  });
}
