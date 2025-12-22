import {
  Injectable,
  Inject,
  BadGatewayException,
  InternalServerErrorException,
} from '@nestjs/common';
import { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { sql } from 'drizzle-orm';
import OpenAI from 'openai';
import * as schema from '../database/schema';
import { config } from '../config';
import { logSystem } from '../logger/logger.config';

interface SimilarityResult {
  code: string;
  level: string;
  labels: Record<string, string>;
  similarity: number;
}

@Injectable()
export class NaceService {
  private openai: OpenAI;

  constructor(
    @Inject('DB') private readonly db: PostgresJsDatabase<typeof schema>,
  ) {
    this.openai = new OpenAI({
      apiKey: config.openai.apiKey,
    });
  }

  async searchSimilar(
    query: string,
    limit: number,
  ): Promise<SimilarityResult[]> {
    const embedding = await this.generateEmbedding(query);

    try {
      const results = await this.db.execute(sql`
      SELECT
        code,
        level,
        labels,
        1 - (embedding <=> ${sql.raw(`'[${embedding.join(',')}]'`)}::vector) AS similarity
      FROM nace_codes
      WHERE embedding IS NOT NULL
        AND level = 'class'
      ORDER BY embedding <=> ${sql.raw(`'[${embedding.join(',')}]'`)}::vector
      LIMIT ${limit}
    `);

      // Need this because custom SQL queries are not typed
      return results.map((row) => ({
        code: String(row.code),
        level: String(row.level),
        labels: row.labels as Record<string, string>,
        similarity: Number(row.similarity),
      }));
    } catch (error) {
      logSystem.error({
        event: 'similarity_search_failed',
        context: { error },
      });
      throw new InternalServerErrorException('Database operation failed');
    }
  }

  private async generateEmbedding(text: string): Promise<number[]> {
    try {
      const response = await this.openai.embeddings.create({
        model: 'text-embedding-3-small',
        input: text,
      });

      return response.data[0].embedding;
    } catch (error) {
      logSystem.error({
        event: 'embedding_generation_failed',
        context: { error },
      });
      throw new BadGatewayException('Failed to generate text embedding');
    }
  }
}
