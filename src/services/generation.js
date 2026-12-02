import { nowIso, decryptSecret } from '../lib/crypto.js';
import { badRequest, notFound } from '../lib/errors.js';
import { createTaijiClient } from './taiji.js';
import { saveAsset } from './assets.js';

export async function buildProductFacts(db, productId) {
  const p = await db.get('SELECT * FROM products WHERE id = ?', [productId]);
  if (!p) throw notFound('商品不存在');
  const desc = await db.get('SELECT * FROM product_descriptions WHERE product_id = ?', [p.id]);
  const attrs = await db.all(
    `SELECT attribute_name_ru, value_text FROM product_attributes
      WHERE product_id = ? AND value_text IS NOT NULL AND value_text != '' ORDER BY id LIMIT 40`, [p.id]);
  const stock = await db.all('SELECT present_quantity, reserved_quantity FROM product_stock_current WHERE product_id = ?', [p.id]);
  const stockTotal = stock.reduce((n, s) => n + (s.present_quantity || 0), 0);

  const facts = {
    offer_id: p.offer_id,
    sku: p.sku,
    product_id: p.product_id,
    name_ru: p.name_ru,
    name_zh: p.name_zh,
    description: desc?.description || desc?.short_description || '',
    price: p.price_raw,
    currency: p.currency_code,
    attributes: attrs.map((a) => ({ name: a.attribute_name_ru || '', value: a.value_text })),
    stock: stockTotal,
  };
  return facts;
}

export function factsToVariables(facts, { imageType, operatorPrompt }) {
  return {
    product_name_ru: facts.name_ru || '',
    product_name_zh: facts.name_zh || '',
    product_offer_id: facts.offer_id || '',
    product_sku: facts.sku != null ? String(facts.sku) : '',
    product_description: facts.description || '',
    product_attributes: facts.attributes.map((a) => `${a.name}: ${a.value}`).join('; '),
    product_price: facts.price ? `${facts.price} ${facts.currency || ''}`.trim() : '',
    image_type: imageType || '',
    operator_prompt: operatorPrompt || '',
  };
}

export function renderTemplate(templateText, variables) {
  const missing = [];
  const text = String(templateText || '').replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key) => {
    if (variables[key] === undefined || variables[key] === '') { missing.push(key); return ''; }
    return String(variables[key]);
  });
  return { text: text.replace(/\n{3,}/g, '\n\n').trim(), missing };
}

export function defaultPrompt(facts, { imageType, operatorPrompt }) {
  const lines = [
    `商品：${facts.name_ru || facts.offer_id}`,
    facts.description ? `商品简介：${String(facts.description).slice(0, 800)}` : '',
    facts.attributes.length ? `属性：${facts.attributes.map((a) => `${a.name}: ${a.value}`).join('; ')}` : '',
    `图片类型：${imageType}`,
    operatorPrompt ? `运营要求：${operatorPrompt}` : '',
    '要求：商品主体必须真实，不得改变结构、比例、颜色、材质、品牌、配件数量与实际功能；只允许调整背景、光影、构图与使用场景。',
  ];
  return lines.filter(Boolean).join('\n');
}

export async function saveGeneratedImage(db, config, { storeId, buffer, model, createdBy = null, filename = null }) {
  return saveAsset(db, config, {
    storeId, kind: 'generated_output', buffer, filename: filename || `gen-${model || 'image'}.png`,
    createdBy, sourceProvider: 'taiji',
  });
}

export function mockImageBuffer() {
  return Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    'base64',
  );
}

export function createProvider(db, config, { mock = false } = {}) {
  if (mock) {
    return {
      name: 'mock',
      async generate({ model, prompt, n = 1 }) {
        return {
          requestId: `mock-${Date.now()}`,
          images: Array.from({ length: n }, () => ({ b64: mockImageBuffer().toString('base64') })),
          raw: { mock: true, prompt },
        };
      },
    };
  }
  return {
    name: 'taiji',
    async generate(args) {
      const row = await db.get('SELECT * FROM taiji_settings WHERE id = 1');
      if (!row || !row.is_enabled) throw badRequest('太极 API 未配置或未启用');
      const client = createTaijiClient({
        baseUrl: row.base_url,
        apiKey: decryptSecret(row.api_key_encrypted, config.appSecret),
      });
      return client.generate(args);
    },
  };
}

export async function recordApiCall(db, {
  provider, endpoint, statusCode = null, durationMs = null, requestId = null,
  model = null, outcome = null, errorCode = null, errorMessage = null, meta = null,
}) {
  await db.run(
    `INSERT INTO api_call_logs (provider, endpoint, status_code, duration_ms, request_id, model,
                                outcome, error_code, error_message, meta_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [provider, endpoint, statusCode, durationMs, requestId, model,
      outcome, errorCode, errorMessage, meta ? JSON.stringify(meta).slice(0, 10000) : null, nowIso()],
  );
}
