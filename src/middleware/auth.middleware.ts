import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config/config';
import { sendError } from '../utils/response';
import { ErrorCode } from '../errors/app-error';
import { logger } from '../utils/logger';

interface JwtPayload {
  userId: string;
  sessionId: string;
  iat: number;
  exp: number;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user: { userId: string; sessionId: string };
      token: string;
    }
  }
}

export const authMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const authHeader = req.headers['authorization'];
    if (!authHeader?.startsWith('Bearer ')) {
      sendError(res, 'Missing or malformed Authorization header', 401, {
        code: ErrorCode.UNAUTHORIZED,
      });
      return;
    }

    const token = authHeader.slice(7);

    let payload: JwtPayload;
    try {
      payload = jwt.verify(token, config.JWT_SECRET) as JwtPayload;
    } catch (jwtErr) {
      const isExpired = (jwtErr as Error).name === 'TokenExpiredError';
      sendError(res, isExpired ? 'Token has expired' : 'Invalid token', 401, {
        code: ErrorCode.UNAUTHORIZED,
      });
      return;
    }

    if (!payload.userId) {
      sendError(res, 'Invalid token payload', 401, { code: ErrorCode.UNAUTHORIZED });
      return;
    }

    req.user = { userId: payload.userId, sessionId: payload.sessionId };
    req.token = token;

    next();
  } catch (err) {
    logger.error('Auth middleware unexpected error', { error: (err as Error).message });
    next(err);
  }
};
