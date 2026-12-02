import { nowIso, decryptSecret } from '../lib/crypto.js';
import { badRequest, notFound, forbidden } from '../lib/errors.js';
import { createOzonClient } from './ozon-client.js';
import {
  buildTargetImages, diffImages, getCurrentImages, refreshProductImages, toOzonPayload,
} from './ozon-images.js';
import { signAssetUrl } from '../lib/public-url.js';

export async function createUploadPlan(db, config, {
  storeId, productId, outputIds, strategy = 'replace_main', dryRun = true, createdBy = null, client = null,
}) {
  const product = await db.get('SELECT * FROM products WHERE id = ? AND store_id = ?', [productId, storeId]);
  if (!product) throw notFound('商品不存在');
  if (!product.offer_id) throw badRequest('商品缺少 Offer ID');

  const ids = (outputIds || []).map(Number);
  if (!ids.length) throw badRequest('请选择要回传的图片');
  const placeholders = ids.map(() => '?').join(',');
  const outputs = await db.all(
    `SELECT o.*, a.storage_key FROM generation_outputs o LEFT JOIN assets a ON a.id = o.asset_id
      WHERE o.product_id = ? AND o.id IN (${placeholders})`, [productId, ...ids],
  );
  if (outputs.length !== ids.length) throw badRequest('存在不属于该商品的结果');
  const notApproved = outputs.filter((o) => o.review_status !== 'approved');
  if (notApproved.length) throw badRequest('只有审核通过的图片可以回传');

  let ozon = client;
  if (!ozon) {
    const store = await db.get('SELECT * FROM stores WHERE id = ?', [storeId]);
    if (!store) throw notFound('店铺不存在');
    ozon = createOzonClient({
      clientId: decryptSecret(store.client_id_encrypted, config.appSecret),
      apiKey: decryptSecret(store.api_key_encrypted, config.appSecret),
    });
  }

  let current = await getCurrentImages(db, productId);
  if (!current.length) {
    await refreshProductImages(db, ozon, product);
    current = await getCurrentImages(db, productId);
  }

  const newUrls = outputs.map((o) => signAssetUrl({
    assetId: o.asset_id,
    secret: config.appSecret,
    baseUrl: config.publicBaseUrl || '',
    ttlSeconds: 7200,
  }));
  const target = buildTargetImages(current, newUrls, strategy);
  if (target.length > 50) throw badRequest(`目标图片集 ${target.length} 张，超过 Ozon 单商品 50 张上限`);
  const diff = diffImages(current, target);
  const payload = toOzonPayload(product, target);

  const ts = nowIso();
  const jr = await db.run(
    `INSERT INTO ozon_upload_jobs (store_id, created_by, status, strategy, dry_run, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [storeId, createdBy, dryRun ? 'preview' : 'awaiting_confirmation', strategy, dryRun ? 1 : 0, ts],
  );
  const jobId = jr.lastInsertRowid;
  await db.run(
    `INSERT INTO ozon_upload_items (upload_job_id, product_id, target_images_json, previous_images_json,
                                    status, updated_at)
     VALUES (?, ?, ?, ?, 'preview', ?)`,
    [jobId, productId, JSON.stringify(target), JSON.stringify(current), ts],
  );

  return {
    job_id: jobId,
    dry_run: dryRun,
    product: { id: product.id, offer_id: product.offer_id },
    diff,
    payload,
    public_url_ready: Boolean(config.publicBaseUrl),
    warning: 'Ozon 图片导入为完整图片集替换；未确认前不会写入线上商品。',
  };
}

export async function getUploadJob(db, id) {
  const job = await db.get('SELECT * FROM ozon_upload_jobs WHERE id = ?', [id]);
  if (!job) throw notFound('回传任务不存在');
  const items = await db.all(
    `SELECT i.*, p.offer_id, p.name_ru FROM ozon_upload_items i JOIN products p ON p.id = i.product_id
      WHERE i.upload_job_id = ? ORDER BY i.id`, [id],
  );
  return {
    job: {
      id: job.id, status: job.status, strategy: job.strategy, dry_run: Boolean(job.dry_run),
      created_at: job.created_at, finished_at: job.finished_at,
    },
    items: items.map((i) => ({
      id: i.id, product_id: i.product_id, offer_id: i.offer_id, name_ru: i.name_ru,
      status: i.status, task_id: i.provider_task_id, error: i.error_message,
      target: JSON.parse(i.target_images_json || '[]'),
      previous: JSON.parse(i.previous_images_json || '[]'),
      verification: i.verification_json ? JSON.parse(i.verification_json) : null,
    })),
  };
}

export async function listUploadJobs(db, storeId, limit = 20) {
  return db.all(
    `SELECT j.*,
            (SELECT COUNT(*) FROM ozon_upload_items i WHERE i.upload_job_id = j.id) AS item_count,
            (SELECT COUNT(*) FROM ozon_upload_items i WHERE i.upload_job_id = j.id AND i.status = 'verified') AS verified_count
       FROM ozon_upload_jobs j WHERE j.store_id = ? ORDER BY j.id DESC LIMIT ?`,
    [storeId, limit],
  );
}

export async function executeUploadJob(db, config, { jobId, client = null, logger = null }) {
  const job = await db.get('SELECT * FROM ozon_upload_jobs WHERE id = ?', [jobId]);
  if (!job) throw notFound('回传任务不存在');
  if (job.dry_run) throw forbidden('预览任务不执行真实写入');
  const store = await db.get('SELECT * FROM stores WHERE id = ?', [job.store_id]);
  const ozon = client || createOzonClient({
    clientId: decryptSecret(store.client_id_encrypted, config.appSecret),
    apiKey: decryptSecret(store.api_key_encrypted, config.appSecret),
  });

  const items = await db.all('SELECT * FROM ozon_upload_items WHERE upload_job_id = ?', [jobId]);
  await db.run("UPDATE ozon_upload_jobs SET status = 'submitting' WHERE id = ?", [jobId]);

  let ok = 0;
  let failed = 0;
  for (const item of items) {
    try {
      const product = await db.get('SELECT * FROM products WHERE id = ?', [item.product_id]);
      const target = JSON.parse(item.target_images_json);
      const payload = toOzonPayload(product, target);
      const res = await ozon.call('/v2/product/pictures/import', { items: [payload] });
      const taskId = res.result?.task_id ?? res.task_id ?? null;
      await db.run(
        `UPDATE ozon_upload_items SET status = 'waiting_provider', provider_task_id = ?,
                provider_response_json = ?, updated_at = ? WHERE id = ?`,
        [taskId != null ? String(taskId) : null, JSON.stringify(res).slice(0, 20000), nowIso(), item.id],
      );

      let importResult = null;
      if (taskId != null) {
        for (let i = 0; i < 10; i += 1) {
          await new Promise((r) => setTimeout(r, 2000));
          importResult = await ozon.call('/v1/product/import/info', { task_id: Number(taskId) });
          const status = importResult?.result?.status || importResult?.status;
          if (status && status !== 'pending' && status !== 'Processing') break;
        }
      }

      await refreshProductImages(db, ozon, product);
      const latest = await getCurrentImages(db, item.product_id);
      const targetUrls = target.map((t) => t.url);
      const latestUrls = latest.map((l) => l.url);
      const sameCount = latestUrls.length === targetUrls.length;
      const sameOrder = sameCount && latestUrls.every((u, i) => u === targetUrls[i]);
      const verification = {
        count_before: JSON.parse(item.previous_images_json).length,
        count_after: latestUrls.length,
        primary_after: latest.find((l) => l.role === 'primary')?.url || null,
        matches_target: sameOrder,
        checked_at: nowIso(),
      };
      await db.run(
        `UPDATE ozon_upload_items SET status = ?, verification_json = ?, updated_at = ? WHERE id = ?`,
        [sameOrder ? 'verified' : 'verification_failed', JSON.stringify(verification), nowIso(), item.id],
      );
      if (sameOrder) ok += 1; else failed += 1;
    } catch (err) {
      failed += 1;
      logger?.warn?.('图片回传失败', { item: item.id, message: err.message });
      await db.run(
        `UPDATE ozon_upload_items SET status = 'failed', error_message = ?, updated_at = ? WHERE id = ?`,
        [String(err.message).slice(0, 1000), nowIso(), item.id],
      );
    }
  }

  const status = failed === 0 ? 'succeeded' : (ok === 0 ? 'failed' : 'partially_succeeded');
  await db.run('UPDATE ozon_upload_jobs SET status = ?, finished_at = ? WHERE id = ?',
    [status, nowIso(), jobId]);
  return { jobId, status, succeeded: ok, failed };
}
