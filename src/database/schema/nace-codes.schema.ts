import {
  pgTable,
  varchar,
  jsonb,
  timestamp,
  index,
} from 'drizzle-orm/pg-core';
import { vector } from 'drizzle-orm/pg-core';

export const naceCodes = pgTable(
  'nace_codes',
  {
    code: varchar('code', { length: 10 }).primaryKey(),
    level: varchar('level', { length: 20 }).notNull(),
    parentCode: varchar('parent_code', { length: 10 }).references(
      (): any => naceCodes.code,
      { onDelete: 'cascade' },
    ),
    labels: jsonb('labels').notNull().$type<Record<string, string>>(),
    embedding: vector('embedding', { dimensions: 1536 }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => ({
    levelIdx: index('idx_nace_level').on(table.level),
    parentIdx: index('idx_nace_parent').on(table.parentCode),
  }),
);

export type NaceCode = typeof naceCodes.$inferSelect;
export type NewNaceCode = typeof naceCodes.$inferInsert;
