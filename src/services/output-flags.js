import { badRequest } from '../lib/errors.js';
import { getOutputWithStore } from './reviews.js';

export async function setOutputFlags(db, outputId, { favorite, discarded }) {
  if (favorite === undefined && discarded === undefined) throw badRequest('没有需要更新的标记');
  const sets = [];
  const params = [];
  if (favorite !== undefined) { sets.push('is_favorite = ?'); params.push(favorite ? 1 : 0); }
  if (discarded !== undefined) { sets.push('is_discarded = ?'); params.push(discarded ? 1 : 0); }
  params.push(outputId);
  await db.run(`UPDATE generation_outputs SET ${sets.join(', ')} WHERE id = ?`, params);
  return { output_id: outputId, favorite: Boolean(favorite), discarded: Boolean(discarded) };
}

export async function getOutputDetail(db, outputId) {
  const output = await getOutputWithStore(db, outputId);
  const product = await db.get('SELECT images_json, name_ru, offer_id FROM products WHERE id = ?', [output.product_id]);
  let original = null;
  try {
    const images = JSON.parse(product?.images_json || '[]');
    original = images[0] || null;
  } catch { original = null; }
  return {
    id: output.id,
    product_id: output.product_id,
    offer_id: output.offer_id,
    name_ru: output.name_ru,
    review_status: output.review_status,
    upload_status: output.upload_status,
    model: output.model_id,
    prompt: output.prompt_snapshot,
    created_at: output.created_at,
    is_favorite: Boolean(output.is_favorite),
    is_discarded: Boolean(output.is_discarded),
    url: output.asset_id ? `/api/v1/assets/${output.asset_id}/content` : null,
    original_image: original,
    download_url: `/api/v1/outputs/${output.id}/download`,
  };
}
