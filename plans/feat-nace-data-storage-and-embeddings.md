# feat: NACE Data Storage and Vector Embeddings

**Created**: 2025-12-20
**Status**: Draft
**Complexity**: MINIMAL (Simplified after review)

## Overview

Add NACE code classification with vector search. Import ~995 codes from Eurostat, generate embeddings via OpenAI, search by cosine similarity.

## Problem Statement

The `/classify` endpoint needs to search NACE codes by semantic similarity. We need:
- A table with NACE codes and vector embeddings
- A way to generate embeddings from OpenAI
- A similarity search query

## Technical Approach

### Architecture

```
┌─────────────────────────────────────────────────────┐
│                    NaceModule                        │
│  ┌───────────────────────────────────────────────┐  │
│  │  NaceService                                   │  │
│  │  - generateEmbedding() (inline OpenAI call)   │  │
│  │  - searchSimilar() (Drizzle query)            │  │
│  └───────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────┘
                          │
             ┌────────────▼────────────┐
             │   PostgreSQL + pgvector  │
             │      nace_codes table    │
             └─────────────────────────┘
```

**Key simplifications from review:**
- No separate EmbeddingService - inline OpenAI call in NaceService
- No repository layer - use Drizzle directly (matches existing modules)
- No batch processing - sequential is fine for 995 records
- No resumability - just re-run seed script on failure

### Database Schema

```sql
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE nace_codes (
  code VARCHAR(10) PRIMARY KEY,
  level VARCHAR(20) NOT NULL,
  parent_code VARCHAR(10) REFERENCES nace_codes(code) ON DELETE CASCADE,
  descriptions JSONB NOT NULL,
  includes_text JSONB,
  embedding vector(1536),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_nace_level ON nace_codes(level);
CREATE INDEX idx_nace_parent ON nace_codes(parent_code);
-- HNSW index created AFTER seeding (see Phase 2)
```

**Note:** `excludes_text` removed - add when LLM fallback is implemented.

### ERD Diagram

```mermaid
erDiagram
    NACE_CODES {
        varchar code PK
        varchar level
        varchar parent_code FK
        jsonb descriptions
        jsonb includes_text
        vector embedding
        timestamptz created_at
        timestamptz updated_at
    }
    NACE_CODES ||--o{ NACE_CODES : parent
```

## Implementation Phases

### Phase 1: Database & Schema (2-3 hours)

**Tasks:**
- [ ] Add `OPENAI_API_KEY` to `src/config.ts` (model is NOT configurable - hardcode it)
- [ ] Create custom migration `0001_enable_pgvector.sql`
- [ ] Create `src/database/schema/nace-codes.schema.ts`
- [ ] Export from `src/database/schema/index.ts`
- [ ] Generate migration with `drizzle-kit generate`
- [ ] Apply with `drizzle-kit push`

**Files:**
- `src/config.ts` - add OpenAI API key
- `src/database/schema/nace-codes.schema.ts`
- `src/database/schema/index.ts`
- `drizzle/migrations/0001_enable_pgvector.sql`

**Config pattern:**
```typescript
// src/config.ts - add to schema
OPENAI_API_KEY: z.string().min(1),

// add to config export
openai: {
  apiKey: env.OPENAI_API_KEY,
  // model is NOT configurable - changing it requires re-embedding all data
},

// hardcode the model where used
const EMBEDDING_MODEL = 'text-embedding-3-small' as const;
const EMBEDDING_DIMENSIONS = 1536 as const;
```

**Schema pattern:**
```typescript
// src/database/schema/nace-codes.schema.ts
import { pgTable, varchar, jsonb, timestamp, index } from 'drizzle-orm/pg-core';
import { vector } from 'drizzle-orm/pg-core'; // Drizzle 0.31.0+ has native vector support

export const naceCodes = pgTable('nace_codes', {
  code: varchar('code', { length: 10 }).primaryKey(),
  level: varchar('level', { length: 20 }).notNull(),
  parentCode: varchar('parent_code', { length: 10 }).references(() => naceCodes.code, { onDelete: 'cascade' }),
  descriptions: jsonb('descriptions').notNull().$type<Record<string, string>>(),
  includesText: jsonb('includes_text').$type<Record<string, string>>(),
  embedding: vector('embedding', { dimensions: 1536 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
}, (table) => ({
  levelIdx: index('idx_nace_level').on(table.level),
  parentIdx: index('idx_nace_parent').on(table.parentCode),
  // HNSW index created in Phase 2 AFTER seeding
}));

export type NaceCode = typeof naceCodes.$inferSelect;
export type NewNaceCode = typeof naceCodes.$inferInsert;
```

