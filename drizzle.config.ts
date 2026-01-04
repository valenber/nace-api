import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  out: './drizzle/migrations/main',
  schema: './src/database/schema/index.ts',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
  verbose: true,
  strict: true,
});
