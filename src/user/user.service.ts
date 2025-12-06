import { Inject, Injectable } from '@nestjs/common';
import { User } from './user.entity';
import { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { users } from '../database/schema/index';
import { eq } from 'drizzle-orm';
import * as schema from '../database/schema/index';

@Injectable()
export class UserService {
  constructor(
    @Inject('DB') private readonly db: PostgresJsDatabase<typeof schema>,
  ) {}

  async findOne(email: string): Promise<User | undefined> {
    const result = await this.db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    return result[0];
  }

  async updateLastLoginAt(userId: string): Promise<void> {
    await this.db
      .update(users)
      .set({ lastLoginAt: new Date() })
      .where(eq(users.id, userId));
  }

  async create(email: string, passwordHash: string): Promise<User> {
    const [user] = await this.db
      .insert(users)
      .values({
        email,
        passwordHash,
        isActive: true,
        emailVerified: true,
      })
      .returning();

    return user;
  }
}
