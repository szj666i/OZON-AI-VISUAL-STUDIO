const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };
const SECRET_KEYS = /(authorization|api[-_]?key|client[-_]?id|password|token|secret|cookie)/i;

function redact(value, depth = 0) {
  if (value == null || depth > 4) return value;
  if (Array.isArray(value)) return value.map((v) => redact(v, depth + 1));
  if (typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = SECRET_KEYS.test(k) ? '[redacted]' : redact(v, depth + 1);
    }
    return out;
  }
  return value;
}

export function createLogger({ level = 'info' } = {}) {
  const threshold = LEVELS[level] ?? LEVELS.info;
  const write = (lvl, msg, fields = {}) => {
    if (LEVELS[lvl] < threshold) return;
    const line = {
      ts: new Date().toISOString(),
      level: lvl,
      msg,
      ...redact(fields),
    };
    const text = JSON.stringify(line);
    if (lvl === 'error') process.stderr.write(text + '\n');
    else process.stdout.write(text + '\n');
  };
  return {
    debug: (msg, f) => write('debug', msg, f),
    info: (msg, f) => write('info', msg, f),
    warn: (msg, f) => write('warn', msg, f),
    error: (msg, f) => write('error', msg, f),
    child: (base) => createLogger({ level }).withBase?.(base) ?? createLogger({ level }),
  };
}

export const logger = createLogger({ level: process.env.LOG_LEVEL || 'info' });
