import crypto from 'node:crypto';

export function signAssetUrl({ assetId, secret, ttlSeconds = 3600, baseUrl }) {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const sig = crypto.createHmac('sha256', secret).update(`${assetId}.${exp}`).digest('base64url');
  const path = `/api/v1/public/assets/${assetId}?exp=${exp}&sig=${sig}`;
  return baseUrl ? baseUrl.replace(/\/+$/, '') + path : path;
}

export function verifyAssetSignature({ assetId, exp, sig, secret }) {
  if (!exp || !sig) return false;
  if (Number(exp) * 1000 < Date.now()) return false;
  const expected = crypto.createHmac('sha256', secret).update(`${assetId}.${exp}`).digest('base64url');
  const a = Buffer.from(String(sig));
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
