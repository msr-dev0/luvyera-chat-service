import { Router } from 'express';
import { Server as SocketServer } from 'socket.io';
import { authMiddleware } from '../../../middleware/auth.middleware';
import { createConversationRepository } from '../repositories/conversation.repository';
import { createConversationService } from '../services/conversation.service';
import { createConversationController } from '../controllers/conversation.controller';
import { createUnreadStore } from '../../../redis/unread.store';
import { redisClient } from '../../../redis/redis.client';

export const createConversationRouter = (io: SocketServer): Router => {
  const router = Router();

  const conversationRepo = createConversationRepository();
  const unreadStore = createUnreadStore(redisClient);
  const conversationService = createConversationService(conversationRepo, unreadStore, redisClient);
  const controller = createConversationController(conversationService, io);

  router.use(authMiddleware);

  router.post('/', controller.createConversation);
  router.get('/', controller.getConversations);
  router.get('/:id', controller.getConversationById);
  router.get('/:id/unread', controller.getUnreadCount);

  return router;
};
