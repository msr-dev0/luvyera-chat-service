import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { Error as MongooseError } from 'mongoose';
import { MongoServerError } from 'mongodb';
import { AppError, ErrorCode, isAppError } from '../errors/app-error';
import { sendError } from '../utils/response';
import { logger } from '../utils/logger';

// ─── Not-Found Handler ────────────────────────────────────────────────────────

export const notFoundHandler = (req: Request, res: Response): void => {
  sendError(res, `Cannot ${req.method} ${req.path}`, 404, {
    code: ErrorCode.NOT_FOUND,
  });
};

// ─── Normalizers ──────────────────────────────────────────────────────────────

const fromZodError = (err: ZodError): AppError =>
  new AppError({
    message: 'Validation failed',
    statusCode: 400,
    code: ErrorCode.VALIDATION_ERROR,
    details: err.flatten().fieldErrors as Record<string, unknown>,
  });

const fromMongoServerError = (err: MongoServerError): AppError => {
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern ?? {})[0] ?? 'field';
    return new AppError({
      message: `Duplicate value for ${field}`,
      statusCode: 409,
      code: ErrorCode.CONFLICT,
      details: { field, keyValue: err.keyValue as Record<string, unknown> },
    });
  }
  return new AppError({
    message: 'Database error',
    statusCode: 500,
    code: ErrorCode.INTERNAL_ERROR,
    cause: err,
  });
};

const fromMongooseValidationError = (err: MongooseError.ValidationError): AppError => {
  const details = Object.fromEntries(
    Object.entries(err.errors).map(([field, e]) => [field, e.message]),
  );
  return new AppError({
    message: 'Database validation failed',
    statusCode: 422,
    code: ErrorCode.UNPROCESSABLE,
    details,
  });
};

const fromMongooseCastError = (err: MongooseError.CastError): AppError =>
  new AppError({
    message: `Invalid value for field '${err.path}': expected ${err.kind}`,
    statusCode: 400,
    code: ErrorCode.BAD_REQUEST,
  });

// ─── Normalise any thrown value into an AppError ──────────────────────────────

const normalise = (err: unknown): AppError => {
  if (isAppError(err)) return err;

  if (err instanceof ZodError) return fromZodError(err);

  if (err instanceof MongoServerError) return fromMongoServerError(err);

  if (err instanceof MongooseError.ValidationError) return fromMongooseValidationError(err);

  if (err instanceof MongooseError.CastError) return fromMongooseCastError(err);

  if (err instanceof SyntaxError && 'body' in err) {
    return new AppError({
      message: 'Malformed JSON in request body',
      statusCode: 400,
      code: ErrorCode.BAD_REQUEST,
    });
  }

  // Preserve plain Error objects that carry a statusCode (legacy pattern)
  if (err instanceof Error) {
    const legacyCode = (err as Error & { statusCode?: number }).statusCode;
    if (typeof legacyCode === 'number') {
      return new AppError({
        message: err.message,
        statusCode: legacyCode,
        code: legacyCode < 500 ? ErrorCode.BAD_REQUEST : ErrorCode.INTERNAL_ERROR,
        cause: err,
      });
    }

    return new AppError({
      message: 'Internal server error',
      statusCode: 500,
      code: ErrorCode.INTERNAL_ERROR,
      cause: err,
    });
  }

  return new AppError({
    message: 'An unexpected error occurred',
    statusCode: 500,
    code: ErrorCode.INTERNAL_ERROR,
  });
};

// ─── Global Exception Interceptor ────────────────────────────────────────────

export const exceptionMiddleware = (
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void => {
  const appErr = normalise(err);

  const logPayload = {
    code: appErr.code,
    statusCode: appErr.statusCode,
    message: appErr.message,
    path: req.path,
    method: req.method,
    requestId: res.getHeader('x-request-id') as string | undefined,
    ...(appErr.details ? { details: appErr.details } : {}),
  };

  if (appErr.statusCode >= 500) {
    logger.error('Unhandled exception', {
      ...logPayload,
      stack: appErr.stack,
      cause: appErr.cause instanceof Error ? appErr.cause.message : undefined,
    });
  } else {
    logger.warn('Client error', logPayload);
  }

  const responseMessage =
    appErr.statusCode >= 500 && process.env['NODE_ENV'] === 'production'
      ? 'Internal server error'
      : appErr.message;

  sendError(res, responseMessage, appErr.statusCode, {
    code: appErr.code,
    ...(appErr.details ? { fields: appErr.details } : {}),
  });
};
