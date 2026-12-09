import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DbClient } from '../src/db/client.js';
import { TaskRunner } from '../src/services/tasks.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const silent = { info() {}, warn() {}, error() {}, debug() {} };

async function makeRunner(t, handlers) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ozvis-task-'));
  const db = new DbClient({ dbPath: path.join(dir, 't.db'), migrationsDir: path.join(root, 'src', 'db', 'migrations') });
  await db.ready;
  const runner = new TaskRunner({ db, logger: silent, handlers, leaseMs: 5000 });
  t.after(async () => {
    runner.stop();
    await db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });
  return { db, runner };
}

test('任务成功执行并记录 attempt', async (t) => {
  const seen = [];
  const { db, runner } = await makeRunner(t, {
    'test.ok': async (payload) => { seen.push(payload); return { done: true }; },
  });
  const { task } = await runner.enqueue({ taskType: 'test.ok', payload: { a: 1 } });
  assert.equal(task.status, 'queued');
  assert.equal(await runner.tick(), true);
  const row = await db.get('SELECT * FROM task_jobs WHERE id = ?', [task.id]);
  assert.equal(row.status, 'succeeded');
  assert.equal(row.attempt_count, 1);
  assert.deepEqual(seen, [{ a: 1 }]);
  const attempts = await db.all('SELECT * FROM task_attempts WHERE task_job_id = ?', [task.id]);
  assert.equal(attempts.length, 1);
  assert.equal(attempts[0].outcome, 'succeeded');
});

test('失败后重试，超过上限标记 failed', async (t) => {
  const { db, runner } = await makeRunner(t, {
    'test.fail': async () => { throw Object.assign(new Error('boom'), { code: 'boom' }); },
  });
  const { task } = await runner.enqueue({ taskType: 'test.fail', maxAttempts: 2 });
  await runner.tick();
  let row = await db.get('SELECT * FROM task_jobs WHERE id = ?', [task.id]);
  assert.equal(row.status, 'retry_wait');
  assert.equal(row.attempt_count, 1);

  // 让下一次重试立即可领取
  await db.run('UPDATE task_jobs SET next_run_at = ? WHERE id = ?', [new Date(Date.now() - 1000).toISOString(), task.id]);
  await runner.tick();
  row = await db.get('SELECT * FROM task_jobs WHERE id = ?', [task.id]);
  assert.equal(row.status, 'failed');
  assert.equal(row.attempt_count, 2);
  assert.equal(row.last_error_code, 'boom');
});

test('幂等键避免重复创建任务', async (t) => {
  const { db, runner } = await makeRunner(t, { 'test.ok': async () => ({}) });
  const a = await runner.enqueue({ taskType: 'test.ok', idempotencyKey: 'k1' });
  const b = await runner.enqueue({ taskType: 'test.ok', idempotencyKey: 'k1' });
  assert.equal(a.duplicated, false);
  assert.equal(b.duplicated, true);
  const { n } = await db.get('SELECT COUNT(*) AS n FROM task_jobs');
  assert.equal(n, 1);
});

test('取消排队任务', async (t) => {
  const { db, runner } = await makeRunner(t, { 'test.ok': async () => ({}) });
  const { task } = await runner.enqueue({ taskType: 'test.ok' });
  const r = await runner.cancel(task.id);
  assert.equal(r.status, 'cancelled');
  const row = await db.get('SELECT status FROM task_jobs WHERE id = ?', [task.id]);
  assert.equal(row.status, 'cancelled');
  assert.equal(await runner.tick(), false);
});

test('未注册任务类型直接失败且不无限重试', async (t) => {
  const { db, runner } = await makeRunner(t, {});
  const { task } = await runner.enqueue({ taskType: 'test.missing', maxAttempts: 1 });
  await runner.tick();
  const row = await db.get('SELECT * FROM task_jobs WHERE id = ?', [task.id]);
  assert.equal(row.status, 'failed');
  assert.equal(row.last_error_code, 'no_handler');
});
