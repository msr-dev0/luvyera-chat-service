import { Request, Response, NextFunction } from 'express';
import { Server as SocketServer } from 'socket.io';
import { ConversationService } from '../services/conversation.service';
import { createConversationSchema } from '../dto/create-conversation.dto';
import { sendSuccess, sendPaginated } from '../../../utils/response';
import { normalizeLimitParam } from '../../../utils/pagination';

export interface ConversationController {
  createConversation: (req: Request, res: Response, next: NextFunction) => Promise<void>;
  getConversations: (req: Request, res: Response, next: NextFunction) => Promise<void>;
  getConversationById: (req: Request, res: Response, next: NextFunction) => Promise<void>;
  getUnreadCount: (req: Request, res: Response, next: NextFunction) => Promise<void>;
}

export const createConversationController = (
  conversationService: ConversationService,
  _io: SocketServer,
): ConversationController => {
  const createConversation = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const userId = req.user.userId;
      const dto = createConversationSchema.parse(req.body);
      const conversation = await conversationService.createConversation(userId, dto);
      sendSuccess(res, conversation, 201);
    } catch (err) {
      next(err);
    }
  };

  const getConversations = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const userId = req.user.userId;
      const limit = normalizeLimitParam(req.query['limit'], 30);
      const cursor = typeof req.query['cursor'] === 'string' ? req.query['cursor'] : undefined;

      const conversations = await conversationService.getConversations(userId, limit, cursor);

      const lastItem = conversations[conversations.length - 1];
      const hasMore = conversations.length > limit;
      const nextCursor = hasMore && lastItem
        ? (lastItem as { updatedAt?: Date }).updatedAt?.toISOString() ?? null
        : null;

      sendPaginated(res, conversations.slice(0, limit), {
        limit,
        nextCursor,
        hasNextPage: hasMore,
      });
    } catch (err) {
      next(err);
    }
  };

  const getConversationById = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const userId = req.user.userId;
      const conversation = await conversationService.getConversationById(
        req.params['id']!,
        userId,
      );
      sendSuccess(res, conversation);
    } catch (err) {
      next(err);
    }
  };

  const getUnreadCount = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const userId = req.user.userId;
      const conversationId = req.params['id']!;
      const count = await conversationService.getUnreadCount(userId, conversationId);
      sendSuccess(res, { conversationId, unreadCount: count });
    } catch (err) {
      next(err);
    }
  };

  return { createConversation, getConversations, getConversationById, getUnreadCount };
};
