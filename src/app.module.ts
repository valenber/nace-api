import { Module } from '@nestjs/common';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { ThrottlerStorageRedisService } from '@nest-lab/throttler-storage-redis';
import Redis from 'ioredis';
import { APP_GUARD } from '@nestjs/core';
import { AuthModule } from './auth/auth.module';
import { UserModule } from './user/user.module';
import { DatabaseModule } from './database/database.module';
import { EmailModule } from './email/email.module';
import { ApiKeysModule } from './api-keys/api-keys.module';
import { ClassifyModule } from './classify/classify.module';
import { config } from './config';

const throttlerStorage = config.redis.enabled
  ? new ThrottlerStorageRedisService(new Redis(config.redis.url!))
  : undefined;

@Module({
  imports: [
    DatabaseModule,
    ThrottlerModule.forRoot({
      throttlers: [
        {
          name: 'default',
          ttl: config.throttle.ttl,
          limit: config.throttle.limit,
        },
      ],
      storage: throttlerStorage,
    }),
    EmailModule,
    AuthModule,
    UserModule,
    ApiKeysModule,
    ClassifyModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
