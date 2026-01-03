import {
  pgTable,
  varchar,
  jsonb,
  timestamp,
  vector,
} from 'drizzle-orm/pg-core';

export const naceCodes = pgTable('nace_codes', {
  code: varchar('code', { length: 10 }).primaryKey(),
  level: varchar('level', { length: 20 }).notNull(),
  labels: jsonb('labels').notNull().$type<Record<string, string>>(),
  embedding: vector('embedding', { dimensions: 1536 }),
  embedding1024: vector('embedding_1024', { dimensions: 1024 }),
  embedding768: vector('embedding_768', { dimensions: 768 }),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export type NaceCode = typeof naceCodes.$inferSelect;
export type NewNaceCode = typeof naceCodes.$inferInsert;
