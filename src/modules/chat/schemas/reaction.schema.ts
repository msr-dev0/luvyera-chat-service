import mongoose, { Schema, Document, Model } from 'mongoose';
import { IMessageReaction } from '../interfaces/message.interface';

export type MessageReactionDocument = IMessageReaction & Document;

const messageReactionSchema = new Schema<MessageReactionDocument>(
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
    emoji: {
      type: String,
      required: true,
      maxlength: 8,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: false,
    versionKey: false,
  },
);

messageReactionSchema.index({ messageId: 1, userId: 1, emoji: 1 }, { unique: true });
messageReactionSchema.index({ messageId: 1 });

export const MessageReactionModel: Model<MessageReactionDocument> =
  mongoose.model<MessageReactionDocument>('MessageReaction', messageReactionSchema);
