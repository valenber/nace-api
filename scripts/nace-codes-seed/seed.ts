import { readFileSync } from 'fs';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { sql, eq } from 'drizzle-orm';
import {
  flattenNaceData,
  getEmbeddingText,
  type NaceData,
  type FlattenedCode,
} from './nace-data.util';
import {
  naceCodes,
  type NewNaceCode,
} from '../../src/database/schema/nace-codes.schema';
import { config } from '../../src/config';
import { createEmbeddingProvider } from '../../src/embedding/embedding.factory';

const EMBEDDING_COLUMNS = new Map([
  [
    768,
    {
      name: 'embedding768',
      field: naceCodes.embedding768,
      dbColumn: 'embedding_768',
      index: 'idx_nace_embedding_768_hnsw',
    },
  ],
  [
    1024,
    {
      name: 'embedding1024',
      field: naceCodes.embedding1024,
      dbColumn: 'embedding_1024',
      index: 'idx_nace_embedding_1024_hnsw',
    },
  ],
  [
    1536,
    {
      name: 'embedding',
      field: naceCodes.embedding,
      dbColumn: 'embedding',
      index: 'idx_nace_embedding_hnsw',
    },
  ],
]);

async function runWithConcurrency<T, R>(
  items: T[],
  fn: (item: T) => Promise<R>,
  concurrency: number,
): Promise<R[]> {
  const results: R[] = [];
  let index = 0;

  async function worker(): Promise<void> {
    while (index < items.length) {
      const currentIndex = index++;
      results[currentIndex] = await fn(items[currentIndex]);
    }
  }

  await Promise.all(Array.from({ length: concurrency }, worker));
  return results;
}

async function main() {
  const jsonPath = 'docs/NACE-codes.v2.json';
  const overwrite = process.argv.includes('--overwrite');
  const benchmarkOnly = process.argv.includes('--benchmark-only');

  const embeddingProvider = createEmbeddingProvider(config.embedding.model);
  const columnConfig = EMBEDDING_COLUMNS.get(embeddingProvider.dimensions);
  if (!columnConfig) {
    throw new Error(
      `Unsupported embedding dimensions: ${embeddingProvider.dimensions}`,
    );
  }
  const {
    name: embeddingColumn,
    field: embeddingField,
    index: indexName,
    dbColumn,
  } = columnConfig;
  console.log(
    `Using embedding model: ${embeddingProvider.model} (${embeddingProvider.dimensions} dimensions)`,
  );
  console.log(`Target column: ${embeddingColumn}`);

  console.log(`Reading NACE data from ${jsonPath}...`);
  const rawData = readFileSync(jsonPath, 'utf-8');
  const data: NaceData = JSON.parse(rawData);

  console.log('Flattening hierarchy...');
  const allCodes = flattenNaceData(data);
  let codes = allCodes.filter((c) => c.level === 'class');

  if (benchmarkOnly) {
    const benchmarkData = JSON.parse(
      readFileSync('docs/classification-benchmark.json', 'utf-8'),
    );
    const benchmarkCodes = new Set(
      benchmarkData.testCases.map(
        (tc: { expectedCode: string }) => tc.expectedCode,
      ),
    );
    codes = codes.filter((c) => benchmarkCodes.has(c.code));
    console.log(`Filtered to ${codes.length} benchmark codes`);
  }

  console.log(
    `Found ${allCodes.length} total codes, using ${codes.length} classes only`,
  );

  const client = postgres(config.database.url);
  const db = drizzle(client);

  console.log('\nChecking existing records...');
  const existingRecords = await db
    .select({
      code: naceCodes.code,
      hasEmbedding: embeddingField,
    })
    .from(naceCodes);
  const existingCodes = new Set(existingRecords.map((r) => r.code));
  const codesWithEmbedding = new Set(
    existingRecords.filter((r) => r.hasEmbedding !== null).map((r) => r.code),
  );
  console.log(
    `Found ${existingCodes.size} records, ${codesWithEmbedding.size} with ${embeddingColumn}`,
  );

  const CONCURRENCY = 16;
  console.log(
    `\nProcessing codes with embeddings (concurrency: ${CONCURRENCY})...`,
  );

  let inserted = 0;
  let updated = 0;
  let skipped = 0;
  let completed = 0;
  const errors: Array<{ code: string; error: string }> = [];

  async function processCode(
    code: FlattenedCode,
  ): Promise<'inserted' | 'updated' | 'skipped'> {
    const text = getEmbeddingText(code);

    if (existingCodes.has(code.code)) {
      if (codesWithEmbedding.has(code.code) && !overwrite) {
        return 'skipped';
      }
      const embedding = await embeddingProvider.generate(text, {
        taskType: 'document',
      });
      await db
        .update(naceCodes)
        .set({ [embeddingColumn]: embedding })
        .where(eq(naceCodes.code, code.code));
      return 'updated';
    }

    const embedding = await embeddingProvider.generate(text, {
      taskType: 'document',
    });
    const record: NewNaceCode = {
      code: code.code,
      level: code.level,
      labels: code.labels,
      [embeddingColumn]: embedding,
    };

    await db.insert(naceCodes).values(record);
    return 'inserted';
  }

  await runWithConcurrency(
    codes,
    async (code) => {
      try {
        const result = await processCode(code);
        if (result === 'inserted') inserted++;
        else if (result === 'updated') updated++;
        else skipped++;
      } catch (error) {
        errors.push({
          code: code.code,
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
      completed++;
      process.stdout.write(`\rProgress: ${completed}/${codes.length}`);
    },
    CONCURRENCY,
  );

  console.log('\n');

  if (errors.length > 0) {
    console.log('Errors:');
    errors.forEach((e) => console.log(`  ${e.code}: ${e.error}`));
    console.log('');
  }

  console.log(
    `Summary: ${inserted} inserted, ${updated} updated, ${skipped} skipped`,
  );

  console.log('\nCreating HNSW index...');
  await db.execute(
    sql.raw(`
    CREATE INDEX IF NOT EXISTS ${indexName}
    ON nace_codes USING hnsw (${dbColumn} vector_cosine_ops)
  `),
  );

  console.log('Running ANALYZE...');
  await db.execute(sql`ANALYZE nace_codes`);

  console.log('\nDone!');
  await client.end();
}

main().catch((error) => {
  console.error('Seed failed:', error);
  process.exit(1);
});
