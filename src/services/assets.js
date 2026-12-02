import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { nowIso } from '../lib/crypto.js';
import { badRequest, notFound, forbidden } from '../lib/errors.js';

export const ASSET_KINDS = new Set([
  'ozon_original', 'operator_reference', 'generated_output', 'thumbnail', 'export',
]);

const KIND_LABEL = {
  ozon_original: 'Ozon 商品原图',
  operator_reference: '运营参考图',
  generated_output: 'AI 生成图',
  thumbnail: '缩略图',
  export: '导出文件',
};

export const MAX_ASSET_BYTES = 15 * 1024 * 1024;

function sniffImage(buf) {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return { mime: 'image/png', ext: 'png' };
  }
  if (buf.length >= 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
    return { mime: 'image/webp', ext: 'webp' };
  }
  return null;
}

export function assetToPublic(row) {
  return {
    id: row.id,
    store_id: row.store_id,
    kind: row.asset_kind,
    kind_label: KIND_LABEL[row.asset_kind] || row.asset_kind,
    filename: row.original_filename,
    mime_type: row.mime_type,
    byte_size: row.byte_size,
    width: row.width,
    height: row.height,
    sha256: row.sha256,
    created_at: row.created_at,
    url: `/api/v1/assets/${row.id}/content`,
  };
}

export async function saveAsset(db, config, {
  storeId = null, kind, buffer, filename = null, createdBy = null,
  sourceProvider = null, sourceUrl = null,
}) {
  if (!ASSET_KINDS.has(kind)) throw badRequest('未知的资产类型');
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) throw badRequest('文件内容为空');
  if (buffer.length > MAX_ASSET_BYTES) throw badRequest('文件超过 15MB 限制');

  const sniffed = sniffImage(buffer);
  if (!sniffed) throw badRequest('仅支持 JPEG / PNG / WebP 图片');

  const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
  const now = new Date();
  const sub = path.join(kind, String(now.getUTCFullYear()), String(now.getUTCMonth() + 1).padStart(2, '0'));
  const storageKey = path.posix.join(sub.replace(/\\/g, '/'), `${crypto.randomUUID()}.${sniffed.ext}`);
  const full = path.join(config.storageDir, storageKey);
  await fsp.mkdir(path.dirname(full), { recursive: true });
  await fsp.writeFile(full, buffer);

  const r = await db.run(
    `INSERT INTO assets (store_id, asset_kind, storage_key, original_filename, mime_type, byte_size,
                         sha256, source_provider, source_url, created_by, created_at, is_deleted)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
    [storeId, kind, storageKey, filename, sniffed.mime, buffer.length,
      sha256, sourceProvider, sourceUrl, createdBy, nowIso()],
  );
  const row = await db.get('SELECT * FROM assets WHERE id = ?', [r.lastInsertRowid]);
  return assetToPublic(row);
}

export async function getAsset(db, id) {
  const row = await db.get('SELECT * FROM assets WHERE id = ? AND is_deleted = 0', [id]);
  if (!row) throw notFound('文件不存在');
  return row;
}

export function assetFullPath(config, row) {
  const root = path.resolve(config.storageDir);
  const full = path.resolve(root, row.storage_key);
  if (!full.startsWith(root + path.sep)) throw forbidden('非法文件路径');
  return full;
}

export async function openAssetStream(config, row) {
  const full = assetFullPath(config, row);
  if (!fs.existsSync(full)) throw notFound('文件已丢失');
  return fs.createReadStream(full);
}

export function ensureStoreAccess(ctx, storeId) {
  if (ctx.user?.role === 'admin') return;
  if (storeId == null) throw forbidden('需要指定店铺');
  // 非管理员：店铺归属在路由层通过 user_store_roles 校验
  if (!ctx.user?.storeIds?.includes(Number(storeId))) throw forbidden('无权访问该店铺数据');
}
