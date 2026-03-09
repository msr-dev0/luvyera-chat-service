import { z } from 'zod';
import { ConversationType } from '../enums/conversation-type.enum';

export const createConversationSchema = z.object({
  type: z.nativeEnum(ConversationType),
  participantIds: z
    .array(z.string().min(1))
    .min(1, 'At least one participant is required')
    .max(100, 'Group cannot exceed 100 members'),
});

export type CreateConversationDto = z.infer<typeof createConversationSchema>;
