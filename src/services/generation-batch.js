import { nowIso } from '../lib/crypto.js';
import { badRequest, notFound } from '../lib/errors.js';
import { buildProductFacts, defaultPrompt, factsToVariables, renderTemplate, saveGeneratedImage, recordApiCall } from './generation.js';
import { getTemplateVersion } from './templates.js';

const IMAGE_TYPES = new Set(['main_image', 'scene', 'selling_point']);

function assertSafeRemoteUrl(raw) {
  let url;
  try { url = new URL(raw); } catch { throw new Error('生成图片 URL 非法'); }
  if (url.protocol !== 'https:') throw new Error('生成图片 URL 必须为 https');
  const h = url.hostname.toLowerCase();
  const isPrivate = /^(localhost|0\.|10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h)
    || h.endsWith('.local') || h === '[::1]';
  if (isPrivate) throw new Error('生成图片 URL 指向内网地址，已拒绝');
}

export async function createBatch(db, {
  storeId, productIds, imageType, mode = 'text_to_image', model,
  templateVersionId = null, operatorPrompt = '', count = 1, createdBy = null,
  providerMode = 'real',
}) {
  if (!Array.isArray(productIds) || !productIds.length) throw badRequest('请选择商品');
  if (!IMAGE_TYPES.has(imageType)) throw badRequest('不支持的图片类型');
  if (mode !== 'text_to_image' && mode !== 'image_edit') throw badRequest('不支持的生成模式');
  if (mode === 'image_edit') throw badRequest('参考图编辑接口尚未确认，入口暂未开放');

  const placeholders = productIds.map(() => '?').join(',');
  const products = await db.all(
    `SELECT id, offer_id FROM products WHERE store_id = ? AND id IN (${placeholders})`, [storeId, ...productIds],
  );
  if (products.length !== productIds.length) throw badRequest('存在不属于当前店铺的商品');

  let version = null;
  if (templateVersionId) version = await getTemplateVersion(db, templateVersionId);

  const ts = nowIso();
  const br = await db.run(
    `INSERT INTO generation_batches (store_id, created_by, mode, image_type, model_id, prompt_template_version_id,
                                     operator_prompt, status, requested_products, created_at, provider_mode)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'queued', ?, ?, ?)`,
    [storeId, createdBy, mode, imageType, model || null, templateVersionId, operatorPrompt || null,
      products.length, ts, providerMode],
  );
  const batchId = br.lastInsertRowid;
  const taskIds = [];
  for (const p of products) {
    const tr = await db.run(
      `INSERT INTO generation_tasks (batch_id, product_id, status, facts_snapshot_json, prompt_snapshot, model_id, created_at)
       VALUES (?, ?, 'queued', NULL, NULL, ?, ?)`,
      [batchId, p.id, model || null, ts],
    );
    taskIds.push(tr.lastInsertRowid);
  }
  return { batchId, taskIds, count: count || 1 };
}

