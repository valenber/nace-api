import { Injectable, Inject } from '@nestjs/common';
import {
  HealthIndicatorService,
  type HealthIndicatorResult,
} from '@nestjs/terminus';
import type Redis from 'ioredis';
import { REDIS_CLIENT } from '../../redis/redis.module';

@Injectable()
export class RedisHealthIndicator {
  constructor(
    private readonly healthIndicatorService: HealthIndicatorService,
    @Inject(REDIS_CLIENT) private readonly redis: Redis | null,
  ) {}

  async isHealthy(key: string): Promise<HealthIndicatorResult> {
    const indicator = this.healthIndicatorService.check(key);

    if (!this.redis) {
      return indicator.up({ enabled: false });
    }

    try {
      const start = Date.now();
      const response = await this.redis.ping();
      const responseTime = Date.now() - start;

      if (response === 'PONG') {
        return indicator.up({ responseTime: `${responseTime}ms` });
      }

      return indicator.down();
    } catch {
      return indicator.down();
    }
  }
}