### Phase 2: Seed NACE Data (3-4 hours)

**Tasks:**
- [ ] Install OpenAI SDK: `npm install -E openai`
- [ ] Create `scripts/seed-nace-codes.ts`
- [ ] Fetch NACE data from Eurostat
- [ ] Parse hierarchical structure and validate counts
- [ ] Generate embeddings sequentially (no batching needed)
- [ ] Insert into database
- [ ] Create HNSW index after seeding
- [ ] Run ANALYZE

**Files:**
- `scripts/seed-nace-codes.ts`

**Data source:** Eurostat RAMON
- URL: https://ec.europa.eu/eurostat/ramon/nomenclatures/index.cfm?TargetUrl=LST_CLS_DLD&StrNom=NACE_REV2

**Seed script pattern:**
```typescript
// scripts/seed-nace-codes.ts
import OpenAI from 'openai';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { naceCodes } from '../src/database/schema/nace-codes.schema.js';
import { sql } from 'drizzle-orm';

const EMBEDDING_MODEL = 'text-embedding-3-small';
const openai = new OpenAI();

async function generateEmbedding(text: string): Promise<number[]> {
  const response = await openai.embeddings.create({
    model: EMBEDDING_MODEL,
    input: text,
  });

  if (!response.data?.[0]?.embedding) {
    throw new Error('OpenAI returned no embedding data');
  }

  const embedding = response.data[0].embedding;
  if (embedding.length !== 1536) {
    throw new Error(`Expected 1536 dimensions, got ${embedding.length}`);
  }

  return embedding;
}

async function main() {
  const client = postgres(process.env.DATABASE_URL!);
  const db = drizzle(client);

  // 1. Fetch and parse NACE data
  const codes = await fetchAndParseNaceData();

  // 2. Validate hierarchy
  console.log(`Parsed ${codes.length} codes`);
  // expect ~20 sections, ~90 divisions, ~270 groups, ~615 classes

  // 3. Insert with embeddings (sequential - no batching needed for 995 records)
  for (const code of codes) {
    const text = code.includesText
      ? `${code.descriptions.en}\n\nIncludes: ${code.includesText.en}`
      : code.descriptions.en;

    const embedding = await generateEmbedding(text);

    await db.insert(naceCodes).values({
      ...code,
      embedding,
    });

    console.log(`Inserted ${code.code}`);
  }

  // 4. Create HNSW index AFTER data load (better performance)
  await db.execute(sql`
    CREATE INDEX idx_nace_embedding_hnsw ON nace_codes
    USING hnsw (embedding vector_cosine_ops)
  `);

  // 5. Analyze table
  await db.execute(sql`ANALYZE nace_codes`);

  console.log('Done!');
  await client.end();
}

main().catch(console.error);
```

**If it fails:** Just fix the error and re-run. Embeddings are deterministic.

### Phase 3: NaceService & Integration (2-3 hours)

**Tasks:**
- [ ] Create `src/nace/nace.module.ts`
- [ ] Create `src/nace/nace.service.ts` with inline embedding generation
- [ ] Use SQL JOINs for hierarchy (not application code)
- [ ] Wire to ClassifyController
- [ ] Write e2e tests using real NACE data

**Files:**
- `src/nace/nace.module.ts`
- `src/nace/nace.service.ts`
- `src/classify/classify.module.ts` - import NaceModule
- `src/classify/classify.service.ts` - use NaceService
- `test/classify.e2e-spec.ts`

