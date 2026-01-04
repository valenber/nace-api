import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  out: './drizzle/migrations/vector',
  schema: './src/vector-storage/schema/index.ts',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.VECTOR_STORAGE_URL!,
  },
  verbose: true,
  strict: true,
});
