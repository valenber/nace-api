import { Injectable, Inject } from '@nestjs/common';
import { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { eq } from 'drizzle-orm';
import Redis from 'ioredis';
import * as schema from '../database/schema';
import {
  subscriptions,
  Subscription,
  SubscriptionTier,
} from '../database/schema';
import { REDIS_CLIENT } from '../redis/redis.module';
import { config } from '../config';
import { calculateBillingPeriodEnd } from './billing-period.util';
import { logSystem } from '../logger/logger.config';

@Injectable()
export class SubscriptionService {
  constructor(
    @Inject('DB') private readonly db: PostgresJsDatabase<typeof schema>,
    @Inject(REDIS_CLIENT) private readonly redis: Redis | null,
  ) {}

  async create(userId: string): Promise<Subscription> {
    const [subscription] = await this.db
      .insert(subscriptions)
      .values({ userId })
      .returning();

    logSystem.info({
      event: 'subscription_created',
      context: { userId, tier: subscription.tier },
    });

    return subscription;
  }

  async findByUserId(userId: string): Promise<Subscription | undefined> {
    const [subscription] = await this.db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.userId, userId))
      .limit(1);
    return subscription;
  }

  async checkAndIncrementUsage(
    userId: string,
    subscriptionCreatedAt: Date,
    tier: SubscriptionTier,
  ): Promise<{ allowed: boolean; currentUsage: number; limit: number }> {
    const limit = config.subscription.tierLimits[tier];

    if (!this.redis) {
      return { allowed: true, currentUsage: 0, limit };
    }

    const redisKey = `subscription:usage:${userId}`;
    const currentUsage = await this.redis.incr(redisKey);

    if (currentUsage === 1) {
      const ttlSeconds = this.calculateTtlSeconds(subscriptionCreatedAt);
      await this.redis.expire(redisKey, ttlSeconds);
    }

    return {
      allowed: currentUsage <= limit,
      currentUsage,
      limit,
    };
  }

  async getCurrentUsage(userId: string): Promise<number> {
    if (!this.redis) {
      return 0;
    }

    const redisKey = `subscription:usage:${userId}`;
    const usage = await this.redis.get(redisKey);
    return usage ? parseInt(usage, 10) : 0;
  }

  private calculateTtlSeconds(subscriptionCreatedAt: Date): number {
    const now = new Date();
    const billingPeriodEnd = calculateBillingPeriodEnd(
      subscriptionCreatedAt,
      now,
    );
    return Math.max(
      1,
      Math.floor((billingPeriodEnd.getTime() - now.getTime()) / 1000),
    );
  }
}
