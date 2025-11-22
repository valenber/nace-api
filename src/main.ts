import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { json, urlencoded } from 'express';

// Validate JWT secret in production
if (
  process.env.NODE_ENV === 'production' &&
  (!process.env.JWT_SECRET ||
    process.env.JWT_SECRET === 'DO_NOT_USE_THIS_VALUE_IN_PRODUCTION')
) {
  console.error(
    '🚨 SECURITY ERROR: JWT_SECRET must be set to a secure value in production!',
  );
  console.error('Generate a secure secret with: openssl rand -base64 32');
  process.exit(1);
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Security: Limit request payload size (prevent DoS via large payloads)
  app.use(json({ limit: '10kb' }));
  app.use(urlencoded({ limit: '10kb', extended: true }));

  // Security: Set security headers
  app.use(helmet());

  // Parse cookies
  app.use(cookieParser());

  await app.listen(process.env.PORT ?? 3000);
}
bootstrap().catch((error) => {
  console.error('Failed to start application:', error);
  process.exit(1);
});
