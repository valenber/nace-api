import { readFileSync } from 'fs';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { sql } from 'drizzle-orm';
import {
  flattenNaceData,
  getEmbeddingTextForLanguage,
  type NaceData,
  type FlattenedCode,
} from './nace-data.util';
import {
  naceCodes,
  languageSpecificEmbeddings,
  type NewNaceCode,
} from '../../src/vector-storage/schema/nace-codes.schema';
import { config } from '../../src/config';
import { createEmbeddingProvider } from '../../src/embedding/embedding.factory';

const SUPPORTED_LANGUAGES = Array.from(languageSpecificEmbeddings);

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
  const benchmarkOnly = process.argv.includes('--benchmark-only');
  const overwrite = process.argv.includes('--overwrite');

  const embeddingProvider = createEmbeddingProvider(config.embedding.model);
  if (embeddingProvider.dimensions !== 768) {
    throw new Error(
      `Vector storage requires 768-dimension embeddings, got ${embeddingProvider.dimensions} from ${embeddingProvider.model}`,
    );
  }
  console.log(`Using embedding model: ${embeddingProvider.model}`);
  console.log(`Languages: ${SUPPORTED_LANGUAGES.join(', ')}`);

  console.log(`\nReading NACE data from ${jsonPath}...`);
  const rawData = readFileSync(jsonPath, 'utf-8');
  const data: NaceData = JSON.parse(rawData);

  console.log('Loading class descriptions...');
  const classDescriptions: Record<string, Record<string, string>> = JSON.parse(
    readFileSync('docs/nace-class-descriptions.json', 'utf-8'),
  );

  console.log('Flattening hierarchy...');
  const allCodes = flattenNaceData(data, classDescriptions);
  let codes = allCodes.filter((c) => c.level === 'class');

  if (benchmarkOnly) {
    const benchmarkData = JSON.parse(
      readFileSync('docs/classification-benchmark-en.json', 'utf-8'),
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
    `Found ${allCodes.length} total codes, using ${codes.length} classes`,
  );

  const client = postgres(config.vectorStorage.url);
  const db = drizzle(client);

  console.log('\nChecking existing records...');
  const existingRecords = await db
    .select({ code: naceCodes.code })
    .from(naceCodes);
  const existingCodes = new Set(existingRecords.map((r) => r.code));
  console.log(`Found ${existingCodes.size} existing records`);

  if (!overwrite) {
    const before = codes.length;
    codes = codes.filter((c) => !existingCodes.has(c.code));
    console.log(
      `Skipping ${before - codes.length} codes (use --overwrite to regenerate)`,
    );
  }

  if (codes.length === 0) {
    console.log('\nNo codes to process. Done!');
    await client.end();
    return;
  }

  const CONCURRENCY = 16;
  console.log(
    `\nGenerating embeddings for ${codes.length} codes × ${SUPPORTED_LANGUAGES.length} languages (concurrency: ${CONCURRENCY})...`,
  );

  let inserted = 0;
  let completed = 0;
  const errors: Array<{ code: string; error: string }> = [];

  async function generateEmbeddingsForCode(
    code: FlattenedCode,
  ): Promise<Record<string, number[]>> {
    const embeddings: Record<string, number[]> = {};

    for (const lang of SUPPORTED_LANGUAGES) {
      const text = getEmbeddingTextForLanguage(code, lang);
      embeddings[lang] = await embeddingProvider.generate(text, {
        taskType: 'document',
      });
    }

    return embeddings;
  }

  async function processCode(code: FlattenedCode): Promise<void> {
    const embeddings = await generateEmbeddingsForCode(code);

    const record: NewNaceCode = {
      code: code.code,
      labels: code.labels,
      embeddingsEn: embeddings.en,
      embeddingsEs: embeddings.es,
      embeddingsFr: embeddings.fr,
      embeddingsDe: embeddings.de,
    };

    await db
      .insert(naceCodes)
      .values(record)
      .onConflictDoUpdate({
        target: naceCodes.code,
        set: {
          labels: record.labels,
          embeddingsEn: record.embeddingsEn,
          embeddingsEs: record.embeddingsEs,
          embeddingsFr: record.embeddingsFr,
          embeddingsDe: record.embeddingsDe,
        },
      });
    inserted++;
  }

  await runWithConcurrency(
    codes,
    async (code) => {
      try {
        await processCode(code);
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

  console.log(`Summary: ${inserted} inserted/updated, ${errors.length} errors`);

  console.log('\nRunning ANALYZE...');
  await db.execute(sql`ANALYZE nace_codes`);

  console.log('\nDone!');
  await client.end();
}

main().catch((error) => {
  console.error('Seed failed:', error);
  process.exit(1);
});
