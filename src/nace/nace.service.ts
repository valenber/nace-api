import {
  Injectable,
  Inject,
  BadGatewayException,
  InternalServerErrorException,
} from '@nestjs/common';
import { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { sql } from 'drizzle-orm';
import * as schema from '../database/schema';
import { logSystem } from '../logger/logger.config';
import {
  EMBEDDING_PROVIDER,
  type EmbeddingProvider,
} from '../embedding/embedding.interface';

interface SimilarityResult {
  code: string;
  level: string;
  labels: Record<string, string>;
  similarity: number;
}

@Injectable()
export class NaceService {
  constructor(
    @Inject('DB') private readonly db: PostgresJsDatabase<typeof schema>,
    @Inject(EMBEDDING_PROVIDER)
    private readonly embeddingProvider: EmbeddingProvider,
  ) {}

  async searchSimilar(
    query: string,
    limit: number,
  ): Promise<SimilarityResult[]> {
    let embedding: number[];
    try {
      embedding = await this.embeddingProvider.generate(query);
    } catch (error) {
      logSystem.error({
        event: 'embedding_generation_failed',
        context: { error },
      });
      throw new BadGatewayException('Failed to generate text embedding');
    }

    try {
      const dimensionToColumn: Record<number, string> = {
        768: 'embedding_768',
        1024: 'embedding_1024',
        1536: 'embedding',
      };
      const embeddingColumn =
        dimensionToColumn[this.embeddingProvider.dimensions];
      if (!embeddingColumn) {
        throw new Error(
          `Unsupported embedding dimensions: ${this.embeddingProvider.dimensions}`,
        );
      }
      const vectorLiteral = `'[${embedding.join(',')}]'::vector`;

      const results = await this.db.execute(sql`
      SELECT
        code,
        level,
        labels,
        1 - (${sql.raw(embeddingColumn)} <=> ${sql.raw(vectorLiteral)}) AS similarity
      FROM nace_codes
      WHERE ${sql.raw(embeddingColumn)} IS NOT NULL
        AND level = 'class'
      ORDER BY ${sql.raw(embeddingColumn)} <=> ${sql.raw(vectorLiteral)}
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
}
