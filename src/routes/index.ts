import { Router, Request, Response } from 'express';
import { Server as SocketServer } from 'socket.io';
import { createConversationRouter } from '../modules/chat/routes/conversation.routes';
import { createMessageRouter } from '../modules/chat/routes/message.routes';
import { getMongoHealth } from '../database/mongo.connection';
import { getRedisHealth } from '../redis/redis.connection';
import { sendSuccess } from '../utils/response';

/**
 * Registers all application routes onto a root router.
 * Each feature domain mounts its own sub-router.
 */
export const createRootRouter = (io: SocketServer): Router => {
  const router = Router();

  router.get('/health', async (_req: Request, res: Response) => {
    const [redisHealth] = await Promise.all([getRedisHealth()]);
    const mongoHealth = getMongoHealth();

    const healthy = mongoHealth.status === 'connected' && redisHealth.status === 'ok';

    sendSuccess(res, {
      service: 'chat-service',
      mongo: mongoHealth,
      redis: redisHealth,
    }, healthy ? 200 : 503);
  });

  router.use('/conversations', createConversationRouter(io));
  router.use('/messages', createMessageRouter(io));

  return router;
};
