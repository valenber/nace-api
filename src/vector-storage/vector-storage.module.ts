import { Module } from '@nestjs/common';
import { DrizzlePostgresModule } from '@knaadh/nestjs-drizzle-postgres';
import { config } from '../config';
import * as schema from './schema/index';

export const VECTOR_STORAGE = 'VECTOR_STORAGE';

@Module({
  imports: [
    DrizzlePostgresModule.register({
      tag: VECTOR_STORAGE,
      postgres: {
        url: config.vectorStorage.url,
      },
      config: { schema },
    }),
  ],
  exports: [DrizzlePostgresModule],
})
export class VectorStorageModule {}
