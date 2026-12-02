import { badRequest, notFound } from '../lib/errors.js';
import { buildProductFacts, defaultPrompt, factsToVariables, renderTemplate } from './generation.js';
import { getTemplateVersion } from './templates.js';

export async function previewPrompts(db, { storeId, productIds, imageType, templateVersionId, operatorPrompt }) {
  if (!Array.isArray(productIds) || !productIds.length) throw badRequest('请选择商品');
  const placeholders = productIds.map(() => '?').join(',');
  const products = await db.all(
    `SELECT id, offer_id FROM products WHERE store_id = ? AND id IN (${placeholders})`,
    [storeId, ...productIds],
  );
  if (products.length !== productIds.length) throw badRequest('存在不属于当前店铺的商品');

  const version = templateVersionId ? await getTemplateVersion(db, templateVersionId) : null;
  const items = [];
  for (const p of products) {
    const facts = await buildProductFacts(db, p.id);
    let prompt;
    let missing = [];
    if (version) {
      const rendered = renderTemplate(version.template_text, factsToVariables(facts, { imageType, operatorPrompt }));
      prompt = rendered.text;
      missing = rendered.missing;
    } else {
      prompt = defaultPrompt(facts, { imageType, operatorPrompt });
    }
    items.push({
      product_id: p.id,
      offer_id: p.offer_id,
      name_ru: facts.name_ru,
      prompt,
      missing_variables: missing,
      facts_summary: {
        description_chars: (facts.description || '').length,
        attribute_count: facts.attributes.length,
        price: facts.price,
        stock: facts.stock,
      },
    });
  }
  return { items };
}

export async function ensureProduct(db, storeId, productId) {
  const p = await db.get('SELECT id FROM products WHERE id = ? AND store_id = ?', [productId, storeId]);
  if (!p) throw notFound('商品不存在');
  return p;
}
