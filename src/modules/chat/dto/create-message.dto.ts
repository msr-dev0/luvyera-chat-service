import { z } from 'zod';
import { MessageType, AttachmentType } from '../enums/message-type.enum';

export const attachmentSchema = z.object({
  url: z.string().url(),
  type: z.nativeEnum(AttachmentType),
  size: z.number().positive().max(100 * 1024 * 1024),
  metadata: z.record(z.unknown()).optional(),
});

export const createMessageSchema = z.object({
  conversationId: z.string().min(1),
  type: z.nativeEnum(MessageType),
  content: z.string().max(10_000).default(''),
  attachments: z.array(attachmentSchema).max(10).default([]),
});

export const editMessageSchema = z.object({
  content: z.string().min(1).max(10_000),
});

export const addReactionSchema = z.object({
  emoji: z.string().emoji('Must be a valid emoji').max(8),
});

export type CreateMessageDto = z.infer<typeof createMessageSchema>;
export type EditMessageDto = z.infer<typeof editMessageSchema>;
export type AddReactionDto = z.infer<typeof addReactionSchema>;
export type AttachmentDto = z.infer<typeof attachmentSchema>;
