// ─── Error Codes ─────────────────────────────────────────────────────────────

export enum ErrorCode {
  // 4xx – Client
  BAD_REQUEST = 'BAD_REQUEST',
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  UNAUTHORIZED = 'UNAUTHORIZED',
  FORBIDDEN = 'FORBIDDEN',
  NOT_FOUND = 'NOT_FOUND',
  CONFLICT = 'CONFLICT',
  UNPROCESSABLE = 'UNPROCESSABLE_ENTITY',
  TOO_MANY_REQUESTS = 'TOO_MANY_REQUESTS',

  // 5xx – Server
  INTERNAL_ERROR = 'INTERNAL_SERVER_ERROR',
  SERVICE_UNAVAILABLE = 'SERVICE_UNAVAILABLE',
  UPSTREAM_ERROR = 'UPSTREAM_ERROR',
}

// ─── AppError shape ───────────────────────────────────────────────────────────

export interface AppErrorOptions {
  message: string;
  statusCode: number;
  code: ErrorCode;
  details?: Record<string, unknown>;
  cause?: Error;
}

/**
 * Branded Error subclass so `instanceof AppError` works reliably across
 * module boundaries. We use a class only for `Error` inheritance — all
 * construction goes through factory functions below.
 */
export class AppError extends Error {
  readonly statusCode: number;
  readonly code: ErrorCode;
  readonly details?: Record<string, unknown>;
  readonly isOperational: boolean = true;

  constructor({ message, statusCode, code, details, cause }: AppErrorOptions) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;

    if (cause) {
      this.cause = cause;
    }

    // Restores prototype chain in transpiled ES5 environments
    Object.setPrototypeOf(this, new.target.prototype);
    Error.captureStackTrace(this, this.constructor);
  }
}

// ─── Factory functions ────────────────────────────────────────────────────────

export const badRequest = (
  message: string,
  details?: Record<string, unknown>,
): AppError =>
  new AppError({ message, statusCode: 400, code: ErrorCode.BAD_REQUEST, details });

export const validationError = (
  message: string,
  details?: Record<string, unknown>,
): AppError =>
  new AppError({ message, statusCode: 400, code: ErrorCode.VALIDATION_ERROR, details });

export const unauthorized = (message = 'Unauthorized'): AppError =>
  new AppError({ message, statusCode: 401, code: ErrorCode.UNAUTHORIZED });

export const forbidden = (message = 'Forbidden'): AppError =>
  new AppError({ message, statusCode: 403, code: ErrorCode.FORBIDDEN });

export const notFound = (resource: string): AppError =>
  new AppError({
    message: `${resource} not found`,
    statusCode: 404,
    code: ErrorCode.NOT_FOUND,
  });

export const conflict = (message: string): AppError =>
  new AppError({ message, statusCode: 409, code: ErrorCode.CONFLICT });

export const unprocessable = (
  message: string,
  details?: Record<string, unknown>,
): AppError =>
  new AppError({ message, statusCode: 422, code: ErrorCode.UNPROCESSABLE, details });

export const tooManyRequests = (message = 'Too many requests'): AppError =>
  new AppError({ message, statusCode: 429, code: ErrorCode.TOO_MANY_REQUESTS });

export const internalError = (message = 'Internal server error', cause?: Error): AppError =>
  new AppError({ message, statusCode: 500, code: ErrorCode.INTERNAL_ERROR, cause });

export const serviceUnavailable = (service: string): AppError =>
  new AppError({
    message: `${service} is currently unavailable`,
    statusCode: 503,
    code: ErrorCode.SERVICE_UNAVAILABLE,
  });

// ─── Type guards ──────────────────────────────────────────────────────────────

export const isAppError = (err: unknown): err is AppError =>
  err instanceof AppError;

export const isOperationalError = (err: unknown): boolean =>
  isAppError(err) && err.isOperational;
