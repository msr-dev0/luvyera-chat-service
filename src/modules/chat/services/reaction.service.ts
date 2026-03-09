import { Server as SocketServer } from 'socket.io';
import { MessageRepository } from '../repositories/message.repository';
import { ConversationRepository } from '../repositories/conversation.repository';
import { MessageReactionDocument } from '../schemas/reaction.schema';
import { SocketEvent } from '../websocket/socket.events';
import { notFound, forbidden } from '../../../errors/app-error';
import { logger } from '../../../utils/logger';

export interface ReactionService {
  addReaction: (
    messageId: string,
    userId: string,
    emoji: string,
    io: SocketServer,
  ) => Promise<MessageReactionDocument>;
  removeReaction: (
    messageId: string,
    userId: string,
    emoji: string,
    io: SocketServer,
  ) => Promise<void>;
  getReactions: (messageId: string) => Promise<MessageReactionDocument[]>;
}

export const createReactionService = (
  messageRepo: MessageRepository,
  conversationRepo: ConversationRepository,
): ReactionService => {
  const assertAccess = async (messageId: string, userId: string): Promise<string> => {
    const message = await messageRepo.findById(messageId);
    if (!message || message.deleted) {
      throw notFound('Message');
    }
    const isMember = await conversationRepo.isParticipant(String(message.conversationId), userId);
    if (!isMember) {
      throw forbidden('Access denied');
    }
    return String(message.conversationId);
  };

  const addReaction = async (
    messageId: string,
    userId: string,
    emoji: string,
    io: SocketServer,
  ): Promise<MessageReactionDocument> => {
    const conversationId = await assertAccess(messageId, userId);

    const reaction = await messageRepo.addReaction(messageId, userId, emoji);

    io.to(conversationId).emit(SocketEvent.MessageReactionAdded, {
      messageId,
      userId,
      emoji,
      conversationId,
    });

    logger.debug('Reaction added', { messageId, userId, emoji });
    return reaction;
  };

  const removeReaction = async (
    messageId: string,
    userId: string,
    emoji: string,
    io: SocketServer,
  ): Promise<void> => {
    const conversationId = await assertAccess(messageId, userId);

    await messageRepo.removeReaction(messageId, userId, emoji);

    io.to(conversationId).emit(SocketEvent.MessageReactionAdded, {
      messageId,
      userId,
      emoji: null,
      conversationId,
      removed: true,
    });
  };

  const getReactions = async (messageId: string): Promise<MessageReactionDocument[]> => {
    return messageRepo.getReactions(messageId);
  };

  return { addReaction, removeReaction, getReactions };
};
