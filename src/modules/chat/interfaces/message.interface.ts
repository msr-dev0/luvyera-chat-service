import { Types } from 'mongoose';
import { MessageType, AttachmentType } from '../enums/message-type.enum';
import { MessageStatus } from '../enums/message-status.enum';

export interface IMessageAttachment {
  url: string;
  type: AttachmentType;
  size: number;
  metadata?: Record<string, unknown>;
}

export interface IMessage {
  _id: Types.ObjectId;
  conversationId: Types.ObjectId;
  senderId: string;
  type: MessageType;
  content: string;
  attachments: IMessageAttachment[];
  edited: boolean;
  deleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface IMessageReaction {
  messageId: Types.ObjectId;
  userId: string;
  emoji: string;
  createdAt: Date;
}

export interface IMessageStatus {
  messageId: Types.ObjectId;
  userId: string;
  status: MessageStatus;
  timestamp: Date;
}
