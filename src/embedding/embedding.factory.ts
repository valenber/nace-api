import { EmbeddingProvider } from './embedding.interface';
import { OpenAIEmbeddingProvider } from './providers/openai.provider';

const OPENAI_MODELS = new Set(['text-embedding-3-small']);

export function createEmbeddingProvider(model: string): EmbeddingProvider {
  if (OPENAI_MODELS.has(model)) {
    return new OpenAIEmbeddingProvider(model);
  }

  throw new Error(`Unsupported embedding model: ${model}`);
}
