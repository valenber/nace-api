import { Module } from '@nestjs/common';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { ThrottlerStorageRedisService } from '@nest-lab/throttler-storage-redis';
import { ServeStaticModule } from '@nestjs/serve-static';
import type Redis from 'ioredis';
import { join } from 'path';
import { APP_GUARD } from '@nestjs/core';
import { AuthModule } from './auth/auth.module';
import { UserModule } from './user/user.module';
import { DatabaseModule } from './database/database.module';
import { EmailModule } from './email/email.module';
import { ApiKeysModule } from './api-keys/api-keys.module';
import { ClassifyModule } from './classify/classify.module';
import { RedisModule, REDIS_CLIENT } from './redis/redis.module';
import { SubscriptionModule } from './subscription/subscription.module';
import { InternalModule } from './internal/internal.module';
import { HealthModule } from './health/health.module';
import { config } from './config';

@Module({
  imports: [
    ServeStaticModule.forRoot({
      rootPath: join(__dirname, '..', 'public'),
      serveStaticOptions: {
        extensions: ['html', 'js'],
      },
    }),
    DatabaseModule,
    RedisModule,
    ThrottlerModule.forRootAsync({
      inject: [REDIS_CLIENT],
      useFactory: (redis: Redis | null) => ({
        throttlers: [
          {
            name: 'default',
            ttl: config.throttle.ttl,
            limit: config.throttle.limit,
          },
        ],
        storage: redis ? new ThrottlerStorageRedisService(redis) : undefined,
      }),
    }),
    EmailModule,
    AuthModule,
    UserModule,
    ApiKeysModule,
    ClassifyModule,
    SubscriptionModule,
    InternalModule,
    HealthModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
