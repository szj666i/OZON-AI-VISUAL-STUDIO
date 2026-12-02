import fs from 'node:fs';
import { getOutputWithStore, listReviewQueue, reviewHistory, reviewOutput } from '../services/reviews.js';
import { assetFullPath } from '../services/assets.js';
import { createZip } from '../lib/zip.js';
import { badRequest, forbidden, notFound } from '../lib/errors.js';
import { recordAudit } from '../services/audit.js';
import { getOutputDetail, setOutputFlags } from '../services/output-flags.js';

function checkStore(ctx, storeId) {
  if (ctx.user.role === 'admin') return;
  if (!ctx.user.storeIds?.includes(Number(storeId))) throw forbidden('无权访问该店铺');
}

function safeName(value) {
  return String(value || 'image').replace(/[^a-zA-Z0-9._-]+/g, '_').slice(0, 80);
}

export function registerReviewRoutes(router) {
  router.get('/api/v1/reviews/queue', async (ctx) => {
    const storeId = ctx.query.get('store_id') ? Number(ctx.query.get('store_id')) : null;
    if (storeId) checkStore(ctx, storeId);
    const items = await listReviewQueue(ctx.db, {
      storeId,
      status: ctx.query.get('status') || 'pending',
      limit: Math.min(200, Number(ctx.query.get('limit') || 100)),
    });
    return { body: { items } };
  });

  router.post('/api/v1/outputs/:id/review', async (ctx) => {
    const output = await getOutputWithStore(ctx.db, Number(ctx.params.id));
    checkStore(ctx, output.store_id);
    const r = await reviewOutput(ctx.db, output.id, ctx.body || {}, ctx.user.id);
    await recordAudit(ctx.db, {
      storeId: output.store_id, actorId: ctx.user.id, action: 'output.review',
      entityType: 'generation_output', entityId: String(output.id), requestId: ctx.requestId,
      details: { decision: ctx.body?.decision },
    });
    return { body: r };
  });

  router.get('/api/v1/outputs/:id', async (ctx) => {
    const output = await getOutputWithStore(ctx.db, Number(ctx.params.id));
    checkStore(ctx, output.store_id);
    return { body: { output: await getOutputDetail(ctx.db, output.id) } };
  });

  router.post('/api/v1/outputs/:id/flags', async (ctx) => {
    const output = await getOutputWithStore(ctx.db, Number(ctx.params.id));
    checkStore(ctx, output.store_id);
    const r = await setOutputFlags(ctx.db, output.id, ctx.body || {});
    await recordAudit(ctx.db, {
      storeId: output.store_id, actorId: ctx.user.id, action: 'output.flags',
      entityType: 'generation_output', entityId: String(output.id), requestId: ctx.requestId,
      details: ctx.body,
    });
    return { body: r };
  });

  router.get('/api/v1/outputs/:id/reviews', async (ctx) => {
    const output = await getOutputWithStore(ctx.db, Number(ctx.params.id));
    checkStore(ctx, output.store_id);
    return { body: { items: await reviewHistory(ctx.db, output.id) } };
  });

  router.get('/api/v1/outputs/:id/download', async (ctx) => {
    const output = await getOutputWithStore(ctx.db, Number(ctx.params.id));
    checkStore(ctx, output.store_id);
    if (!output.asset_id) throw notFound('图片文件不存在');
    const full = assetFullPath(ctx.config, {
      storage_key: output.storage_key,
    });
    if (!fs.existsSync(full)) throw notFound('文件已丢失');
    const ext = output.mime_type === 'image/png' ? 'png' : (output.mime_type === 'image/webp' ? 'webp' : 'jpg');
    const filename = `${safeName(output.offer_id)}-${output.id}.${ext}`;
    ctx.res.writeHead(200, {
      'Content-Type': output.mime_type || 'application/octet-stream',
      'Content-Length': output.byte_size,
      'Content-Disposition': `attachment; filename="${filename}"`,
    });
    fs.createReadStream(full).pipe(ctx.res);
    return null;
  });

  router.post('/api/v1/outputs/export', async (ctx) => {
    const ids = Array.isArray(ctx.body?.ids) ? ctx.body.ids.map(Number).slice(0, 200) : [];
    if (!ids.length) throw badRequest('请选择要导出的图片');
    const entries = [];
    for (const id of ids) {
      const output = await getOutputWithStore(ctx.db, id);
      checkStore(ctx, output.store_id);
      if (!output.asset_id) continue;
      const full = assetFullPath(ctx.config, { storage_key: output.storage_key });
      if (!fs.existsSync(full)) continue;
      const ext = output.mime_type === 'image/png' ? 'png' : (output.mime_type === 'image/webp' ? 'webp' : 'jpg');
      entries.push({
        name: `${safeName(output.offer_id)}_${output.id}.${ext}`,
        data: fs.readFileSync(full),
      });
    }
    if (!entries.length) throw notFound('所选图片没有可导出的文件');
    const zip = createZip(entries);
    const stamp = new Date().toISOString().slice(0, 10);
    ctx.res.writeHead(200, {
      'Content-Type': 'application/zip',
      'Content-Length': zip.length,
      'Content-Disposition': `attachment; filename="ozon-images-${stamp}.zip"`,
    });
    ctx.res.end(zip);
    return null;
  });
}
