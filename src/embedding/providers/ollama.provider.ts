import { Ollama } from 'ollama';
import { config } from '../../config';
import { EmbeddingOptions, EmbeddingProvider } from '../embedding.interface';

const MODEL_DIMENSIONS: Record<string, number> = {
  'mxbai-embed-large': 1024,
  'nomic-embed-text-v2-moe': 768,
};

const PREFIXED_MODELS = new Set(['nomic-embed-text-v2-moe']);

export class OllamaEmbeddingProvider implements EmbeddingProvider {
  private client: Ollama;
  readonly dimensions: number;

  constructor(readonly model: string) {
    const dimensions = MODEL_DIMENSIONS[model];
    if (!dimensions) {
      throw new Error(`Unknown Ollama embedding model: ${model}`);
    }
    this.dimensions = dimensions;

    if (!config.ollama.url) {
      throw new Error('OLLAMA_URL is required for Ollama embedding models');
    }

    this.client = new Ollama({ host: config.ollama.url });
  }

  async generate(text: string, options?: EmbeddingOptions): Promise<number[]> {
    let input = text;
    if (PREFIXED_MODELS.has(this.model)) {
      const prefix =
        options?.taskType === 'document'
          ? 'search_document: '
          : 'search_query: ';
      input = prefix + text;
    }

    const response = await this.client.embed({
      model: this.model,
      input,
    });

    const embedding = response.embeddings[0];
    if (!embedding) {
      throw new Error('Ollama returned no embedding data');
    }

    if (embedding.length !== this.dimensions) {
      throw new Error(
        `Expected ${this.dimensions} dimensions, got ${embedding.length}`,
      );
    }

    return embedding;
  }
}
