import mongoose, { Schema, Document, Model } from 'mongoose';
import { MessageType, AttachmentType } from '../enums/message-type.enum';
import { MessageStatus } from '../enums/message-status.enum';
import { IMessage, IMessageAttachment, IMessageStatus } from '../interfaces/message.interface';

export type MessageDocument = IMessage & Document;
export type MessageStatusDocument = IMessageStatus & Document;

const attachmentSchema = new Schema<IMessageAttachment>(
  {
    url: { type: String, required: true },
    type: { type: String, enum: Object.values(AttachmentType), required: true },
    size: { type: Number, required: true },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  { _id: false },
);

const messageSchema = new Schema<MessageDocument>(
  {
    conversationId: {
      type: Schema.Types.ObjectId,
      ref: 'Conversation',
      required: true,
      index: true,
    },
    senderId: {
      type: String,
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: Object.values(MessageType),
      required: true,
    },
    content: {
      type: String,
      default: '',
      maxlength: 10_000,
    },
    attachments: {
      type: [attachmentSchema],
      default: [],
    },
    edited: {
      type: Boolean,
      default: false,
    },
    deleted: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

messageSchema.index({ conversationId: 1, createdAt: -1 });
messageSchema.index({ conversationId: 1, senderId: 1 });
messageSchema.index({ senderId: 1, createdAt: -1 });

const messageStatusSchema = new Schema<MessageStatusDocument>(
  {
    messageId: {
      type: Schema.Types.ObjectId,
      ref: 'Message',
      required: true,
      index: true,
    },
    userId: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: Object.values(MessageStatus),
      required: true,
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: false,
    versionKey: false,
  },
);

messageStatusSchema.index({ messageId: 1, userId: 1 }, { unique: true });

export const MessageModel: Model<MessageDocument> = mongoose.model<MessageDocument>(
  'Message',
  messageSchema,
);

export const MessageStatusModel: Model<MessageStatusDocument> =
  mongoose.model<MessageStatusDocument>('MessageStatus', messageStatusSchema);
