import { Inject, Injectable } from '@nestjs/common';
import { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { eq, and, isNull } from 'drizzle-orm';
import { randomBytes, createHash } from 'crypto';
import * as schema from '../database/schema/index';
import { apiKeys, ApiKey } from '../database/schema/index';

const SECRET_KEY_PREFIX = 'nace_sk_';
const PUBLIC_KEY_PREFIX = 'nace_pk_';

@Injectable()
export class ApiKeysService {
  constructor(
    @Inject('DB') private readonly db: PostgresJsDatabase<typeof schema>,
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

    return apiKey;
  }

  async validateKey(
    plainKey: string,
  ): Promise<{
    id: string;
    userId: string;
    name: string;
    keyType: string;
    allowedOrigins: string[] | null;
  } | null> {
    const keyHash = this.hashKey(plainKey);

    const [apiKey] = await this.db
      .select()
      .from(apiKeys)
      .where(and(eq(apiKeys.keyHash, keyHash), isNull(apiKeys.revokedAt)))
      .limit(1);

    if (!apiKey) {
      return null;
    }

    return {
      id: apiKey.id,
      userId: apiKey.userId,
      name: apiKey.name,
      keyType: apiKey.keyType,
      allowedOrigins: apiKey.allowedOrigins,
    };
  }
}
