import pino from 'pino';
import { createStream } from 'rotating-file-stream';
import { join } from 'path';
import { mkdirSync } from 'fs';
import type {
  SystemEvent,
  RequestEvent,
  AuthEvent,
  SecurityEvent,
} from './log-events.types';

// Ensure logs directory exists
const logsDir = join(process.cwd(), 'logs');
try {
  mkdirSync(logsDir, { recursive: true });
} catch {
  // Directory already exists
}

// Create rotating file streams with ISO date format
const createRotatingStream = (prefix: string) => {
  return createStream(
    (time: Date | number | null, index?: number) => {
      if (!time) return `${prefix}.log`;

      const date = new Date(time);
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      const dateStr = `${year}-${month}-${day}`;

      if (!index) return `${prefix}-${dateStr}.log`;
      return `${prefix}-${dateStr}.${index}.log`;
    },
    {
      interval: '1d', // Rotate daily at midnight
      path: logsDir,
      maxFiles: 30, // Keep exactly 30 days
      compress: 'gzip', // Compress rotated files
    },
  );
};

// App logs (all levels)
const appStream = createRotatingStream('app');

// Error logs (error level only)
const errorStream = createRotatingStream('error');

// Security logs (auth events)
const securityStream = createRotatingStream('security');

// Create logger with multiple streams
const logger = pino(
  {
    level: process.env.LOG_LEVEL || 'info',
    formatters: {
      level: (label) => {
        return { level: label };
      },
    },
    timestamp: pino.stdTimeFunctions.isoTime,
  },
  pino.multistream([
    // All logs to app file
    { stream: appStream },
    // Errors to error file
    { level: 'error', stream: errorStream },
    // stdout for container/Railway logs (production only)
    ...(process.env.NODE_ENV === 'production'
      ? [{ stream: process.stdout }]
      : []),
    // Console in development (pretty printed)
    ...(process.env.NODE_ENV !== 'production'
      ? [
          {
            stream: pino.transport({
              target: 'pino-pretty',
              options: {
                colorize: true,
                translateTime: 'SYS:standard',
                ignore: 'pid,hostname',
              },
            }) as unknown as NodeJS.WritableStream,
          },
        ]
      : []),
  ]),
);

// Security logger - writes to security log file AND all logs
const securityMultistream = pino.multistream([
  { stream: securityStream },
  { stream: appStream },
  // stdout for container/Railway logs (production only)
  ...(process.env.NODE_ENV === 'production'
    ? [{ stream: process.stdout }]
    : []),
  ...(process.env.NODE_ENV !== 'production'
    ? [
        {
          stream: pino.transport({
            target: 'pino-pretty',
            options: {
              colorize: true,
              translateTime: 'SYS:standard',
              ignore: 'pid,hostname',
            },
          }) as unknown as NodeJS.WritableStream,
        },
      ]
    : []),
]);

const securityLogger = pino(
  {
    level: process.env.LOG_LEVEL || 'info',
    formatters: {
      level: (label) => {
        return { level: label };
      },
    },
    timestamp: pino.stdTimeFunctions.isoTime,
  },
  securityMultistream,
).child({ context: 'security' });

export const logSystem = {
  info: (data: SystemEvent) => logger.info(data),
  warn: (data: SystemEvent) => logger.warn(data),
  error: (data: SystemEvent) => logger.error(data),
};

export const logRequest = {
  info: (data: RequestEvent) => logger.info(data),
  warn: (data: RequestEvent) => logger.warn(data),
  error: (data: RequestEvent) => logger.error(data),
};

export const logAuth = {
  info: (data: AuthEvent) => securityLogger.info(data),
  warn: (data: AuthEvent) => securityLogger.warn(data),
  error: (data: AuthEvent) => securityLogger.error(data),
};

export const logSecurity = {
  info: (data: SecurityEvent) => securityLogger.info(data),
  warn: (data: SecurityEvent) => securityLogger.warn(data),
  error: (data: SecurityEvent) => securityLogger.error(data),
};
