import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as bcrypt from 'bcrypt';
import { users, apiKeys, subscriptions } from '../../src/database/schema/index';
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

    // Seed active test user (upsert to avoid race conditions in parallel tests)
    const [activeUser] = await db
      .insert(users)
      .values({
        email: TEST_USER.email,
        passwordHash: activePasswordHash,
        isActive: true,
        emailVerified: true,
      })
      .onConflictDoUpdate({
        target: users.email,
        set: {
          passwordHash: activePasswordHash,
          isActive: true,
          emailVerified: true,
          updatedAt: new Date(),
        },
      })
      .returning();
    const activeUserId = activeUser.id;

    // ensure subscription exists for active user (upsert to avoid race conditions)
    await db
      .insert(subscriptions)
      .values({ userId: activeUserId })
      .onConflictDoNothing({ target: subscriptions.userId });

    // Seed inactive test user (upsert to avoid race conditions in parallel tests)
    await db
      .insert(users)
      .values({
        email: INACTIVE_TEST_USER.email,
        passwordHash: inactivePasswordHash,
        isActive: false,
        emailVerified: true,
      })
      .onConflictDoUpdate({
        target: users.email,
        set: {
          passwordHash: inactivePasswordHash,
          isActive: false,
          emailVerified: true,
          updatedAt: new Date(),
        },
      });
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
