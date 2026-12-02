import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { DbClient } from '../src/db/client.js';
import { ensureAdmin } from '../src/services/auth.js';
import { createApp } from '../src/app.js';

const nativeFetch = globalThis.fetch;

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const silentLogger = { debug() {}, info() {}, warn() {}, error() {} };

export async function startTestServer(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ozvis-test-'));
  const db = new DbClient({
    dbPath: path.join(dir, 'test.db'),
    migrationsDir: path.join(root, 'src', 'db', 'migrations'),
  });
  await db.ready;

  const config = {
    root,
    env: 'test',
    publicDir: path.join(root, 'public'),
    storageDir: path.join(dir, 'storage'),
    sessionTtlDays: 7,
    bodyLimitBytes: 1024 * 1024,
    isProduction: false,
    appSecret: 'test-secret',
    adminUsername: 'admin',
    adminPassword: 'admin123',
  };
  await ensureAdmin(db, config, silentLogger);

  const app = createApp({ db, config, logger: silentLogger, startedAt: Date.now() });
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  return { base: `http://127.0.0.1:${port}`, db, server, config };
}

export function client(base) {
  let cookie = '';
  let csrf = '';
  return {
    setCookie(value) { cookie = value; },
    get csrf() { return csrf; },
    async request(pathname, { method = 'GET', body, headers = {}, noCsrf = false } = {}) {
      const h = { ...headers };
      if (body !== undefined) h['Content-Type'] = 'application/json';
      if (cookie) h.Cookie = cookie;
      if (csrf && method !== 'GET' && !noCsrf) h['X-CSRF-Token'] = csrf;
      const res = await nativeFetch(base + pathname, {
        method, headers: h, body: body === undefined ? undefined : JSON.stringify(body),
      });
      const setCookie = res.headers.getSetCookie?.() || [];
      if (setCookie.length) cookie = setCookie.map((c) => c.split(';')[0]).join('; ');
      let json = null;
      try { json = await res.json(); } catch { /* ignore */ }
      return { status: res.status, json, headers: res.headers };
    },
    async upload(pathname, buffer, contentType = 'image/png') {
      const h = { 'Content-Type': contentType };
      if (cookie) h.Cookie = cookie;
      if (csrf) h['X-CSRF-Token'] = csrf;
      const res = await nativeFetch(base + pathname, { method: 'POST', headers: h, body: buffer });
      let json = null;
      try { json = await res.json(); } catch { /* ignore */ }
      return { status: res.status, json };
    },
    async login(username = 'admin', password = 'admin123') {
      const r = await this.request('/api/v1/auth/login', { method: 'POST', body: { username, password } });
      if (r.json?.csrf_token) csrf = r.json.csrf_token;
      return r;
    },
  };
}
