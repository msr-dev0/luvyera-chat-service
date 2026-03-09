import { Redis } from 'ioredis';
import { REDIS_KEYS, REDIS_TTL } from '../config/redis.config';

export interface PresenceStore {
  setOnline: (userId: string) => Promise<void>;
  setOffline: (userId: string) => Promise<void>;
  isOnline: (userId: string) => Promise<boolean>;
  getOnlineUsers: (userIds: string[]) => Promise<string[]>;
  addSocket: (userId: string, socketId: string) => Promise<void>;
  removeSocket: (userId: string, socketId: string) => Promise<void>;
  getSocketIds: (userId: string) => Promise<string[]>;
}

export const createPresenceStore = (client: Redis): PresenceStore => {
  const setOnline = async (userId: string): Promise<void> => {
    await client.setex(REDIS_KEYS.presence(userId), REDIS_TTL.presence, '1');
  };

  const setOffline = async (userId: string): Promise<void> => {
    await client.del(REDIS_KEYS.presence(userId));
  };

  const isOnline = async (userId: string): Promise<boolean> => {
    const val = await client.get(REDIS_KEYS.presence(userId));
    return val === '1';
  };

  const getOnlineUsers = async (userIds: string[]): Promise<string[]> => {
    if (userIds.length === 0) return [];
    const pipeline = client.pipeline();
    for (const userId of userIds) {
      pipeline.get(REDIS_KEYS.presence(userId));
    }
    const results = await pipeline.exec();
    if (!results) return [];
    return userIds.filter((_, idx) => results[idx]?.[1] === '1');
  };

  const addSocket = async (userId: string, socketId: string): Promise<void> => {
    await client.sadd(REDIS_KEYS.userSockets(userId), socketId);
  };

  const removeSocket = async (userId: string, socketId: string): Promise<void> => {
    await client.srem(REDIS_KEYS.userSockets(userId), socketId);
    const remaining = await client.scard(REDIS_KEYS.userSockets(userId));
    if (remaining === 0) {
      await setOffline(userId);
    }
  };

  const getSocketIds = async (userId: string): Promise<string[]> => {
    return client.smembers(REDIS_KEYS.userSockets(userId));
  };

  return { setOnline, setOffline, isOnline, getOnlineUsers, addSocket, removeSocket, getSocketIds };
};
