import fs from 'node:fs';
import { getAsset, assetFullPath } from '../services/assets.js';
import { verifyAssetSignature } from '../lib/public-url.js';
import { forbidden, notFound } from '../lib/errors.js';

/** 供 Ozon 拉取的签名公开图片（仅生成结果，短时效）。 */
export function registerPublicRoutes(router) {
  router.get('/api/v1/public/assets/:id', async (ctx) => {
    const id = Number(ctx.params.id);
    const exp = ctx.query.get('exp');
    const sig = ctx.query.get('sig');
    if (!verifyAssetSignature({ assetId: id, exp, sig, secret: ctx.config.appSecret })) {
      throw forbidden('图片链接无效或已过期');
    }
    const asset = await getAsset(ctx.db, id);
    if (asset.asset_kind !== 'generated_output') throw forbidden('该文件不允许公开访问');
    const full = assetFullPath(ctx.config, asset);
    if (!fs.existsSync(full)) throw notFound('文件已丢失');
    ctx.res.writeHead(200, {
      'Content-Type': asset.mime_type,
      'Content-Length': asset.byte_size,
      'Cache-Control': 'private, max-age=300',
    });
    fs.createReadStream(full).pipe(ctx.res);
    return null;
  }, { public: true });
}
