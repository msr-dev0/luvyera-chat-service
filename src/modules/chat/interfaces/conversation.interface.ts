import { Types } from 'mongoose';
import { ConversationType, MemberRole } from '../enums/conversation-type.enum';

export interface IConversationMember {
  conversationId: Types.ObjectId;
  userId: string;
  role: MemberRole;
  joinedAt: Date;
  lastReadMessageId?: Types.ObjectId;
}

export interface IConversation {
  _id: Types.ObjectId;
  type: ConversationType;
  createdBy: string;
  participants: string[];
  lastMessageId?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

export interface IConversationPopulated extends IConversation {
  unreadCount?: number;
  lastMessage?: ILastMessagePreview;
}

export interface ILastMessagePreview {
  _id: Types.ObjectId;
  content: string;
  senderId: string;
  createdAt: Date;
}
