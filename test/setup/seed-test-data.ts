import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as bcrypt from 'bcrypt';
import { users } from '../../src/database/schema/index';
import { eq } from 'drizzle-orm';
import { TEST_USER } from '../fixtures/test-users';

export async function seedTestData() {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error('DATABASE_URL is not set');
  }

  // Create connection
  const client = postgres(connectionString);
  const db = drizzle(client);

  try {
    // Hash the test user password
    const passwordHash = await bcrypt.hash(TEST_USER.password, 12);

    // Check if test user already exists
    const existingUser = await db
      .select()
      .from(users)
      .where(eq(users.email, TEST_USER.email))
      .limit(1);

    if (existingUser.length > 0) {
      // Update existing user
      await db
        .update(users)
        .set({
          passwordHash,
          isActive: true,
          emailVerified: true,
          updatedAt: new Date(),
        })
        .where(eq(users.email, TEST_USER.email));

      console.log(`Test user updated: ${TEST_USER.email}`);
    } else {
      // Insert new user
      await db.insert(users).values({
        email: TEST_USER.email,
        passwordHash,
        isActive: true,
        emailVerified: true,
      });

      console.log(`Test user created: ${TEST_USER.email}`);
    }
  } catch (error) {
    console.error('Error seeding test data:', error);
    throw error;
  } finally {
    await client.end();
  }
}
