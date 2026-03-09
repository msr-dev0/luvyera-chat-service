import { Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { config } from '../../../config/config';
import { ISocketUser, ISocketSession } from '../interfaces/socket-user.interface';
import { logger } from '../../../utils/logger';

type SocketNext = (err?: Error) => void;

interface JwtPayload {
  userId: string;
  sessionId?: string;   // optional — user-service may not issue this claim
  iat: number;
  exp: number;
  [key: string]: unknown;
}

// ─── Token extraction ─────────────────────────────────────────────────────────
// Accepts both:
//   • "Bearer <token>"  (standard)
//   • "<token>"         (some clients omit the scheme)
// Also checks socket.handshake.auth.token as a fallback (Socket.IO client SDK).

const extractToken = (socket: Socket): string | null => {
  const authHeader =
    (socket.handshake.headers['authorization'] as string | undefined) ??
    (socket.handshake.headers['Authorization'] as string | undefined);

  if (authHeader) {
    return authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : authHeader.trim();
  }

  // Socket.IO client SDK sends auth via handshake.auth
  const authObj = socket.handshake.auth as Record<string, unknown>;
  if (typeof authObj?.['token'] === 'string') {
    const t = authObj['token'] as string;
    return t.startsWith('Bearer ') ? t.slice(7).trim() : t.trim();
  }

  return null;
};

// ─── Session validation (optional) ───────────────────────────────────────────
// Only called when the JWT contains a sessionId claim.
// If the user-service is unreachable, the socket is rejected.

const validateSession = async (sessionId: string, userId: string): Promise<ISocketSession> => {
  const response = await fetch(
    `${config.USER_SERVICE_URL}/internal/sessions/${sessionId}`,
    {
      headers: {
        'x-internal-service': 'chat-service',
        'x-user-id': userId,
      },
      signal: AbortSignal.timeout(5_000),
    },
  );

  if (!response.ok) {
    throw new Error(`Session validation HTTP ${response.status}`);
  }

  const body = (await response.json()) as { data: ISocketSession };
  if (!body.data?.isValid) {
    throw new Error('Session is no longer valid');
  }
  return body.data;
};

// ─── Middleware ───────────────────────────────────────────────────────────────

export const socketAuthMiddleware = async (socket: Socket, next: SocketNext): Promise<void> => {
  try {
    const token = extractToken(socket);

    if (!token) {
      return next(new Error('Unauthorized: no token provided'));
    }

    // 1 ── Verify JWT signature & expiry
    let payload: JwtPayload;
    try {
      payload = jwt.verify(token, config.JWT_SECRET) as JwtPayload;
    } catch (jwtErr) {
      const expired = (jwtErr as Error).name === 'TokenExpiredError';
      return next(new Error(expired ? 'Unauthorized: token expired' : 'Unauthorized: invalid token'));
    }

    if (!payload.userId) {
      return next(new Error('Unauthorized: userId missing from token'));
    }

    // 2 ── Session validation (only when sessionId is present in the JWT)
    let session: ISocketSession | undefined;
    if (payload.sessionId) {
      try {
        session = await validateSession(payload.sessionId, payload.userId);
      } catch (err) {
        logger.warn('Socket session validation failed', {
          userId: payload.userId,
          sessionId: payload.sessionId,
          error: (err as Error).message,
        });
        return next(new Error('Unauthorized: invalid session'));
      }
    }

    // 3 ── Attach user context to socket
    const user: ISocketUser = {
      userId: payload.userId,
      sessionId: payload.sessionId ?? '',
      iat: payload.iat,
      exp: payload.exp,
    };

    socket.user = user;
    socket.token = token;
    socket.session = session ?? ({} as ISocketSession);

    logger.debug('Socket authenticated', { userId: payload.userId, socketId: socket.id });
    next();
  } catch (err) {
    logger.error('Socket auth middleware error', { error: (err as Error).message });
    next(new Error('Unauthorized: authentication error'));
  }
};
