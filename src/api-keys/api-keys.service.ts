import { Inject, Injectable } from '@nestjs/common';
import { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { eq, and, isNull } from 'drizzle-orm';
import { randomBytes, createHash } from 'crypto';
import type Redis from 'ioredis';
import * as schema from '../database/schema/index';
import { apiKeys, ApiKey } from '../database/schema/index';
import { REDIS_CLIENT } from '../redis/redis.module';
import { config } from '../config';
import { logSystem } from '../logger/logger.config';

const SECRET_KEY_PREFIX = 'nace_sk_';
const PUBLIC_KEY_PREFIX = 'nace_pk_';
const CACHE_KEY_PREFIX = 'apikey:';

interface CachedApiKeyData {
  id: string;
  userId: string;
  keyType: string;
  allowedOrigins: string[] | null;
}

@Injectable()
export class ApiKeysService {
  constructor(
    @Inject('DB') private readonly db: PostgresJsDatabase<typeof schema>,
    @Inject(REDIS_CLIENT) private readonly redis: Redis | null,
  ) {}

  private generateKey(keyType: 'secret' | 'public'): string {
    const prefix = keyType === 'secret' ? SECRET_KEY_PREFIX : PUBLIC_KEY_PREFIX;
    return prefix + randomBytes(16).toString('hex');
  }

  private hashKey(key: string): string {
    return createHash('sha256').update(key).digest('hex');
  }

  private extractHint(key: string): string {
    const suffix = key.slice(-4);
    const prefix = key.startsWith(PUBLIC_KEY_PREFIX)
      ? PUBLIC_KEY_PREFIX
      : SECRET_KEY_PREFIX;
    return prefix + '****' + suffix;
  }

  async create(
    userId: string,
    name: string,
    options?: { keyType?: 'secret' | 'public'; allowedOrigins?: string[] },
  ): Promise<{ key: string; apiKey: ApiKey }> {
    const keyType = options?.keyType || 'secret';
    const plainKey = this.generateKey(keyType);
    const keyHash = this.hashKey(plainKey);
    const keyHint = this.extractHint(plainKey);

    const [apiKey] = await this.db
      .insert(apiKeys)
      .values({
        userId,
        keyHash,
        keyHint,
        name,
        keyType,
        publicKey: keyType === 'public' ? plainKey : null,
        allowedOrigins: options?.allowedOrigins || null,
      })
      .returning();

    return { key: plainKey, apiKey };
  }

  async listByUser(userId: string): Promise<ApiKey[]> {
    return this.db
      .select()
      .from(apiKeys)
      .where(eq(apiKeys.userId, userId))
      .orderBy(apiKeys.createdAt);
  }

  async revoke(keyId: string, userId: string): Promise<ApiKey | undefined> {
    const [apiKey] = await this.db
      .update(apiKeys)
      .set({ revokedAt: new Date() })
      .where(and(eq(apiKeys.id, keyId), eq(apiKeys.userId, userId)))
      .returning();

    // Invalidate cache for this key (if Redis is available and key was found)
    if (apiKey && this.redis) {
      try {
        const cacheKey = `${CACHE_KEY_PREFIX}${apiKey.keyHash}`;
        await this.redis.del(cacheKey);
      } catch (error) {
        // Log error but don't fail the revocation
        logSystem.error({
          event: 'cache_invalidation_failed',
          context: { keyId: apiKey.id, error },
        });
      }
    }

    return apiKey;
  }

  async validateKey(plainKey: string): Promise<{
    id: string;
    userId: string;
    name: string;
    keyType: string;
    allowedOrigins: string[] | null;
  } | null> {
    const keyHash = this.hashKey(plainKey);
    const cacheKey = `${CACHE_KEY_PREFIX}${keyHash}`;

    // Try cache first (if Redis is available)
    if (this.redis) {
      try {
        const cached = await this.redis.get(cacheKey);
        if (cached) {
          const data = JSON.parse(cached) as CachedApiKeyData;
          // For backwards compatibility, add name field (not cached for security)
          return { ...data, name: '' };
        }
      } catch (error) {
        // Log error but continue to database query
        logSystem.error({
          event: 'cache_read_failed',
          context: { error },
        });
      }
    }

    // Cache miss or Redis unavailable - query database
    const [apiKey] = await this.db
      .select()
      .from(apiKeys)
      .where(and(eq(apiKeys.keyHash, keyHash), isNull(apiKeys.revokedAt)))
      .limit(1);

    if (!apiKey) {
      return null;
    }

    const result = {
      id: apiKey.id,
      userId: apiKey.userId,
      name: apiKey.name,
      keyType: apiKey.keyType,
      allowedOrigins: apiKey.allowedOrigins,
    };

    // Cache only what's needed by guards (exclude name for security)
    const cacheData = {
      id: apiKey.id,
      userId: apiKey.userId,
      keyType: apiKey.keyType,
      allowedOrigins: apiKey.allowedOrigins,
    };

    // Store in cache (if Redis is available)
    if (this.redis) {
      try {
        await this.redis.setex(
          cacheKey,
          config.apiKeys.cacheTtl,
          JSON.stringify(cacheData),
        );
      } catch (error) {
        // Log error but don't fail the request
        logSystem.error({
          event: 'cache_write_failed',
          context: { error },
        });
      }
    }

    return result;
  }
}
