import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as bcrypt from 'bcrypt';
import { users, apiKeys, subscriptions } from '../../src/database/schema/index';
import { eq } from 'drizzle-orm';
import { TEST_USER, INACTIVE_TEST_USER } from '../fixtures/test-users';

export async function seedTestData() {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error('DATABASE_URL is not set');
  }

  // Create connection
  const client = postgres(connectionString);
  const db = drizzle(client);

  try {
    // Hash the test user passwords
    const activePasswordHash = await bcrypt.hash(TEST_USER.password, 12);
    const inactivePasswordHash = await bcrypt.hash(
      INACTIVE_TEST_USER.password,
      12,
    );

    // Seed active test user
    const existingActiveUser = await db
      .select()
      .from(users)
      .where(eq(users.email, TEST_USER.email))
      .limit(1);

    let activeUserId: string;
    if (existingActiveUser.length > 0) {
      activeUserId = existingActiveUser[0].id;
      await db
        .update(users)
        .set({
          passwordHash: activePasswordHash,
          isActive: true,
          emailVerified: true,
          updatedAt: new Date(),
        })
        .where(eq(users.email, TEST_USER.email));
    } else {
      const [newUser] = await db
        .insert(users)
        .values({
          email: TEST_USER.email,
          passwordHash: activePasswordHash,
          isActive: true,
          emailVerified: true,
        })
        .returning();
      activeUserId = newUser.id;
    }

    // ensure subscription exists for active user
    const existingActiveSub = await db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.userId, activeUserId))
      .limit(1);
    if (existingActiveSub.length === 0) {
      await db.insert(subscriptions).values({ userId: activeUserId });
    }

    // Seed inactive test user
    const existingInactiveUser = await db
      .select()
      .from(users)
      .where(eq(users.email, INACTIVE_TEST_USER.email))
      .limit(1);

    if (existingInactiveUser.length > 0) {
      await db
        .update(users)
        .set({
          passwordHash: inactivePasswordHash,
          isActive: false,
          emailVerified: true,
          updatedAt: new Date(),
        })
        .where(eq(users.email, INACTIVE_TEST_USER.email));
    } else {
      await db.insert(users).values({
        email: INACTIVE_TEST_USER.email,
        passwordHash: inactivePasswordHash,
        isActive: false,
        emailVerified: true,
      });
    }
  } catch (error) {
    console.error('Error seeding test data:', error);
    throw error;
  } finally {
    await client.end();
  }
}

export async function cleanupTestData() {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error('DATABASE_URL is not set');
  }

  const client = postgres(connectionString);
  const db = drizzle(client);

  try {
    // delete in order: api_keys, subscriptions (foreign keys to users), then users
    await db.delete(apiKeys);
    await db.delete(subscriptions);
    await db.delete(users);
  } finally {
    await client.end();
  }
}
