import { Redis } from 'ioredis';
import { REDIS_KEYS } from '../config/redis.config';

export interface UnreadStore {
  increment: (userId: string, conversationId: string) => Promise<number>;
  reset: (userId: string, conversationId: string) => Promise<void>;
  getCount: (userId: string, conversationId: string) => Promise<number>;
  getAllCounts: (userId: string, conversationIds: string[]) => Promise<Record<string, number>>;
}

export const createUnreadStore = (client: Redis): UnreadStore => {
  const increment = async (userId: string, conversationId: string): Promise<number> => {
    return client.incr(REDIS_KEYS.unread(userId, conversationId));
  };

  const reset = async (userId: string, conversationId: string): Promise<void> => {
    await client.del(REDIS_KEYS.unread(userId, conversationId));
  };

  const getCount = async (userId: string, conversationId: string): Promise<number> => {
    const val = await client.get(REDIS_KEYS.unread(userId, conversationId));
    return val ? parseInt(val, 10) : 0;
  };

  const getAllCounts = async (
    userId: string,
    conversationIds: string[],
  ): Promise<Record<string, number>> => {
    if (conversationIds.length === 0) return {};

    const pipeline = client.pipeline();
    for (const convId of conversationIds) {
      pipeline.get(REDIS_KEYS.unread(userId, convId));
    }

    const results = await pipeline.exec();
    const counts: Record<string, number> = {};

    conversationIds.forEach((convId, idx) => {
      const val = results?.[idx]?.[1];
      counts[convId] = val ? parseInt(String(val), 10) : 0;
    });

    return counts;
  };

  return { increment, reset, getCount, getAllCounts };
};
