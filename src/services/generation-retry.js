import { badRequest, notFound } from '../lib/errors.js';

export async function retryFailedBatchTasks(db, runner, batchId) {
  const batch = await db.get('SELECT * FROM generation_batches WHERE id = ?', [batchId]);
  if (!batch) throw notFound('批次不存在');
  const failed = await db.all(
    "SELECT * FROM generation_tasks WHERE batch_id = ? AND status = 'failed'", [batchId],
  );
  if (!failed.length) throw badRequest('该批次没有失败子任务');

  const ts = new Date().toISOString();
  for (const task of failed) {
    await db.run(
      `UPDATE generation_tasks SET status = 'queued', attempt_count = 0, error_message = NULL,
              started_at = NULL, finished_at = NULL WHERE id = ?`, [task.id],
    );
    await runner.enqueue({
      storeId: batch.store_id,
      taskType: 'image_generation_item',
      payload: { generationTaskId: task.id, mock: batch.provider_mode === 'mock' },
      priority: 5,
      createdBy: batch.created_by,
    });
  }
  await db.run(
    "UPDATE generation_batches SET status = 'queued', failed_count = 0, finished_at = NULL WHERE id = ?", [batchId],
  );
  return { batch_id: batchId, retried: failed.length, started_at: ts };
}
