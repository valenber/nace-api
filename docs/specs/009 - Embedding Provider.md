# Embedding Provider Specification

## Context

The classification system relies on text embeddings at two stages:

1. **Seed time**: Generate embeddings for ~615 NACE codes, stored in PostgreSQL
2. **Runtime**: Generate embeddings for user query text

Both stages must use the same model — mismatched models produce incompatible vector spaces, breaking similarity search entirely.

Currently, the OpenAI SDK and model name (`text-embedding-3-small`) are hardcoded in:

- `scripts/nace-codes-seed/seed.ts`
- `src/nace/nace.service.ts`

This creates tight coupling and requires coordinated changes across multiple files when experimenting with different models.

## Decision

Introduce an `EmbeddingProvider` abstraction following the pattern established by `EmailTransport`.

### Components

```
src/embedding/
├── embedding.interface.ts       # EmbeddingProvider interface
├── embedding.factory.ts         # createEmbeddingProvider() - model→provider selection
├── embedding.module.ts          # NestJS module, uses the factory
└── providers/
    └── openai.provider.ts       # Handles text-embedding-3-* models
```

### Interface Contract

The provider interface exposes:

- `generate(text: string): Promise<number[]>` — generate embedding vector
- `dimensions: number` — vector dimensions (needed for DB schema validation)
- `model: string` — model identifier for logging/tracking

### Configuration

New environment variable:

- `EMBEDDING_MODEL`: model name (e.g., `text-embedding-3-small`, `text-embedding-3-large`)

The factory function maps model names to provider implementations. Provider-specific config (API keys, endpoints) handled within each provider.

### Factory and Provider Selection

The factory function in `embedding.factory.ts` uses an explicit mapping of model names to providers:

- `text-embedding-3-small`, `text-embedding-3-large` → `OpenAIEmbeddingProvider`
- Future: `nomic-embed-text`, etc. → `OllamaEmbeddingProvider`

Adding a new model requires updating this mapping. Unknown models fail loudly at startup.

Both the NestJS module and seed script use this factory, ensuring consistent provider selection.

### Seed Script Integration

The seed script runs outside NestJS context. It imports and calls `createEmbeddingProvider()` directly, avoiding NestJS bootstrap overhead while using the same selection logic.

### Database Considerations

Different models produce different dimensions. When switching models:

1. Run seed with `--overwrite` to regenerate all NACE embeddings
2. HNSW index rebuilds automatically on dimension change
3. Benchmark results should be tagged with model identifier

## Consequences

**Benefits:**

- Single source of truth for embedding configuration
- Model switching requires only env var change + re-seeding
- Testable with mock provider
- Extensible to Ollama, Cohere, or other providers

**Trade-offs:**

- Additional abstraction layer (minimal overhead for infrequent operation)
- Re-seeding required when switching models (~615 API calls)

## Implementation Steps

1. Add `EMBEDDING_MODEL` to config schema (default: `text-embedding-3-small`)
2. Create `EmbeddingProvider` interface with `generate()`, `dimensions`, `model`
3. Create `OpenAIEmbeddingProvider` implementing the interface
4. Create `createEmbeddingProvider()` factory with model→provider selection logic
5. Create `EmbeddingModule` that uses the factory
6. Update `NaceService` to inject `EmbeddingProvider`
7. Update seed script to use the factory
