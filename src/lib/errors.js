export class AppError extends Error {
  constructor(message, { status = 500, code = 'internal_error', details = null } = {}) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const badRequest = (message, details) =>
  new AppError(message, { status: 400, code: 'bad_request', details });

export const unauthorized = (message = '未登录或会话已失效') =>
  new AppError(message, { status: 401, code: 'unauthorized' });

export const forbidden = (message = '没有权限执行此操作') =>
  new AppError(message, { status: 403, code: 'forbidden' });

export const notFound = (message = '资源不存在') =>
  new AppError(message, { status: 404, code: 'not_found' });

export const conflict = (message, details) =>
  new AppError(message, { status: 409, code: 'conflict', details });
