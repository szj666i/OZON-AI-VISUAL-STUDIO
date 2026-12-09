import crypto from 'node:crypto';
import path from 'node:path';
import { Router } from './lib/router.js';
import { authenticate } from './services/auth.js';
import { registerAuthRoutes } from './routes/auth.js';
import { registerStoreRoutes } from './routes/stores.js';
import { registerUserRoutes } from './routes/users.js';
import { registerTaskRoutes } from './routes/tasks.js';
import { registerAssetRoutes } from './routes/assets.js';
import { registerProductRoutes } from './routes/products.js';
import { registerTaijiRoutes } from './routes/taiji.js';
import { registerTemplateRoutes } from './routes/templates.js';
import { registerGenerationRoutes } from './routes/generations.js';
import { registerReviewRoutes } from './routes/reviews.js';
import { registerUploadRoutes } from './routes/uploads.js';
import { registerPublicRoutes } from './routes/public.js';
import { registerLogRoutes } from './routes/logs.js';
import { registerSystemRoutes } from './routes/system.js';
import {
  applySecurityHeaders, parseCookies, readBody, readJson, sendError, sendJson,
} from './lib/http.js';
import { AppError, notFound, unauthorized, forbidden } from './lib/errors.js';
import { serveStatic } from './lib/static.js';

const MUTATING = new Set(['POST', 'PATCH', 'PUT', 'DELETE']);

// 说明：前端使用 Vue UMD + 运行时模板编译（项目要求不引入打包体系），
// Vue 编译器依赖 new Function，因此 CSP 需允许 'unsafe-eval'。
// 页面不插入任何用户 HTML，所有插值由 Vue 转义；后续可改为预编译 render 函数以收紧 CSP。
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

export function createApp({ db, config, logger, runner, startedAt = Date.now() }) {
  const router = new Router();
  registerSystemRoutes(router, { db, startedAt });
  registerAuthRoutes(router);
  registerStoreRoutes(router);
  registerUserRoutes(router);
  registerTaskRoutes(router);
  registerAssetRoutes(router);
  registerProductRoutes(router);
  registerTaijiRoutes(router);
  registerTemplateRoutes(router);
  registerGenerationRoutes(router);
  registerReviewRoutes(router);
  registerUploadRoutes(router);
  registerPublicRoutes(router);
  registerLogRoutes(router);

  return async function handle(req, res) {
    const requestId = crypto.randomUUID();
    res.setHeader('X-Request-Id', requestId);
    applySecurityHeaders(res);
    res.setHeader('Content-Security-Policy', CSP);

    let url;
    try {
      url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    } catch {
      sendError(res, new AppError('非法请求地址', { status: 400, code: 'bad_request' }), requestId);
      return;
    }

    try {
      if (!url.pathname.startsWith('/api/')) {
        if (serveStatic(req, res, config.publicDir, url.pathname)) return;
        if (req.method === 'GET' && serveStatic(req, res, config.publicDir, '/index.html')) return;
        throw notFound('页面不存在');
      }

      const found = router.match(req.method, url.pathname);
      if (!found) throw notFound('接口不存在');
      const { route, params } = found;

      const token = parseCookies(req).sid;
      const auth = route.options?.public ? null : await authenticate(db, token);
      if (!route.options?.public && !auth) throw unauthorized();

      if (auth && MUTATING.has(req.method)) {
        const csrf = req.headers['x-csrf-token'];
        if (!csrf || csrf !== auth.session.csrf) {
          throw forbidden('CSRF 校验失败，请刷新页面后重试');
        }
      }

      let body = {};
      let raw = null;
      if (MUTATING.has(req.method)) {
        if (route.options?.rawBody) {
          raw = await readBody(req, route.options.maxBody || config.bodyLimitBytes);
          if (raw.length > (route.options.maxBody || config.bodyLimitBytes)) {
            throw new AppError('文件过大', { status: 413, code: 'payload_too_large' });
          }
        } else {
          body = await readJson(req, config.bodyLimitBytes);
        }
      }

      const ctx = {
        db, config, logger, runner, req, res, requestId, params, body, raw,
        query: url.searchParams,
        token,
        user: auth?.user || null,
        session: auth?.session || null,
        ip: req.socket?.remoteAddress || '',
        secret: config.appSecret,
      };

      const result = await route.handler(ctx);
      if (result === null || res.writableEnded) return;

      if (result && typeof result === 'object' && ('body' in result || 'status' in result)) {
        sendJson(res, result.status || 200, result.body ?? { ok: true });
      } else {
        sendJson(res, 200, result ?? { ok: true });
      }
    } catch (err) {
      const status = err instanceof AppError ? err.status : 500;
      logger.error?.('request failed', {
        requestId, method: req.method, path: url.pathname, status,
        message: err.message,
        stack: err.stack ? String(err.stack).slice(0, 900) : undefined,
      });
      if (!res.headersSent) sendError(res, err, requestId);
      else res.end();
    }
  };
}

export function contentSecurityPolicy() {
  return CSP;
}

export function staticDirFor(config) {
  return path.join(config.root, 'public');
}
