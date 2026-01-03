import { EmbeddingProvider } from './embedding.interface';
import { OllamaEmbeddingProvider } from './providers/ollama.provider';
import { OpenAIEmbeddingProvider } from './providers/openai.provider';

const OPENAI_MODELS = new Set(['text-embedding-3-small']);
const OLLAMA_MODELS = new Set(['mxbai-embed-large', 'nomic-embed-text-v2-moe']);

export function createEmbeddingProvider(model: string): EmbeddingProvider {
  if (OPENAI_MODELS.has(model)) {
    return new OpenAIEmbeddingProvider(model);
  }

  if (OLLAMA_MODELS.has(model)) {
    return new OllamaEmbeddingProvider(model);
  }

  throw new Error(`Unsupported embedding model: ${model}`);
}
