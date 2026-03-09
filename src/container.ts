import { redisClient } from './redis/redis.client';
import { createPresenceStore } from './redis/presence.store';
import { createUnreadStore } from './redis/unread.store';
import { createConversationRepository } from './modules/chat/repositories/conversation.repository';
import { createMessageRepository } from './modules/chat/repositories/message.repository';
import { createConversationService } from './modules/chat/services/conversation.service';
import { createMessageService } from './modules/chat/services/message.service';
import { createPresenceService } from './modules/chat/services/presence.service';
import { createReactionService } from './modules/chat/services/reaction.service';
import type { ConversationService } from './modules/chat/services/conversation.service';
import type { MessageService } from './modules/chat/services/message.service';
import type { PresenceService } from './modules/chat/services/presence.service';
import type { ReactionService } from './modules/chat/services/reaction.service';

export interface AppContainer {
  conversationService: ConversationService;
  messageService: MessageService;
  presenceService: PresenceService;
  reactionService: ReactionService;
}

/**
 * Composition root — wires every repository, store, and service together.
 * Called once after external connections (Mongo, Redis) are established.
 */
export const buildContainer = (): AppContainer => {
  // ── Repositories ──────────────────────────────────────────────────────────
  const conversationRepo = createConversationRepository();
  const messageRepo = createMessageRepository();

  // ── Redis stores ──────────────────────────────────────────────────────────
  const presenceStore = createPresenceStore(redisClient);
  const unreadStore = createUnreadStore(redisClient);

  // ── Services ──────────────────────────────────────────────────────────────
  const conversationService = createConversationService(conversationRepo, unreadStore, redisClient);
  const messageService = createMessageService(messageRepo, conversationRepo, unreadStore, redisClient);
  const presenceService = createPresenceService(presenceStore, redisClient);
  const reactionService = createReactionService(messageRepo, conversationRepo);

  return { conversationService, messageService, presenceService, reactionService };
};
