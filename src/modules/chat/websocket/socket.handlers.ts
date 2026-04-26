import { Socket, Server as SocketServer } from 'socket.io';
import { MessageService } from '../services/message.service';
import { ConversationService } from '../services/conversation.service';
import { PresenceService } from '../services/presence.service';
import { ReactionService } from '../services/reaction.service';
import { SocketEvent } from './socket.events';
import { createMessageSchema, editMessageSchema, addReactionSchema } from '../dto/create-message.dto';
import { logger } from '../../../utils/logger';

interface SocketHandlerDeps {
  messageService: MessageService;
  conversationService: ConversationService;
  presenceService: PresenceService;
  reactionService: ReactionService;
}

const safeEmitError = (socket: Socket, message: string): void => {
  socket.emit(SocketEvent.Error, { message });
};

/** Socket.IO only delivers `io.to(conversationId)` to sockets that joined that room. */
const ensureInConversationRoom = async (
  socket: Socket,
  conversationService: ConversationService,
  conversationId: string,
  userId: string,
): Promise<void> => {
  await conversationService.getConversationById(conversationId, userId);
  await socket.join(conversationId);
};

export const registerSocketHandlers = (
  io: SocketServer,
  socket: Socket,
  deps: SocketHandlerDeps,
): void => {
  const { messageService, conversationService, presenceService, reactionService } = deps;
  const userId = socket.user.userId;

  presenceService.handleUserOnline(userId, socket.id, io).catch((err) => {
    logger.error('Failed to mark user online', { userId, error: err.message });
  });

  socket.on(SocketEvent.JoinConversation, async ({ conversationId }: { conversationId: string }) => {
    try {
      await conversationService.getConversationById(conversationId, userId);
      await socket.join(conversationId);
      logger.debug('User joined conversation', { userId, conversationId, socketId: socket.id });
    } catch (err) {
      safeEmitError(socket, (err as Error).message);
    }
  });

  socket.on(SocketEvent.LeaveConversation, ({ conversationId }: { conversationId: string }) => {
    socket.leave(conversationId);
    logger.debug('User left conversation', { userId, conversationId });
  });

  socket.on(SocketEvent.SendMessage, async (payload: unknown) => {
    try {
      const dto = createMessageSchema.parse(payload);
      await ensureInConversationRoom(socket, conversationService, dto.conversationId, userId);
      await messageService.sendMessage(userId, dto, io);
    } catch (err) {
      safeEmitError(socket, (err as Error).message);
    }
  });

  socket.on(SocketEvent.TypingStart, async ({ conversationId }: { conversationId: string }) => {
    try {
      await ensureInConversationRoom(socket, conversationService, conversationId, userId);
      await presenceService.setTyping(userId, conversationId, true, io);
    } catch (err) {
      logger.warn('Typing start error', { userId, error: (err as Error).message });
    }
  });

  socket.on(SocketEvent.TypingStop, async ({ conversationId }: { conversationId: string }) => {
    try {
      await ensureInConversationRoom(socket, conversationService, conversationId, userId);
      await presenceService.setTyping(userId, conversationId, false, io);
    } catch (err) {
      logger.warn('Typing stop error', { userId, error: (err as Error).message });
    }
  });

  socket.on(
    SocketEvent.AddReaction,
    async ({ messageId, emoji }: { messageId: string; emoji: string }) => {
      try {
        const dto = addReactionSchema.parse({ emoji });
        await reactionService.addReaction(messageId, userId, dto.emoji, io);
      } catch (err) {
        safeEmitError(socket, (err as Error).message);
      }
    },
  );

  socket.on(
    SocketEvent.EditMessage,
    async ({ messageId, content }: { messageId: string; content: string }) => {
      try {
        const dto = editMessageSchema.parse({ content });
        await messageService.editMessage(messageId, userId, dto, io);
      } catch (err) {
        safeEmitError(socket, (err as Error).message);
      }
    },
  );

  socket.on(SocketEvent.DeleteMessage, async ({ messageId }: { messageId: string }) => {
    try {
      await messageService.deleteMessage(messageId, userId, io);
    } catch (err) {
      safeEmitError(socket, (err as Error).message);
    }
  });

  socket.on(
    SocketEvent.MarkRead,
    async ({
      conversationId,
      lastMessageId,
    }: {
      conversationId: string;
      lastMessageId: string;
    }) => {
      try {
        await ensureInConversationRoom(socket, conversationService, conversationId, userId);
        await conversationService.markAsRead(userId, conversationId, lastMessageId);

        await messageService.acknowledgeDelivery(lastMessageId, userId, io);

        io.to(conversationId).emit(SocketEvent.MessageRead, {
          conversationId,
          userId,
          lastMessageId,
          timestamp: new Date(),
        });
      } catch (err) {
        safeEmitError(socket, (err as Error).message);
      }
    },
  );

  socket.on('disconnect', async () => {
    try {
      await presenceService.handleUserOffline(userId, socket.id, io);
      logger.debug('Socket disconnected', { userId, socketId: socket.id });
    } catch (err) {
      logger.error('Disconnect handler error', { userId, error: (err as Error).message });
    }
  });

  socket.on('error', (err: Error) => {
    logger.error('Socket error', { userId, socketId: socket.id, error: err.message });
  });
};
