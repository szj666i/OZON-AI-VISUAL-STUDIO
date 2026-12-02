import { nowIso } from '../lib/crypto.js';
import { badRequest, notFound } from '../lib/errors.js';

export async function refreshProductImages(db, client, product) {
  if (!product.product_id) throw badRequest('商品缺少 Ozon product_id');
  const res = await client.call('/v2/product/pictures/info', { product_id: [String(product.product_id)] });
  const item = (res.items || res.result?.items || [])[0];
  if (!item) throw notFound('Ozon 未返回图片信息');
  if (item.errors && item.errors.length) {
    throw badRequest('Ozon 图片读取存在错误：' + item.errors.map((e) => e.message || e.code).join('; '));
  }
  const toArray = (v) => (Array.isArray(v) ? v : (v ? [v] : []));
  const rows = [];
  let order = 0;
  const primary = toArray(item.primary_photo)[0];
  if (primary) rows.push({ role: 'primary', url: primary, order: order++ });
  for (const url of toArray(item.photo)) rows.push({ role: 'gallery', url, order: order++ });
  for (const url of toArray(item.color_photo)) rows.push({ role: 'color', url, order: order++ });
  for (const url of toArray(item.photo_360)) rows.push({ role: '360', url, order: order++ });

  const ts = nowIso();
  const tx = [{ sql: 'DELETE FROM product_images WHERE product_id = ?', params: [product.id] }];
  for (const r of rows) {
    tx.push({
      sql: `INSERT INTO product_images (product_id, image_role, sort_order, remote_url, updated_at)
            VALUES (?, ?, ?, ?, ?)`,
      params: [product.id, r.role, r.order, r.url, ts],
    });
  }
  await db.tx(tx);
  return rows;
}

export async function getCurrentImages(db, productId) {
  const rows = await db.all(
    'SELECT image_role, sort_order, remote_url FROM product_images WHERE product_id = ? ORDER BY sort_order',
    [productId],
  );
  return rows.map((r) => ({ role: r.image_role, order: r.sort_order, url: r.remote_url }));
}

/**
 * 构建目标图片集：
 * - replace_main：新图为主图，旧主图保留到画廊首位，其余保持
 * - append：新图追加到画廊末尾
 * - replace_all：目标集只包含新图
 */
export function buildTargetImages(current, newUrls, strategy) {
  if (!Array.isArray(newUrls) || !newUrls.length) throw badRequest('没有可回传的生成图片');
  if (!['replace_main', 'append', 'replace_all'].includes(strategy)) throw badRequest('不支持的回传策略');
  const primary = current.find((c) => c.role === 'primary');
  const gallery = current.filter((c) => c.role === 'gallery');
  const others = current.filter((c) => c.role !== 'primary' && c.role !== 'gallery');

  let target = [];
  if (strategy === 'replace_all') {
    target = newUrls.map((u, i) => ({ role: i === 0 ? 'primary' : 'gallery', url: u }));
  } else if (strategy === 'replace_main') {
    const keptPrimary = primary ? [{ role: 'gallery', url: primary.url }] : [];
    target = [
      { role: 'primary', url: newUrls[0] },
      ...keptPrimary,
      ...newUrls.slice(1).map((u) => ({ role: 'gallery', url: u })),
      ...gallery.map((g) => ({ role: 'gallery', url: g.url })),
      ...others,
    ];
  } else {
    target = [
      ...(primary ? [{ role: 'primary', url: primary.url }] : []),
      ...gallery.map((g) => ({ role: 'gallery', url: g.url })),
      ...newUrls.map((u) => ({ role: 'gallery', url: u })),
      ...others,
    ];
  }

  target = target.map((t, i) => ({ ...t, order: i }));
  return target;
}

export function diffImages(current, target) {
  const cur = new Set(current.map((c) => c.url));
  const tgt = new Set(target.map((t) => t.url));
  const curPrimary = current.find((c) => c.role === 'primary')?.url || null;
  const tgtPrimary = target.find((t) => t.role === 'primary')?.url || null;
  return {
    added: target.filter((t) => !cur.has(t.url)).map((t) => t.url),
    removed: current.filter((c) => !tgt.has(c.url)).map((c) => c.url),
    kept: target.filter((t) => cur.has(t.url)).map((t) => t.url),
    primary_before: curPrimary,
    primary_after: tgtPrimary,
    primary_changed: curPrimary !== tgtPrimary,
    count_before: current.length,
    count_after: target.length,
  };
}

export function toOzonPayload(product, target) {
  const primary = target.find((t) => t.role === 'primary')?.url || null;
  const images = target.filter((t) => t.role === 'gallery').map((t) => t.url);
  const color = target.filter((t) => t.role === 'color').map((t) => t.url);
  return {
    offer_id: product.offer_id,
    ...(primary ? { primary_image: primary } : {}),
    ...(images.length ? { images } : {}),
    ...(color.length ? { color_image: color } : {}),
  };
}
