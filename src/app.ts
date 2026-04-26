import express, { Application, Request, Response, NextFunction } from 'express';
import morgan from 'morgan';
import cors from 'cors';
import { Server as SocketServer } from 'socket.io';
import { createRootRouter } from './routes/index';
import { exceptionMiddleware, notFoundHandler } from './middleware/exception.middleware';
import { logger } from './utils/logger';

export const createApp = (io: SocketServer): Application => {
  const app = express();

  // ── CORS (browser clients: SPA, static test pages, file:// → Origin: null) ───
  app.use(cors())

  // ── Body parsing ────────────────────────────────────────────────────────────
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  // ── Request logging ─────────────────────────────────────────────────────────
  app.use(
    morgan('combined', {
      stream: { write: (msg) => logger.http(msg.trim()) },
    }),
  );

  // ── Request-ID propagation ───────────────────────────────────────────────────
  app.use((req: Request, res: Response, next: NextFunction) => {
    const id =
      (req.headers['x-request-id'] as string | undefined) ??
      `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    res.setHeader('x-request-id', id);
    next();
  });

  // ── Routes ───────────────────────────────────────────────────────────────────
  app.use('/', createRootRouter(io));

  // ── 404 ──────────────────────────────────────────────────────────────────────
  app.use(notFoundHandler);

  // ── Global exception interceptor ─────────────────────────────────────────────
  app.use(exceptionMiddleware);

  return app;
};
