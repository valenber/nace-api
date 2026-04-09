import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { logSystem } from './logger/logger.config';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { config } from './config';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { ClassifyModule } from './classify/classify.module';
import { RedocModule } from '@andrewronscki/nestjs-redoc';

async function bootstrap() {
  const { port, nodeEnv } = config.server;

  logSystem.info({
    event: 'app_starting',
    context: {
      port,
      env: nodeEnv,
      nodeVersion: process.version,
    },
  });

  let app: NestExpressApplication;
  try {
    app = await NestFactory.create<NestExpressApplication>(AppModule, {
      logger: ['error', 'warn'],
    });
  } catch (error) {
    logSystem.error({
      event: 'app_start_failed',
      context: {
        phase: 'module_initialization',
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
      },
    });
    throw error;
  }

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
  if (config.server.isProduction) {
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
      if (!config.server.isProduction) {
        callback(null, true);
        return;
      }

      // In production, require ALLOWED_ORIGINS to be set
      const { allowedOrigins } = config.server;

      if (allowedOrigins.length === 0) {
        logSystem.error({
          event: 'cors_config_error',
          context: {
            message: 'ALLOWED_ORIGINS not set in production',
            env: nodeEnv,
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
  // Configure CSP to allow Turnstile CAPTCHA from Cloudflare
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: [
            "'self'",
            "'unsafe-inline'",
            'https://challenges.cloudflare.com',
          ],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'https://challenges.cloudflare.com'],
          frameSrc: ['https://challenges.cloudflare.com'],
          connectSrc: ["'self'", 'https://challenges.cloudflare.com'],
          formAction: ["'self'"],
        },
      },
    }),
  );

  // Parse cookies
  app.use(cookieParser());

  // API documentation with Swagger and Redoc
  const swaggerConfig = new DocumentBuilder()
    .setTitle('NACE codes API')
    .setDescription('API documentation for NACE codes service')
    .setVersion('1.0')
    .build();
  const documentFactory = () =>
    SwaggerModule.createDocument(app, swaggerConfig, {
      include: [ClassifyModule],
    });
  await RedocModule.setup('/api/docs', app, documentFactory(), {
    title: 'NACE codes API Docs',
  });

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
