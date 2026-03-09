import mongoose from 'mongoose';
import { config } from '../config/config';
import { logger } from '../utils/logger';

const MONGO_OPTIONS: mongoose.ConnectOptions = {
  maxPoolSize: 20,
  minPoolSize: 5,
  serverSelectionTimeoutMS: 5_000,
  socketTimeoutMS: 45_000,
  connectTimeoutMS: 10_000,
  heartbeatFrequencyMS: 10_000,
};

const MAX_RETRIES = 5;
const RETRY_DELAY_MS = 3_000;

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

export const connectMongo = async (): Promise<void> => {
  const safeUri = config.MONGO_URI.replace(/\/\/([^:]+):([^@]+)@/, '//$1:***@');

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      await mongoose.connect(config.MONGO_URI, MONGO_OPTIONS);
      logger.info('MongoDB connected', { uri: safeUri, attempt });

      mongoose.connection.on('disconnected', () => {
        logger.warn('MongoDB disconnected');
      });

      mongoose.connection.on('reconnected', () => {
        logger.info('MongoDB reconnected');
      });

      mongoose.connection.on('error', (err: Error) => {
        logger.error('MongoDB connection error', { error: err.message });
      });

      return;
    } catch (err) {
      const isLast = attempt === MAX_RETRIES;
      logger.warn(`MongoDB connection attempt ${attempt}/${MAX_RETRIES} failed`, {
        error: (err as Error).message,
        uri: safeUri,
      });

      if (isLast) {
        throw new Error(`MongoDB failed to connect after ${MAX_RETRIES} attempts: ${(err as Error).message}`);
      }

      await sleep(RETRY_DELAY_MS * attempt);
    }
  }
};

export const disconnectMongo = async (): Promise<void> => {
  if (mongoose.connection.readyState === 0) return;
  await mongoose.disconnect();
  logger.info('MongoDB disconnected gracefully');
};

export const getMongoHealth = (): {
  status: 'connected' | 'disconnected' | 'connecting' | 'disconnecting';
  readyState: number;
} => {
  const stateMap: Record<number, 'disconnected' | 'connected' | 'connecting' | 'disconnecting'> = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  const readyState = mongoose.connection.readyState;
  return {
    status: stateMap[readyState] ?? 'disconnected',
    readyState,
  };
};
