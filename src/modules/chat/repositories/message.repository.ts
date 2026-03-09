import { Types, FilterQuery } from 'mongoose';
import {
  MessageModel,
  MessageStatusModel,
  MessageDocument,
  MessageStatusDocument,
} from '../schemas/message.schema';
import { MessageReactionModel, MessageReactionDocument } from '../schemas/reaction.schema';
import { MessageType } from '../enums/message-type.enum';
import { MessageStatus } from '../enums/message-status.enum';
import { IMessageAttachment } from '../interfaces/message.interface';

export interface MessageRepository {
  create: (data: {
    conversationId: string;
    senderId: string;
    type: MessageType;
    content: string;
    attachments: IMessageAttachment[];
  }) => Promise<MessageDocument>;
  findById: (id: string) => Promise<MessageDocument | null>;
  findByConversation: (
    conversationId: string,
    limit: number,
    cursor?: string,
  ) => Promise<MessageDocument[]>;
  edit: (id: string, senderId: string, content: string) => Promise<MessageDocument | null>;
  softDelete: (id: string, senderId: string) => Promise<MessageDocument | null>;
  upsertStatus: (
    messageId: string,
    userId: string,
    status: MessageStatus,
  ) => Promise<MessageStatusDocument>;
  getStatuses: (messageId: string) => Promise<MessageStatusDocument[]>;
  addReaction: (
    messageId: string,
    userId: string,
    emoji: string,
  ) => Promise<MessageReactionDocument>;
  removeReaction: (messageId: string, userId: string, emoji: string) => Promise<void>;
  getReactions: (messageId: string) => Promise<MessageReactionDocument[]>;
  countUnread: (conversationId: string, afterMessageId?: string) => Promise<number>;
}

export const createMessageRepository = (): MessageRepository => {
  const create = async (data: {
    conversationId: string;
    senderId: string;
    type: MessageType;
    content: string;
    attachments: IMessageAttachment[];
  }): Promise<MessageDocument> => {
    return MessageModel.create({
      ...data,
      conversationId: new Types.ObjectId(data.conversationId),
    });
  };

  const findById = async (id: string): Promise<MessageDocument | null> => {
    if (!Types.ObjectId.isValid(id)) return null;
    return MessageModel.findById(id).lean<MessageDocument>().exec();
  };

  const findByConversation = async (
    conversationId: string,
    limit: number,
    cursor?: string,
  ): Promise<MessageDocument[]> => {
    const filter: FilterQuery<MessageDocument> = {
      conversationId: new Types.ObjectId(conversationId),
      deleted: false,
    };

    if (cursor) {
      filter.createdAt = { $lt: new Date(cursor) };
    }

    return MessageModel.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit + 1)
      .lean<MessageDocument[]>()
      .exec();
  };

  const edit = async (
    id: string,
    senderId: string,
    content: string,
  ): Promise<MessageDocument | null> => {
    return MessageModel.findOneAndUpdate(
      { _id: new Types.ObjectId(id), senderId, deleted: false },
      { $set: { content, edited: true } },
      { new: true },
    ).lean<MessageDocument>().exec();
  };

  const softDelete = async (
    id: string,
    senderId: string,
  ): Promise<MessageDocument | null> => {
    return MessageModel.findOneAndUpdate(
      { _id: new Types.ObjectId(id), senderId },
      { $set: { deleted: true, content: '', attachments: [] } },
      { new: true },
    ).lean<MessageDocument>().exec();
  };

  const upsertStatus = async (
    messageId: string,
    userId: string,
    status: MessageStatus,
  ): Promise<MessageStatusDocument> => {
    return MessageStatusModel.findOneAndUpdate(
      { messageId: new Types.ObjectId(messageId), userId },
      { $set: { status, timestamp: new Date() } },
      { upsert: true, new: true },
    ).lean<MessageStatusDocument>().exec() as Promise<MessageStatusDocument>;
  };

  const getStatuses = async (messageId: string): Promise<MessageStatusDocument[]> => {
    return MessageStatusModel.find({
      messageId: new Types.ObjectId(messageId),
    }).lean<MessageStatusDocument[]>().exec();
  };

  const addReaction = async (
    messageId: string,
    userId: string,
    emoji: string,
  ): Promise<MessageReactionDocument> => {
    return MessageReactionModel.findOneAndUpdate(
      { messageId: new Types.ObjectId(messageId), userId, emoji },
      { $setOnInsert: { messageId: new Types.ObjectId(messageId), userId, emoji, createdAt: new Date() } },
      { upsert: true, new: true },
    ).lean<MessageReactionDocument>().exec() as Promise<MessageReactionDocument>;
  };

  const removeReaction = async (
    messageId: string,
    userId: string,
    emoji: string,
  ): Promise<void> => {
    await MessageReactionModel.deleteOne({
      messageId: new Types.ObjectId(messageId),
      userId,
      emoji,
    }).exec();
  };

  const getReactions = async (messageId: string): Promise<MessageReactionDocument[]> => {
    return MessageReactionModel.find({
      messageId: new Types.ObjectId(messageId),
    }).lean<MessageReactionDocument[]>().exec();
  };

  const countUnread = async (
    conversationId: string,
    afterMessageId?: string,
  ): Promise<number> => {
    const filter: FilterQuery<MessageDocument> = {
      conversationId: new Types.ObjectId(conversationId),
      deleted: false,
    };
    if (afterMessageId && Types.ObjectId.isValid(afterMessageId)) {
      const msg = await MessageModel.findById(afterMessageId).select('createdAt').lean().exec();
      if (msg) {
        filter.createdAt = { $gt: (msg as { createdAt: Date }).createdAt };
      }
    }
    return MessageModel.countDocuments(filter).exec();
  };

  return {
    create,
    findById,
    findByConversation,
    edit,
    softDelete,
    upsertStatus,
    getStatuses,
    addReaction,
    removeReaction,
    getReactions,
    countUnread,
  };
};
