import { Types, FilterQuery } from 'mongoose';
import {
  ConversationModel,
  ConversationMemberModel,
  ConversationDocument,
  ConversationMemberDocument,
} from '../schemas/conversation.schema';
import { ConversationType, MemberRole } from '../enums/conversation-type.enum';

export interface ConversationRepository {
  create: (data: {
    type: ConversationType;
    createdBy: string;
    participants: string[];
  }) => Promise<ConversationDocument>;
  findById: (id: string) => Promise<ConversationDocument | null>;
  findByParticipants: (
    userIds: string[],
    type: ConversationType,
  ) => Promise<ConversationDocument | null>;
  findByUserId: (userId: string, limit: number, cursor?: string) => Promise<ConversationDocument[]>;
  updateLastMessage: (conversationId: string, messageId: Types.ObjectId) => Promise<void>;
  addMember: (conversationId: string, userId: string, role?: MemberRole) => Promise<ConversationMemberDocument>;
  removeMember: (conversationId: string, userId: string) => Promise<void>;
  getMember: (conversationId: string, userId: string) => Promise<ConversationMemberDocument | null>;
  getMembers: (conversationId: string) => Promise<ConversationMemberDocument[]>;
  updateLastReadMessage: (
    conversationId: string,
    userId: string,
    messageId: Types.ObjectId,
  ) => Promise<void>;
  isParticipant: (conversationId: string, userId: string) => Promise<boolean>;
}

export const createConversationRepository = (): ConversationRepository => {
  const create = async (data: {
    type: ConversationType;
    createdBy: string;
    participants: string[];
  }): Promise<ConversationDocument> => {
    return ConversationModel.create(data);
  };

  const findById = async (id: string): Promise<ConversationDocument | null> => {
    if (!Types.ObjectId.isValid(id)) return null;
    return ConversationModel.findById(id).lean<ConversationDocument>().exec();
  };

  const findByParticipants = async (
    userIds: string[],
    type: ConversationType,
  ): Promise<ConversationDocument | null> => {
    const filter: FilterQuery<ConversationDocument> = {
      type,
      participants: { $all: userIds, $size: userIds.length },
    };
    return ConversationModel.findOne(filter).lean<ConversationDocument>().exec();
  };

  const findByUserId = async (
    userId: string,
    limit: number,
    cursor?: string,
  ): Promise<ConversationDocument[]> => {
    const filter: FilterQuery<ConversationDocument> = { participants: userId };
    if (cursor) {
      filter.updatedAt = { $lt: new Date(cursor) };
    }
    return ConversationModel.find(filter)
      .sort({ updatedAt: -1 })
      .limit(limit + 1)
      .lean<ConversationDocument[]>()
      .exec();
  };

  const updateLastMessage = async (
    conversationId: string,
    messageId: Types.ObjectId,
  ): Promise<void> => {
    await ConversationModel.findByIdAndUpdate(conversationId, {
      $set: { lastMessageId: messageId },
    }).exec();
  };

  const addMember = async (
    conversationId: string,
    userId: string,
    role: MemberRole = MemberRole.Member,
  ): Promise<ConversationMemberDocument> => {
    return ConversationMemberModel.findOneAndUpdate(
      { conversationId: new Types.ObjectId(conversationId), userId },
      { $setOnInsert: { conversationId: new Types.ObjectId(conversationId), userId, role, joinedAt: new Date() } },
      { upsert: true, new: true },
    ).lean<ConversationMemberDocument>().exec() as Promise<ConversationMemberDocument>;
  };

  const removeMember = async (conversationId: string, userId: string): Promise<void> => {
    await ConversationMemberModel.deleteOne({
      conversationId: new Types.ObjectId(conversationId),
      userId,
    }).exec();
  };

  const getMember = async (
    conversationId: string,
    userId: string,
  ): Promise<ConversationMemberDocument | null> => {
    return ConversationMemberModel.findOne({
      conversationId: new Types.ObjectId(conversationId),
      userId,
    }).lean<ConversationMemberDocument>().exec();
  };

  const getMembers = async (conversationId: string): Promise<ConversationMemberDocument[]> => {
    return ConversationMemberModel.find({
      conversationId: new Types.ObjectId(conversationId),
    }).lean<ConversationMemberDocument[]>().exec();
  };

  const updateLastReadMessage = async (
    conversationId: string,
    userId: string,
    messageId: Types.ObjectId,
  ): Promise<void> => {
    await ConversationMemberModel.updateOne(
      { conversationId: new Types.ObjectId(conversationId), userId },
      { $set: { lastReadMessageId: messageId } },
    ).exec();
  };

  const isParticipant = async (conversationId: string, userId: string): Promise<boolean> => {
    const count = await ConversationModel.countDocuments({
      _id: new Types.ObjectId(conversationId),
      participants: userId,
    }).exec();
    return count > 0;
  };

  return {
    create,
    findById,
    findByParticipants,
    findByUserId,
    updateLastMessage,
    addMember,
    removeMember,
    getMember,
    getMembers,
    updateLastReadMessage,
    isParticipant,
  };
};
