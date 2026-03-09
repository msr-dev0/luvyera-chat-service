import { config } from './config';

export const redisConfig = Object.freeze({
  host: config.REDIS_HOST,
  port: config.REDIS_PORT,
  password: config.REDIS_PASSWORD || undefined,
  maxRetriesPerRequest: null,
  enableReadyCheck: true,
  retryStrategy: (times: number): number | null => {
    if (times > 10) return null;
    return Math.min(times * 200, 3000);
  },
  reconnectOnError: (err: Error): boolean => {
    return err.message.includes('READONLY');
  },
  lazyConnect: false,
  keepAlive: 30000,
});

export const REDIS_KEYS = Object.freeze({
  presence: (userId: string) => `presence:${userId}`,
  typing: (conversationId: string, userId: string) => `typing:${conversationId}:${userId}`,
  unread: (userId: string, conversationId: string) => `unread:${userId}:${conversationId}`,
  userSockets: (userId: string) => `userSockets:${userId}`,
  lastMessage: (conversationId: string) => `conversation:lastMessage:${conversationId}`,
});

export const REDIS_TTL = Object.freeze({
  typing: 10,
  presence: 300,
  lastMessage: 3600,
});
