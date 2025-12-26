import { Injectable, Inject } from '@nestjs/common';
import {
  HealthIndicatorService,
  type HealthIndicatorResult,
} from '@nestjs/terminus';
import { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { sql } from 'drizzle-orm';
import * as schema from '../../database/schema';

@Injectable()
export class DatabaseHealthIndicator {
  constructor(
    private readonly healthIndicatorService: HealthIndicatorService,
    @Inject('DB') private readonly db: PostgresJsDatabase<typeof schema>,
  ) {}

  async isHealthy(key: string): Promise<HealthIndicatorResult> {
    const indicator = this.healthIndicatorService.check(key);

    try {
      const start = Date.now();
      await this.db.execute(sql`SELECT 1`);
      const responseTime = Date.now() - start;

      return indicator.up({ responseTime: `${responseTime}ms` });
    } catch {
      return indicator.down();
    }
  }
}
