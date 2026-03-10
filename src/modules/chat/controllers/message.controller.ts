import { Request, Response, NextFunction } from 'express';
import { Server as SocketServer } from 'socket.io';
import { MessageService } from '../services/message.service';
import { ReactionService } from '../services/reaction.service';
import { createMessageSchema, editMessageSchema, addReactionSchema } from '../dto/create-message.dto';
import { sendSuccess, sendPaginated } from '../../../utils/response';
import { normalizeLimitParam } from '../../../utils/pagination';
import { notFound } from '../../../errors/app-error';


export interface MessageController {
  sendMessage: (req: Request, res: Response, next: NextFunction) => Promise<void>;
  getMessages: (req: Request, res: Response, next: NextFunction) => Promise<void>;
  editMessage: (req: Request, res: Response, next: NextFunction) => Promise<void>;
  deleteMessage: (req: Request, res: Response, next: NextFunction) => Promise<void>;
  addReaction: (req: Request, res: Response, next: NextFunction) => Promise<void>;
}

export const createMessageController = (
  messageService: MessageService,
  reactionService: ReactionService,
  io: SocketServer,
): MessageController => {
  const sendMessage = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const senderId = req.user.userId;
      const dto = createMessageSchema.parse(req.body);
      const message = await messageService.sendMessage(senderId, dto, io);
      sendSuccess(res, message, 201);
    } catch (err) {
      next(err);
    }
  };

  const getMessages = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.user.userId;
      const conversationId = req.params['id']!;
      const limit = normalizeLimitParam(req.query['limit'], 50);
      const cursor = typeof req.query['cursor'] === 'string' ? req.query['cursor'] : undefined;

      const result = await messageService.getMessages(conversationId, userId, limit, cursor);

      sendPaginated(res, result.messages, {
        limit,
        nextCursor: result.nextCursor,
        hasNextPage: result.nextCursor !== null,
      });
    } catch (err) {
      next(err);
    }
  };

  const editMessage = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.user.userId;
      const messageId = req.params['id']!;
      const dto = editMessageSchema.parse(req.body);
      const updated = await messageService.editMessage(messageId, userId, dto, io);
      sendSuccess(res, updated);
    } catch (err) {
      next(err);
    }
  };

  const deleteMessage = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.user.userId;
      const messageId = req.params['id']!;
      await messageService.deleteMessage(messageId, userId, io);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  };

  const addReaction = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.user.userId;
      const messageId = typeof req.query['id'] === 'string' ? req.query['id'] : undefined;
      if (!messageId) {
        throw notFound('Message');
      }
      const dto = addReactionSchema.parse(req.body);
      const reaction = await reactionService.addReaction(messageId, userId, dto.emoji, io);
      sendSuccess(res, reaction, 201);
    } catch (err) {
      next(err);
    }
  };

  return { sendMessage, getMessages, editMessage, deleteMessage, addReaction };
};
