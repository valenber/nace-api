import {
  pgTable,
  varchar,
  jsonb,
  timestamp,
  vector,
} from 'drizzle-orm/pg-core';

export const languageSpecificEmbeddings = new Set(['en', 'es', 'fr', 'de']);

// vector dimensions map, different models may have different dimensions
const dimensions = {
  default: 768,
};

export const naceCodes = pgTable('nace_codes', {
  code: varchar('code', { length: 8 }).primaryKey(),
  labels: jsonb('labels').notNull().$type<Record<string, string>>(),
  embeddingsEn: vector('embeddings_en', {
    dimensions: dimensions.default,
  }).notNull(),
  embeddingsEs: vector('embeddings_es', {
    dimensions: dimensions.default,
  }).notNull(),
  embeddingsFr: vector('embeddings_fr', {
    dimensions: dimensions.default,
  }).notNull(),
  embeddingsDe: vector('embeddings_de', {
    dimensions: dimensions.default,
  }).notNull(),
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