**Service pattern:**
```typescript
// src/nace/nace.service.ts
import { Injectable, Inject } from '@nestjs/common';
import { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { sql } from 'drizzle-orm';
import OpenAI from 'openai';
import * as schema from '../database/schema/index.js';
import { config } from '../config.js';

const EMBEDDING_MODEL = 'text-embedding-3-small';

@Injectable()
export class NaceService {
  private readonly openai: OpenAI;

  constructor(
    @Inject('DB') private readonly db: PostgresJsDatabase<typeof schema>,
  ) {
    this.openai = new OpenAI({ apiKey: config.openai.apiKey });
  }

  private async generateEmbedding(text: string): Promise<number[]> {
    const response = await this.openai.embeddings.create({
      model: EMBEDDING_MODEL,
      input: text,
    });

    if (!response.data?.[0]?.embedding) {
      throw new Error('OpenAI returned no embedding data');
    }

    return response.data[0].embedding;
  }

  async searchSimilar(query: string, language = 'en', limit = 10) {
    const embedding = await this.generateEmbedding(query);
    const vectorStr = `[${embedding.join(',')}]`;

    // use SQL JOINs for hierarchy - not application code
    const results = await this.db.execute(sql`
      SELECT
        c.code,
        c.descriptions->${language} as description,
        1 - (c.embedding <=> ${vectorStr}::vector) as confidence,
        g.code as group_code,
        g.descriptions->${language} as group_description,
        d.code as division_code,
        d.descriptions->${language} as division_description,
        s.code as section_code,
        s.descriptions->${language} as section_description
      FROM nace_codes c
      LEFT JOIN nace_codes g ON c.parent_code = g.code
      LEFT JOIN nace_codes d ON g.parent_code = d.code
      LEFT JOIN nace_codes s ON d.parent_code = s.code
      WHERE c.level = 'class'
      ORDER BY c.embedding <=> ${vectorStr}::vector
      LIMIT ${limit}
    `);

    return results;
  }
}
```

**Module pattern:**
```typescript
// src/nace/nace.module.ts
import { Module } from '@nestjs/common';
import { NaceService } from './nace.service.js';
import { DatabaseModule } from '../database/database.module.js';

@Module({
  imports: [DatabaseModule],
  providers: [NaceService],
  exports: [NaceService],
})
export class NaceModule {}
```

## Acceptance Criteria

- [ ] pgvector extension enabled
- [ ] `nace_codes` table with ~995 records
- [ ] Embeddings generated (1536 dimensions)
- [ ] HNSW index functional
- [ ] `/classify` returns ranked matches with hierarchy context
- [ ] Results localized with English fallback
- [ ] E2E tests pass
- [ ] `npm run types` and `npm run lint` pass

## Dependencies

```bash
npm install -E openai
```

**Environment:**
```bash
OPENAI_API_KEY=sk-...
```

## Estimated Effort

| Phase | Effort |
|-------|--------|
| Phase 1: Database & Schema | 2-3 hours |
| Phase 2: Seed NACE Data | 3-4 hours |
| Phase 3: NaceService & Integration | 2-3 hours |
| **Total** | **7-10 hours** |

## Open Questions

1. **Confidence thresholds**: What values define high/medium/low?
   - Default: high ≥ 0.8, medium ≥ 0.6, low ≥ 0.4

2. **Embedding text format**: How to combine description + includes?
   - Default: `"{description}\n\nIncludes: {includes_text}"`

## References

- Spec: `docs/specs/008 - Classification.md`
- Schema pattern: `src/database/schema/users.schema.ts`
- Config: `src/config.ts`
- [Drizzle pgvector](https://orm.drizzle.team/docs/guides/vector-similarity-search)
- [pgvector HNSW](https://github.com/pgvector/pgvector#hnsw)
- [OpenAI Embeddings](https://platform.openai.com/docs/guides/embeddings)
- [Eurostat NACE](https://ec.europa.eu/eurostat/ramon/nomenclatures/index.cfm?TargetUrl=LST_NOM_DTL&StrNom=NACE_REV2)

---

## Quick Checklist

```
□ Phase 1: Database
  □ Add OPENAI_API_KEY to config.ts
  □ Create 0001_enable_pgvector.sql
  □ Create nace-codes.schema.ts
  □ Run drizzle-kit generate && push

□ Phase 2: Seed
  □ npm install -E openai
  □ Create seed-nace-codes.ts
  □ Run seed script
  □ Verify with: SELECT COUNT(*) FROM nace_codes

□ Phase 3: Service
  □ Create nace.module.ts
  □ Create nace.service.ts
  □ Wire to ClassifyController
  □ Write e2e tests
```
