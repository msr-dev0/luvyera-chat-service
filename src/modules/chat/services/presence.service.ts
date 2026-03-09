import { Server as SocketServer } from 'socket.io';
import { Redis } from 'ioredis';
import { PresenceStore } from '../../../redis/presence.store';
import { REDIS_KEYS, REDIS_TTL } from '../../../config/redis.config';
import { SocketEvent } from '../websocket/socket.events';
import { logger } from '../../../utils/logger';

export interface PresenceService {
  handleUserOnline: (userId: string, socketId: string, io: SocketServer) => Promise<void>;
  handleUserOffline: (userId: string, socketId: string, io: SocketServer) => Promise<void>;
  setTyping: (
    userId: string,
    conversationId: string,
    isTyping: boolean,
    io: SocketServer,
  ) => Promise<void>;
  getOnlineStatuses: (userIds: string[]) => Promise<Record<string, boolean>>;
  refreshPresence: (userId: string) => Promise<void>;
}

export const createPresenceService = (
  presenceStore: PresenceStore,
  redisClient: Redis,
): PresenceService => {
  const handleUserOnline = async (
    userId: string,
    socketId: string,
    io: SocketServer,
  ): Promise<void> => {
    await presenceStore.setOnline(userId);
    await presenceStore.addSocket(userId, socketId);

    io.emit(SocketEvent.UserOnline, { userId, timestamp: new Date() });
    logger.debug('User came online', { userId, socketId });
  };

  const handleUserOffline = async (
    userId: string,
    socketId: string,
    io: SocketServer,
  ): Promise<void> => {
    await presenceStore.removeSocket(userId, socketId);

    const remainingSockets = await presenceStore.getSocketIds(userId);
    if (remainingSockets.length === 0) {
      io.emit(SocketEvent.UserOffline, { userId, timestamp: new Date() });
      logger.debug('User went offline', { userId });
    }
  };

  const setTyping = async (
    userId: string,
    conversationId: string,
    isTyping: boolean,
    io: SocketServer,
  ): Promise<void> => {
    const key = REDIS_KEYS.typing(conversationId, userId);

    if (isTyping) {
      await redisClient.setex(key, REDIS_TTL.typing, '1');
    } else {
      await redisClient.del(key);
    }

    io.to(conversationId).emit(SocketEvent.UserTyping, {
      userId,
      conversationId,
      isTyping,
    });
  };

  const getOnlineStatuses = async (
    userIds: string[],
  ): Promise<Record<string, boolean>> => {
    const onlineUsers = await presenceStore.getOnlineUsers(userIds);
    const onlineSet = new Set(onlineUsers);
    return Object.fromEntries(userIds.map((id) => [id, onlineSet.has(id)]));
  };

  const refreshPresence = async (userId: string): Promise<void> => {
    await presenceStore.setOnline(userId);
  };

  return { handleUserOnline, handleUserOffline, setTyping, getOnlineStatuses, refreshPresence };
};
