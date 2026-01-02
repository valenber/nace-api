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

async function main() {
  const jsonPath = 'docs/NACE-codes.v2.json';
  const overwrite = process.argv.includes('--overwrite');
  const benchmarkOnly = process.argv.includes('--benchmark-only');

  const embeddingProvider = createEmbeddingProvider(config.embedding.model);
  const embeddingColumn =
    embeddingProvider.dimensions === 1024 ? 'embedding1024' : 'embedding';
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
    .select({ code: naceCodes.code })
    .from(naceCodes);
  const existingCodes = new Set(existingRecords.map((r) => r.code));
  console.log(`Found ${existingCodes.size} existing records in database`);

  console.log('\nInserting codes with embeddings...');
  let inserted = 0;
  let updated = 0;
  let skipped = 0;

  for (let i = 0; i < codes.length; i++) {
    const code = codes[i];

    if (existingCodes.has(code.code)) {
      if (overwrite) {
        const text = getEmbeddingText(code);
        const embedding = await embeddingProvider.generate(text);
        await db
          .update(naceCodes)
          .set({ [embeddingColumn]: embedding })
          .where(eq(naceCodes.code, code.code));
        updated++;
        console.log(`[${i + 1}/${codes.length}] Updated ${code.code}`);
      } else {
        skipped++;
        console.log(
          `[${i + 1}/${codes.length}] Skipped ${code.code} (already exists)`,
        );
      }
      continue;
    }

    const text = getEmbeddingText(code);
    const embedding = await embeddingProvider.generate(text);

    const record: NewNaceCode = {
      code: code.code,
      level: code.level,
      labels: code.labels,
      [embeddingColumn]: embedding,
    };

    await db.insert(naceCodes).values(record);
    inserted++;
    console.log(
      `[${i + 1}/${codes.length}] Inserted ${code.code} (${code.level})`,
    );
  }

  console.log(
    `\nSummary: ${inserted} inserted, ${updated} updated, ${skipped} skipped`,
  );

  console.log('\nCreating HNSW index...');
  const indexName =
    embeddingColumn === 'embedding1024'
      ? 'idx_nace_embedding_1024_hnsw'
      : 'idx_nace_embedding_hnsw';
  const dbColumn = embeddingColumn === 'embedding1024' ? 'embedding_1024' : 'embedding';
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
