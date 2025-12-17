import { Module, Global } from '@nestjs/common';
import Redis from 'ioredis';
import { config } from '../config';

export const REDIS_CLIENT = 'REDIS_CLIENT';

const redisProvider = {
  provide: REDIS_CLIENT,
  useFactory: (): Redis | null => {
    if (!config.redis.enabled) {
      return null;
    }
    return new Redis(config.redis.url!);
  },
};

@Global()
@Module({
  providers: [redisProvider],
  exports: [REDIS_CLIENT],
})
export class RedisModule {}
