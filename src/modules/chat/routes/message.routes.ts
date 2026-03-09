import { Router } from 'express';
import { Server as SocketServer } from 'socket.io';
import { authMiddleware } from '../../../middleware/auth.middleware';
import { createConversationRepository } from '../repositories/conversation.repository';
import { createMessageRepository } from '../repositories/message.repository';
import { createMessageService } from '../services/message.service';
import { createReactionService } from '../services/reaction.service';
import { createMessageController } from '../controllers/message.controller';
import { createUnreadStore } from '../../../redis/unread.store';
import { redisClient } from '../../../redis/redis.client';

export const createMessageRouter = (io: SocketServer): Router => {
  const router = Router();

  const conversationRepo = createConversationRepository();
  const messageRepo = createMessageRepository();
  const unreadStore = createUnreadStore(redisClient);

  const messageService = createMessageService(messageRepo, conversationRepo, unreadStore, redisClient);
  const reactionService = createReactionService(messageRepo, conversationRepo);
  const controller = createMessageController(messageService, reactionService, io);

  router.use(authMiddleware);

  router.post('/', controller.sendMessage);
  router.get('/conversation/:id', controller.getMessages);
  router.patch('/:id', controller.editMessage);
  router.delete('/:id', controller.deleteMessage);
  router.post('/:id/reaction', controller.addReaction);

  return router;
};
