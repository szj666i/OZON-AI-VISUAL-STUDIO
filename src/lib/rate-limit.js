const buckets = new Map();

/**
 * 进程内简单限流（单实例部署足够）。
 * 返回 { allowed, remaining, retryAfterMs }。
 */
export function take(key, { limit = 10, windowMs = 10 * 60 * 1000 } = {}) {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || now >= b.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: limit - 1, retryAfterMs: 0 };
  }
  b.count += 1;
  if (b.count > limit) {
    return { allowed: false, remaining: 0, retryAfterMs: b.resetAt - now };
  }
  return { allowed: true, remaining: limit - b.count, retryAfterMs: 0 };
}

export function reset(key) {
  buckets.delete(key);
}

export function _clearAll() {
  buckets.clear();
}
