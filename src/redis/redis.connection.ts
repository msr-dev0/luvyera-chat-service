import { redisClient, redisPublisher, redisSubscriber } from './redis.client';
import { logger } from '../utils/logger';

const MAX_RETRIES = 5;
const RETRY_DELAY_MS = 2_000;

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

export const connectRedis = async (): Promise<void> => {
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      await redisClient.ping();
      logger.info('Redis main client ready', { attempt });
      return;
    } catch (err) {
      const isLast = attempt === MAX_RETRIES;
      logger.warn(`Redis connection attempt ${attempt}/${MAX_RETRIES} failed`, {
        error: (err as Error).message,
      });

      if (isLast) {
        throw new Error(`Redis failed to connect after ${MAX_RETRIES} attempts: ${(err as Error).message}`);
      }

      await sleep(RETRY_DELAY_MS * attempt);
    }
  }
};

export const disconnectRedis = async (): Promise<void> => {
  await Promise.allSettled([
    redisClient.quit(),
    redisPublisher.quit(),
    redisSubscriber.quit(),
  ]);
  logger.info('Redis clients disconnected gracefully');
};

export const getRedisHealth = async (): Promise<{
  status: 'ok' | 'error';
  latencyMs: number | null;
}> => {
  const start = Date.now();
  try {
    await redisClient.ping();
    return { status: 'ok', latencyMs: Date.now() - start };
  } catch {
    return { status: 'error', latencyMs: null };
  }
};
