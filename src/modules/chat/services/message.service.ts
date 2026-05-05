import { Server as SocketServer } from 'socket.io';
import { MessageRepository } from '../repositories/message.repository';
import { ConversationRepository } from '../repositories/conversation.repository';
import { UnreadStore } from '../../../redis/unread.store';
import { Redis } from 'ioredis';
import { REDIS_KEYS, REDIS_TTL } from '../../../config/redis.config';
import { CreateMessageDto, EditMessageDto } from '../dto/create-message.dto';
import { MessageDocument } from '../schemas/message.schema';
import { MessageStatus } from '../enums/message-status.enum';
import { SocketEvent } from '../websocket/socket.events';
import { forbidden, notFound } from '../../../errors/app-error';
import { logger } from '../../../utils/logger';

export interface MessageService {
  sendMessage: (senderId: string, dto: CreateMessageDto, io: SocketServer) => Promise<MessageDocument>;
  getMessages: (
    conversationId: string,
    userId: string,
    limit: number,
    cursor?: string,
  ) => Promise<{ messages: MessageDocument[]; nextCursor: string | null }>;
  editMessage: (
    messageId: string,
    userId: string,
    dto: EditMessageDto,
    io: SocketServer,
  ) => Promise<MessageDocument>;
  deleteMessage: (messageId: string, userId: string, io: SocketServer) => Promise<void>;
  acknowledgeDelivery: (messageId: string, userId: string, io: SocketServer) => Promise<void>;
}

export const createMessageService = (
  messageRepo: MessageRepository,
  conversationRepo: ConversationRepository,
  unreadStore: UnreadStore,
  redisClient: Redis,
): MessageService => {
  const assertParticipant = async (conversationId: string, userId: string): Promise<void> => {
    const isMember = await conversationRepo.isParticipant(conversationId, userId);
    if (!isMember) {
      console.log("[isMember not found]", isMember);
      throw forbidden('Not a participant of this conversation');
    }
    console.log("[isMember found]", isMember);
  };

  const sendMessage = async (
    senderId: string,
    dto: CreateMessageDto,
    io: SocketServer,
  ): Promise<MessageDocument | any> => {
    try {
      await assertParticipant(dto.conversationId, senderId);

      console.log("[message]", {
        conversationId: dto.conversationId,
        senderId,
        type: dto.type,
        content: dto.content,
        attachments: dto.attachments,
      });
      const message = await messageRepo.create({
        conversationId: dto.conversationId,
        senderId,
        type: dto.type,
        content: dto.content,
        attachments: dto.attachments,
      });
      console.log("[message created ----]", message);

      await conversationRepo.updateLastMessage(dto.conversationId, message._id);

      const lastMessagePreview = {
        _id: message._id,
        content: message.content,
        senderId: message.senderId,
        createdAt: message.createdAt,
      };
      await redisClient.setex(
        REDIS_KEYS.lastMessage(dto.conversationId),
        REDIS_TTL.lastMessage,
        JSON.stringify(lastMessagePreview),
      );

      const conversation = await conversationRepo.findById(dto.conversationId);
      const recipients = conversation?.participants.filter((p) => p !== senderId) ?? [];

      await Promise.all(
        recipients.map((userId) => unreadStore.increment(userId, dto.conversationId)),
      );

      io.to(dto.conversationId).emit(SocketEvent.MessageCreated, message);

      await messageRepo.upsertStatus(String(message._id), senderId, MessageStatus.Sent);

      logger.info('Message sent', { messageId: message._id, conversationId: dto.conversationId });
      return message;
    } catch (error) {
      console.error("[error]", error);
    }
  };

  const getMessages = async (
    conversationId: string,
    userId: string,
    limit: number,
    cursor?: string,
  ): Promise<{ messages: MessageDocument[]; nextCursor: string | null }> => {
    await assertParticipant(conversationId, userId);

    const raw = await messageRepo.findByConversation(conversationId, limit, cursor);
    const hasMore = raw.length > limit;
    const messages = hasMore ? raw.slice(0, limit) : raw;

    const nextCursor =
      hasMore && messages.length > 0
        ? messages[messages.length - 1].createdAt.toISOString()
        : null;

    return { messages, nextCursor };
  };

  const editMessage = async (
    messageId: string,
    userId: string,
    dto: EditMessageDto,
    io: SocketServer,
  ): Promise<MessageDocument> => {
    const updated = await messageRepo.edit(messageId, userId, dto.content);
    if (!updated) {
      throw notFound('Message');
    }

    io.to(String(updated.conversationId)).emit(SocketEvent.MessageUpdated, updated);
    return updated;
  };

  const deleteMessage = async (
    messageId: string,
    userId: string,
    io: SocketServer,
  ): Promise<void> => {
    const deleted = await messageRepo.softDelete(messageId, userId);
    if (!deleted) {
      throw notFound('Message');
    }

    io.to(String(deleted.conversationId)).emit(SocketEvent.MessageDeleted, {
      messageId,
      conversationId: deleted.conversationId,
    });
  };

  const acknowledgeDelivery = async (
    messageId: string,
    userId: string,
    io: SocketServer,
  ): Promise<void> => {
    const status = await messageRepo.upsertStatus(messageId, userId, MessageStatus.Delivered);
    const message = await messageRepo.findById(messageId);
    if (message) {
      io.to(String(message.conversationId)).emit(SocketEvent.MessageDelivered, {
        messageId,
        userId,
        status: status.status,
        timestamp: status.timestamp,
      });
    }
  };

  return { sendMessage, getMessages, editMessage, deleteMessage, acknowledgeDelivery };
};
