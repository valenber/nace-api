import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { logSystem } from './logger/logger.config';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';

// Validate JWT secret in production
if (
  process.env.NODE_ENV === 'production' &&
  (!process.env.JWT_SECRET ||
    process.env.JWT_SECRET === 'DO_NOT_USE_THIS_VALUE_IN_PRODUCTION')
) {
  logSystem.error({
    event: 'security_config_error',
    context: { issue: 'weak_jwt_secret', env: process.env.NODE_ENV },
  });
  process.exit(1);
}

async function bootstrap() {
  const port = process.env.PORT ?? 3000;

  logSystem.info({
    event: 'app_starting',
    context: {
      port,
      env: process.env.NODE_ENV || 'development',
      nodeVersion: process.version,
    },
  });

  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: false, // Disable NestJS default logger
  });

  // Security: Input validation with class-validator
  // Validates all incoming requests against DTOs
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // Strip properties that don't have decorators
      forbidNonWhitelisted: true, // Throw error if non-whitelisted properties are present
      transform: true, // Auto-transform payloads to DTO instances
    }),
  );

  // Security: Trust proxy headers when behind load balancer/CDN (Cloudflare)
  // This ensures req.ip returns the real client IP, not the proxy IP
  // Critical for rate limiting and security logging to work correctly
  if (process.env.NODE_ENV === 'production') {
    app.set('trust proxy', 1);
    logSystem.info({
      event: 'trust_proxy_enabled',
      context: { message: 'Trusting first proxy for X-Forwarded-For headers' },
    });
  }

  // Security: CORS configuration
  // In development: Allow all origins for localhost testing
  // In production: Require ALLOWED_ORIGINS environment variable
  app.enableCors({
    origin: (origin, callback) => {
      // In development, allow all origins for localhost testing
      if (process.env.NODE_ENV !== 'production') {
        callback(null, true);
        return;
      }

      // In production, require ALLOWED_ORIGINS to be set
      const allowedOrigins = process.env.ALLOWED_ORIGINS?.split(',') || [];

      if (allowedOrigins.length === 0) {
        logSystem.error({
          event: 'cors_config_error',
          context: {
            message: 'ALLOWED_ORIGINS not set in production',
            env: process.env.NODE_ENV,
          },
        });
        callback(new Error('CORS not configured'));
        return;
      }

      // Allow requests with no origin (like mobile apps, curl, postman)
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        logSystem.warn({
          event: 'cors_blocked',
          context: { origin, allowedOrigins },
        });
        callback(new Error('Not allowed by CORS'));
      }
    },
    credentials: true, // Allow cookies
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  // Global exception filter for logging
  app.useGlobalFilters(new HttpExceptionFilter());

  // Security: Limit request payload size (prevent DoS via large payloads)
  app.useBodyParser('json', { limit: '10kb' });
  app.useBodyParser('urlencoded', { limit: '10kb', extended: true });

  // Security: Set security headers
  app.use(helmet());

  // Parse cookies
  app.use(cookieParser());

  await app.listen(port);

  logSystem.info({
    event: 'app_ready',
    context: { port },
  });
}
bootstrap().catch((error: unknown) => {
  logSystem.error({
    event: 'app_start_failed',
    context: {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    },
  });
  process.exit(1);
});
