import winston from 'winston';
import { config } from '../config/config';

const { combine, timestamp, errors, json, colorize, printf } = winston.format;

const developmentFormat = combine(
  colorize(),
  timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  errors({ stack: true }),
  printf(({ level, message, timestamp: ts, stack, ...meta }) => {
    const metaStr = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
    return `${ts} [${level}]: ${stack ?? message}${metaStr}`;
  }),
);

const productionFormat = combine(
  timestamp(),
  errors({ stack: true }),
  json(),
);

export const logger = winston.createLogger({
  level: config.LOG_LEVEL,
  format: config.NODE_ENV === 'production' ? productionFormat : developmentFormat,
  defaultMeta: { service: 'chat-service' },
  transports: [
    new winston.transports.Console(),
  ],
  exitOnError: false,
});

export const httpLogger = winston.createLogger({
  level: 'http',
  format: combine(timestamp(), json()),
  defaultMeta: { service: 'chat-service', type: 'http' },
  transports: [new winston.transports.Console()],
});
