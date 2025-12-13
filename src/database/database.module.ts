import { Module } from '@nestjs/common';
import { DrizzlePostgresModule } from '@knaadh/nestjs-drizzle-postgres';
import * as schema from './schema/index';
import { config } from '../config';

@Module({
  imports: [
    DrizzlePostgresModule.register({
      tag: 'DB',
      postgres: {
        url: config.database.url,
      },
      config: { schema },
    }),
  ],
  exports: [DrizzlePostgresModule],
})
export class DatabaseModule {}
