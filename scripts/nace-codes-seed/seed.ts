import { readFileSync } from 'fs';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { sql, eq } from 'drizzle-orm';
import OpenAI from 'openai';
import {
  flattenNaceData,
  type NaceData,
  type FlattenedCode,
} from './nace-data.util';
import {
  naceCodes,
  type NewNaceCode,
} from '../../src/database/schema/nace-codes.schema';

const EMBEDDING_MODEL = 'text-embedding-3-small';
const EMBEDDING_DIMENSIONS = 1536;

function getEmbeddingText(code: FlattenedCode): string {
  const label = code.labels.en || Object.values(code.labels)[0] || '';
  if (code.descriptions?.includes) {
    return `${label}\n\nIncludes: ${code.descriptions.includes}`;
  }
  return label;
}

async function generateEmbedding(
  openai: OpenAI,
  text: string,
): Promise<number[]> {
  const response = await openai.embeddings.create({
    model: EMBEDDING_MODEL,
    input: text,
  });

  if (!response.data?.[0]?.embedding) {
    throw new Error('OpenAI returned no embedding data');
  }

  const embedding = response.data[0].embedding;
  if (embedding.length !== EMBEDDING_DIMENSIONS) {
    throw new Error(
      `Expected ${EMBEDDING_DIMENSIONS} dimensions, got ${embedding.length}`,
    );
  }

  return embedding;
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL environment variable is required');
  }

  const openaiKey = process.env.OPENAI_API_KEY;
  if (!openaiKey) {
    throw new Error('OPENAI_API_KEY environment variable is required');
  }

  const jsonPath = 'docs/NACE-codes.v2.json';
  const overwrite = process.argv.includes('--overwrite');
  const benchmarkOnly = process.argv.includes('--benchmark-only');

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

  const client = postgres(databaseUrl);
  const db = drizzle(client);
  const openai = new OpenAI({ apiKey: openaiKey });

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
        const embedding = await generateEmbedding(openai, text);
        await db
          .update(naceCodes)
          .set({ embedding })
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
    const embedding = await generateEmbedding(openai, text);

    const record: NewNaceCode = {
      code: code.code,
      level: code.level,
      labels: code.labels,
      embedding,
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
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS idx_nace_embedding_hnsw
    ON nace_codes USING hnsw (embedding vector_cosine_ops)
  `);

  console.log('Running ANALYZE...');
  await db.execute(sql`ANALYZE nace_codes`);

  console.log('\nDone!');
  await client.end();
}

main().catch((error) => {
  console.error('Seed failed:', error);
  process.exit(1);
});
