import Redis from 'ioredis';
import { redisConfig } from '../config/redis.config';
import { logger } from '../utils/logger';

const createRedisClient = (name: string): Redis => {
  const client = new Redis(redisConfig);

  client.on('connect', () => logger.info(`Redis ${name} client connected`));
  client.on('ready', () => logger.info(`Redis ${name} client ready`));
  client.on('error', (err) => logger.error(`Redis ${name} client error`, { error: err.message }));
  client.on('close', () => logger.warn(`Redis ${name} client connection closed`));
  client.on('reconnecting', () => logger.info(`Redis ${name} client reconnecting`));

  return client;
};

export const redisClient = createRedisClient('main');
export const redisSubscriber = createRedisClient('subscriber');
export const redisPublisher = createRedisClient('publisher');

export const disconnectRedis = async (): Promise<void> => {
  await Promise.all([
    redisClient.quit(),
    redisSubscriber.quit(),
    redisPublisher.quit(),
  ]);
};
