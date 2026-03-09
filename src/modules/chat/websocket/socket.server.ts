import { Server as HttpServer } from 'http';
import { Server as SocketServer } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { Redis } from 'ioredis';
import { socketAuthMiddleware } from './socket-auth.middleware';
import { registerSocketHandlers } from './socket.handlers';
import { MessageService } from '../services/message.service';
import { ConversationService } from '../services/conversation.service';
import { PresenceService } from '../services/presence.service';
import { ReactionService } from '../services/reaction.service';
import { logger } from '../../../utils/logger';

export interface SocketServerDeps {
  messageService: MessageService;
  conversationService: ConversationService;
  presenceService: PresenceService;
  reactionService: ReactionService;
  redisPublisher: Redis;
  redisSubscriber: Redis;
}

export const createSocketServer = (
  httpServer: HttpServer,
  deps: SocketServerDeps,
): SocketServer => {
  const io = new SocketServer(httpServer, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST'],
      credentials: true,
    },
    // Use the Socket.IO default path (/socket.io) so clients don't need custom config.
    // If you need a custom path, set it identically on both server and client.
    transports: ['websocket', 'polling'],
    pingTimeout: 60_000,
    pingInterval: 25_000,
    maxHttpBufferSize: 1e6,
    allowEIO3: true,
  });

  const pubClient = deps.redisPublisher.duplicate();
  const subClient = deps.redisSubscriber.duplicate();

  io.adapter(createAdapter(pubClient, subClient));

  logger.info('Socket.IO Redis adapter initialized');

  io.use(socketAuthMiddleware);

  io.on('connection', (socket) => {
    logger.info('New socket connection', {
      socketId: socket.id,
      userId: socket.user?.userId,
    });

    registerSocketHandlers(io, socket, {
      messageService: deps.messageService,
      conversationService: deps.conversationService,
      presenceService: deps.presenceService,
      reactionService: deps.reactionService,
    });

    socket.on('disconnect', (reason) => {
      logger.info('Socket disconnected', {
        socketId: socket.id,
        userId: socket.user?.userId,
        reason,
      });
    });
  });



  io.on('error', (error) => {
    logger.error('Socket error', { error: error.message });
  });

  return io;
};
