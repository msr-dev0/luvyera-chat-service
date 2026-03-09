import { Response } from 'express';

// ─── Shape ───────────────────────────────────────────────────────────────────

export interface ResponseMeta {
  page?: number;
  limit?: number;
  total?: number;
  nextCursor?: string | null;
  prevCursor?: string | null;
  hasNextPage?: boolean;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  details?: Record<string, unknown>;
  meta?: ResponseMeta;
  timestamp: string;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Send a successful JSON response.
 *
 * @param res     - Express Response object
 * @param data    - Payload to include under `data`
 * @param status  - HTTP status code (default 200)
 * @param meta    - Optional pagination / envelope metadata
 */
export const sendSuccess = <T>(
  res: Response,
  data: T,
  status = 200,
  meta?: ResponseMeta,
): void => {
  const body: ApiResponse<T> = {
    success: true,
    data,
    timestamp: new Date().toISOString(),
  };

  if (meta !== undefined) {
    body.meta = meta;
  }

  res.status(status).json(body);
};

/**
 * Send an error JSON response.
 *
 * @param res     - Express Response object
 * @param message - Human-readable error message
 * @param status  - HTTP status code (default 500)
 * @param details - Optional structured field-level details (e.g. Zod errors)
 */
export const sendError = (
  res: Response,
  message: string,
  status = 500,
  details?: Record<string, unknown>,
): void => {
  const body: ApiResponse<never> = {
    success: false,
    error: message,
    timestamp: new Date().toISOString(),
  };

  if (details !== undefined) {
    body.details = details;
  }

  res.status(status).json(body);
};

/**
 * Send a paginated success response. Automatically builds the `meta` block
 * from the provided options.
 */
export const sendPaginated = <T>(
  res: Response,
  data: T[],
  meta: ResponseMeta,
  status = 200,
): void => {
  sendSuccess(res, data, status, meta);
};