export async function runGenerationItem(db, config, { generationTaskId, provider, logger = null }) {
  const task = await db.get('SELECT * FROM generation_tasks WHERE id = ?', [generationTaskId]);
  if (!task) throw notFound('生成子任务不存在');
  const batch = await db.get('SELECT * FROM generation_batches WHERE id = ?', [task.batch_id]);
  if (!batch) throw notFound('生成批次不存在');
  const product = await db.get('SELECT * FROM products WHERE id = ?', [task.product_id]);
  if (!product) throw notFound('商品不存在');

  await db.run("UPDATE generation_tasks SET status = 'running', started_at = ?, attempt_count = attempt_count + 1 WHERE id = ?",
    [nowIso(), task.id]);
  await db.run("UPDATE generation_batches SET status = 'running' WHERE id = ? AND status = 'queued'", [batch.id]);

  try {
    const facts = await buildProductFacts(db, product.id);
    let prompt;
    let missing = [];
    if (batch.prompt_template_version_id) {
      const version = await getTemplateVersion(db, batch.prompt_template_version_id);
      const vars = factsToVariables(facts, { imageType: batch.image_type, operatorPrompt: batch.operator_prompt });
      const rendered = renderTemplate(version.template_text, vars);
      prompt = rendered.text;
      missing = rendered.missing;
    } else {
      prompt = defaultPrompt(facts, { imageType: batch.image_type, operatorPrompt: batch.operator_prompt });
    }

    const started = Date.now();
    let result;
    try {
      result = await provider.generate({
        model: batch.model_id, prompt, n: 1, size: null, quality: null,
      });
      await recordApiCall(db, {
        provider: provider.name || 'taiji', endpoint: '/v1/images/generations',
        statusCode: 200, durationMs: Date.now() - started, requestId: result.requestId || null,
        model: batch.model_id, outcome: 'succeeded',
      });
    } catch (err) {
      await recordApiCall(db, {
        provider: provider.name || 'taiji', endpoint: '/v1/images/generations',
        durationMs: Date.now() - started, model: batch.model_id,
        outcome: err.code === 'timeout' ? 'outcome_unknown' : 'failed',
        errorCode: err.code || 'provider_error', errorMessage: String(err.message).slice(0, 500),
      });
      throw err;
    }

    const outputs = [];
    let index = 0;
    for (const img of result.images || []) {
      let buffer = null;
      if (img.b64) buffer = Buffer.from(img.b64, 'base64');
      else if (img.url) {
        assertSafeRemoteUrl(img.url);
        const res = await fetch(img.url, { signal: AbortSignal.timeout(60000) });
        if (!res.ok) throw new Error(`生成图片下载失败：HTTP ${res.status}`);
        buffer = Buffer.from(await res.arrayBuffer());
      }
      if (!buffer) continue;
      const asset = await saveGeneratedImage(db, config, {
        storeId: batch.store_id, buffer, model: batch.model_id,
      });
      const or = await db.run(
        `INSERT INTO generation_outputs (generation_task_id, product_id, asset_id, output_index, model_id,
                                         prompt_snapshot, review_status, upload_status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 'pending', 'none', ?)`,
        [task.id, product.id, asset.id, index, batch.model_id, prompt, nowIso()],
      );
      outputs.push({ outputId: or.lastInsertRowid, assetId: asset.id });
      index += 1;
    }
    if (!outputs.length) throw new Error('供应商未返回可用图片');

    await db.run(
      `UPDATE generation_tasks SET status = 'succeeded', facts_snapshot_json = ?, prompt_snapshot = ?,
              finished_at = ? WHERE id = ?`,
      [JSON.stringify(facts), prompt, nowIso(), task.id],
    );
    await refreshBatchStatus(db, batch.id);
    return { taskId: task.id, outputs, prompt, missing };
  } catch (err) {
    await db.run(
      `UPDATE generation_tasks SET status = 'failed', error_message = ?, finished_at = ? WHERE id = ?`,
      [String(err.message).slice(0, 1000), nowIso(), task.id],
    );
    await refreshBatchStatus(db, batch.id);
    throw err;
  }
}

export async function refreshBatchStatus(db, batchId) {
  const rows = await db.all('SELECT status FROM generation_tasks WHERE batch_id = ?', [batchId]);
  const done = rows.filter((r) => ['succeeded', 'failed', 'cancelled'].includes(r.status));
  if (done.length < rows.length) return;
  const ok = rows.filter((r) => r.status === 'succeeded').length;
  const failed = rows.length - ok;
  const status = ok === rows.length ? 'succeeded' : (ok === 0 ? 'failed' : 'partially_succeeded');
  await db.run(
    'UPDATE generation_batches SET status = ?, success_count = ?, failed_count = ?, finished_at = ? WHERE id = ?',
    [status, ok, failed, nowIso(), batchId],
  );
}

export async function listBatches(db, storeId, limit = 20) {
  return db.all(
    `SELECT b.*, (SELECT COUNT(*) FROM generation_outputs o
                   WHERE o.generation_task_id IN (SELECT id FROM generation_tasks t WHERE t.batch_id = b.id)) AS output_count
       FROM generation_batches b WHERE b.store_id = ? ORDER BY b.id DESC LIMIT ?`,
    [storeId, limit],
  );
}

export async function getBatch(db, id) {
  const batch = await db.get('SELECT * FROM generation_batches WHERE id = ?', [id]);
  if (!batch) throw notFound('批次不存在');
  const tasks = await db.all('SELECT * FROM generation_tasks WHERE batch_id = ? ORDER BY id', [id]);
  const outputs = await db.all(
    `SELECT o.*, a.storage_key, a.mime_type, a.byte_size
       FROM generation_outputs o LEFT JOIN assets a ON a.id = o.asset_id
      WHERE o.generation_task_id IN (SELECT id FROM generation_tasks WHERE batch_id = ?)
      ORDER BY o.id`, [id],
  );
  return { batch, tasks, outputs };
}
