import { Module } from '@nestjs/common';
import { DrizzlePostgresModule } from '@knaadh/nestjs-drizzle-postgres';
import * as schema from './schema/index';

@Module({
  imports: [
    DrizzlePostgresModule.register({
      tag: 'DB',
      postgres: {
        url: process.env.DATABASE_URL!,
      },
      config: { schema },
    }),
  ],
  exports: [DrizzlePostgresModule],
})
export class DatabaseModule {}
