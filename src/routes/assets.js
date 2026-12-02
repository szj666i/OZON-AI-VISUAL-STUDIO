import { assetToPublic, getAsset, openAssetStream, saveAsset, ensureStoreAccess, MAX_ASSET_BYTES } from '../services/assets.js';
import { badRequest, forbidden } from '../lib/errors.js';

export function registerAssetRoutes(router) {
  router.get('/api/v1/assets', async (ctx) => {
    const kind = ctx.query.get('kind');
    const storeId = ctx.query.get('store_id');
    const limit = Math.min(100, Math.max(1, Number(ctx.query.get('limit') || 50)));
    const where = ['is_deleted = 0'];
    const params = [];
    if (kind) { where.push('asset_kind = ?'); params.push(kind); }
    if (storeId) { where.push('store_id = ?'); params.push(Number(storeId)); }
    const rows = await ctx.db.all(
      `SELECT * FROM assets WHERE ${where.join(' AND ')} ORDER BY id DESC LIMIT ?`,
      [...params, limit],
    );
    return { body: { items: rows.map(assetToPublic) } };
  });

  router.post('/api/v1/assets', async (ctx) => {
    const kind = ctx.query.get('kind') || 'operator_reference';
    const storeId = ctx.query.get('store_id') ? Number(ctx.query.get('store_id')) : null;
    if (storeId != null) ensureStoreAccess(ctx, storeId);
    if (storeId == null && ctx.user.role !== 'admin') throw forbidden('运营人员上传参考图需指定所属店铺');
    const asset = await saveAsset(ctx.db, ctx.config, {
      storeId,
      kind,
      buffer: ctx.raw,
      filename: ctx.query.get('filename'),
      createdBy: ctx.user.id,
    });
    return { status: 201, body: { asset } };
  }, { rawBody: true, maxBody: MAX_ASSET_BYTES });

  router.get('/api/v1/assets/:id', async (ctx) => {
    const row = await getAsset(ctx.db, Number(ctx.params.id));
    if (row.store_id != null) ensureStoreAccess(ctx, row.store_id);
    return { body: { asset: assetToPublic(row) } };
  });

  router.get('/api/v1/assets/:id/content', async (ctx) => {
    const row = await getAsset(ctx.db, Number(ctx.params.id));
    if (row.store_id != null) ensureStoreAccess(ctx, row.store_id);
    const stream = await openAssetStream(ctx.config, row);
    ctx.res.writeHead(200, {
      'Content-Type': row.mime_type,
      'Content-Length': row.byte_size,
      'Cache-Control': 'private, max-age=3600',
      'Content-Disposition': `inline; filename="${encodeURIComponent(row.original_filename || 'asset')}"`,
    });
    stream.pipe(ctx.res);
    return null;
  });
}

export function assertImageUpload(ctx) {
  if (!ctx.raw || !ctx.raw.length) throw badRequest('未收到文件内容');
}
