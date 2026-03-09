import mongoose, { Schema, Document, Model } from 'mongoose';
import { ConversationType, MemberRole } from '../enums/conversation-type.enum';
import { IConversation, IConversationMember } from '../interfaces/conversation.interface';

export type ConversationDocument = IConversation & Document;
export type ConversationMemberDocument = IConversationMember & Document;

const conversationSchema = new Schema<ConversationDocument>(
  {
    type: {
      type: String,
      enum: Object.values(ConversationType),
      required: true,
      index: true,
    },
    createdBy: {
      type: String,
      required: true,
      index: true,
    },
    participants: {
      type: [String],
      required: true,
      index: true,
    },
    lastMessageId: {
      type: Schema.Types.ObjectId,
      ref: 'Message',
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

conversationSchema.index({ participants: 1, type: 1 });
conversationSchema.index({ updatedAt: -1 });

const conversationMemberSchema = new Schema<ConversationMemberDocument>(
  {
    conversationId: {
      type: Schema.Types.ObjectId,
      ref: 'Conversation',
      required: true,
      index: true,
    },
    userId: {
      type: String,
      required: true,
      index: true,
    },
    role: {
      type: String,
      enum: Object.values(MemberRole),
      default: MemberRole.Member,
    },
    joinedAt: {
      type: Date,
      default: Date.now,
    },
    lastReadMessageId: {
      type: Schema.Types.ObjectId,
      ref: 'Message',
      default: null,
    },
  },
  {
    timestamps: false,
    versionKey: false,
  },
);

conversationMemberSchema.index({ conversationId: 1, userId: 1 }, { unique: true });

export const ConversationModel: Model<ConversationDocument> = mongoose.model<ConversationDocument>(
  'Conversation',
  conversationSchema,
);

export const ConversationMemberModel: Model<ConversationMemberDocument> =
  mongoose.model<ConversationMemberDocument>('ConversationMember', conversationMemberSchema);
