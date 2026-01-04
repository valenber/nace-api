import {
  Injectable,
  Inject,
  BadGatewayException,
  InternalServerErrorException,
} from '@nestjs/common';
import { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { sql } from 'drizzle-orm';
import * as schema from '../vector-storage/schema';
import { languageSpecificEmbeddings } from '../vector-storage/schema/nace-codes.schema';
import { VECTOR_STORAGE } from '../vector-storage/vector-storage.module';
import { logSystem } from '../logger/logger.config';
import {
  EMBEDDING_PROVIDER,
  type EmbeddingProvider,
} from '../embedding/embedding.interface';

export interface SimilarityResult {
  code: string;
  labels: Record<string, string>;
  similarity: number;
}

@Injectable()
export class NaceService {
  constructor(
    @Inject(VECTOR_STORAGE)
    private readonly db: PostgresJsDatabase<typeof schema>,
    @Inject(EMBEDDING_PROVIDER)
    private readonly embeddingProvider: EmbeddingProvider,
  ) {}

  async searchSimilar(
    query: string,
    limit: number,
    language: string,
  ): Promise<SimilarityResult[]> {
    let embedding: number[];
    try {
      embedding = await this.embeddingProvider.generate(query, {
        taskType: 'query',
      });
    } catch (error) {
      logSystem.error({
        event: 'embedding_generation_failed',
        context: { error },
      });
      throw new BadGatewayException('Failed to generate text embedding');
    }

    try {
      const embeddingColumn = languageSpecificEmbeddings.has(language)
        ? `embeddings_${language}`
        : 'embeddings_en';
      const vectorLiteral = `'[${embedding.join(',')}]'::vector`;

      const results = await this.db.execute(sql`
      SELECT
        code,
        labels,
        1 - (${sql.raw(embeddingColumn)} <=> ${sql.raw(vectorLiteral)}) AS similarity
      FROM nace_codes
      ORDER BY ${sql.raw(embeddingColumn)} <=> ${sql.raw(vectorLiteral)}
      LIMIT ${limit}
    `);

      return results.map((row) => ({
        code: String(row.code),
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
