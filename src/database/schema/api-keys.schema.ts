import { pgTable, uuid, varchar, timestamp, json } from 'drizzle-orm/pg-core';
import { users } from './users.schema';

export const apiKeys = pgTable('api_keys', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id),
  keyHash: varchar('key_hash', { length: 64 }).notNull().unique(),
  keyHint: varchar('key_hint', { length: 20 }).notNull(),
  name: varchar('name', { length: 100 }).notNull(),
  keyType: varchar('key_type', { length: 10 }).notNull().default('secret'),
  publicKey: varchar('public_key', { length: 50 }),
  allowedOrigins: json('allowed_origins').$type<string[]>(),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
});

export type ApiKey = typeof apiKeys.$inferSelect;
export type NewApiKey = typeof apiKeys.$inferInsert;
