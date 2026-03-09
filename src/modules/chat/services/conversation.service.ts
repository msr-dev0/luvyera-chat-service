import { Types } from 'mongoose';
import { ConversationRepository } from '../repositories/conversation.repository';
import { UnreadStore } from '../../../redis/unread.store';
import { Redis } from 'ioredis';
import { REDIS_KEYS } from '../../../config/redis.config';
import { ConversationType, MemberRole } from '../enums/conversation-type.enum';
import { CreateConversationDto } from '../dto/create-conversation.dto';
import { IConversationPopulated } from '../interfaces/conversation.interface';
import { ConversationDocument } from '../schemas/conversation.schema';
import { badRequest, notFound, forbidden } from '../../../errors/app-error';
import { logger } from '../../../utils/logger';

export interface ConversationService {
  createConversation: (
    creatorId: string,
    dto: CreateConversationDto,
  ) => Promise<ConversationDocument>;
  getConversations: (
    userId: string,
    limit: number,
    cursor?: string,
  ) => Promise<IConversationPopulated[]>;
  getConversationById: (id: string, userId: string) => Promise<ConversationDocument>;
  getUnreadCount: (userId: string, conversationId: string) => Promise<number>;
  markAsRead: (userId: string, conversationId: string, lastMessageId: string) => Promise<void>;
}

export const createConversationService = (
  conversationRepo: ConversationRepository,
  unreadStore: UnreadStore,
  redisClient: Redis,
): ConversationService => {
  const createConversation = async (
    creatorId: string,
    dto: CreateConversationDto,
  ): Promise<ConversationDocument> => {
    const participants = Array.from(new Set([creatorId, ...dto.participantIds]));

    if (dto.type === ConversationType.Direct) {
      if (participants.length !== 2) {
        throw badRequest('Direct conversation requires exactly 2 participants');
      }
      const existing = await conversationRepo.findByParticipants(participants, ConversationType.Direct);
      if (existing) return existing;
    }

    const conversation = await conversationRepo.create({
      type: dto.type,
      createdBy: creatorId,
      participants,
    });

    await Promise.all(
      participants.map((userId, idx) =>
        conversationRepo.addMember(
          String(conversation._id),
          userId,
          idx === 0 ? MemberRole.Admin : MemberRole.Member,
        ),
      ),
    );

    logger.info('Conversation created', { conversationId: conversation._id, type: dto.type });
    return conversation;
  };

  const getConversations = async (
    userId: string,
    limit: number,
    cursor?: string,
  ): Promise<IConversationPopulated[]> => {
    const conversations = await conversationRepo.findByUserId(userId, limit, cursor);

    const ids = conversations.map((c) => String(c._id));
    const unreadCounts = await unreadStore.getAllCounts(userId, ids);

    const lastMessageCache = await Promise.all(
      ids.map((id) => redisClient.get(REDIS_KEYS.lastMessage(id))),
    );

    return conversations.map((conv, idx) => ({
      ...conv,
      unreadCount: unreadCounts[ids[idx]] ?? 0,
      lastMessage: lastMessageCache[idx]
        ? (JSON.parse(lastMessageCache[idx] as string) as IConversationPopulated['lastMessage'])
        : undefined,
    }));
  };

  const getConversationById = async (
    id: string,
    userId: string,
  ): Promise<ConversationDocument> => {
    const conversation = await conversationRepo.findById(id);
    if (!conversation) {
      throw notFound('Conversation');
    }
    if (!conversation.participants.includes(userId)) {
      throw forbidden('You are not a participant of this conversation');
    }
    return conversation;
  };

  const getUnreadCount = async (userId: string, conversationId: string): Promise<number> => {
    return unreadStore.getCount(userId, conversationId);
  };

  const markAsRead = async (
    userId: string,
    conversationId: string,
    lastMessageId: string,
  ): Promise<void> => {
    await Promise.all([
      unreadStore.reset(userId, conversationId),
      conversationRepo.updateLastReadMessage(
        conversationId,
        userId,
        new Types.ObjectId(lastMessageId),
      ),
    ]);
  };

  return { createConversation, getConversations, getConversationById, getUnreadCount, markAsRead };
};
