import 'dotenv/config';
import http from 'http';
import express from 'express';
import { config } from './config/config';
import { connectMongo, disconnectMongo } from './database/mongo.connection';
import { connectRedis, disconnectRedis } from './redis/redis.connection';
import { redisPublisher, redisSubscriber } from './redis/redis.client';
import { buildContainer } from './container';
import { createSocketServer } from './modules/chat/websocket/socket.server';
import { createApp } from './app';
import { logger } from './utils/logger';

const bootstrap = async (): Promise<void> => {
  // ── External connections ──────────────────────────────────────────────────
  await connectMongo();
  await connectRedis();

  // ── Dependency graph ──────────────────────────────────────────────────────
  const { conversationService, messageService, presenceService, reactionService } = buildContainer();

  // ── HTTP + Socket.IO ──────────────────────────────────────────────────────
  // Express app is created first so it can be passed as the HTTP request
  // listener. Socket.IO then attaches its upgrade handler on top of the
  // same httpServer instance — order does not matter for WS upgrades.
  const proxyApp = express();
  const httpServer = http.createServer(proxyApp);

  const io = createSocketServer(httpServer, {
    conversationService,
    messageService,
    presenceService,
    reactionService,
    redisPublisher,
    redisSubscriber,
  });

  const app = createApp(io);
  
  // Instead of replacing listeners and accidentally removing Socket.IO's Engine.io handlers,
  // we just mount the fully configured Express app into the proxyApp.
  proxyApp.use(app);

  // ── Start listening ───────────────────────────────────────────────────────
  await new Promise<void>((resolve, reject) => {
    httpServer.listen(config.PORT, resolve);
    httpServer.once('error', reject);
  });

  logger.info('Chat service running', { port: config.PORT, env: config.NODE_ENV });

  // ── Graceful shutdown ─────────────────────────────────────────────────────
  const gracefulShutdown = async (signal: string): Promise<void> => {
    logger.info(`${signal} received — shutting down gracefully`);

    const forceExit = setTimeout(() => {
      logger.error('Shutdown timed out — forcing exit');
      process.exit(1);
    }, 15_000);
    forceExit.unref();

    try {
      await new Promise<void>((resolve) => httpServer.close(() => resolve()));
      await io.close();
      await disconnectMongo();
      await disconnectRedis();
      logger.info('Graceful shutdown complete');
      process.exit(0);
    } catch (err) {
      logger.error('Error during shutdown', { error: (err as Error).message });
      process.exit(1);
    }
  };

  process.on('SIGTERM', () => { void gracefulShutdown('SIGTERM'); });
  process.on('SIGINT', () => { void gracefulShutdown('SIGINT'); });
};

// ── Process-level safety nets ─────────────────────────────────────────────────
process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled promise rejection', { reason: String(reason) });
});

process.on('uncaughtException', (err: Error) => {
  logger.error('Uncaught exception', { error: err.message, stack: err.stack });
  process.exit(1);
});

bootstrap().catch((err: Error) => {
  logger.error('Failed to start service', { error: err.message });
  process.exit(1);
});
