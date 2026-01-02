import OpenAI from 'openai';
import { config } from '../../config';
import { EmbeddingProvider } from '../embedding.interface';

const MODEL_DIMENSIONS: Record<string, number> = {
  'text-embedding-3-small': 1536,
};

export class OpenAIEmbeddingProvider implements EmbeddingProvider {
  private client: OpenAI;
  readonly dimensions: number;

  constructor(readonly model: string) {
    const dimensions = MODEL_DIMENSIONS[model];
    if (!dimensions) {
      throw new Error(`Unknown OpenAI embedding model: ${model}`);
    }
    this.dimensions = dimensions;
    this.client = new OpenAI({ apiKey: config.openai.apiKey });
  }

  async generate(text: string): Promise<number[]> {
    const response = await this.client.embeddings.create({
      model: this.model,
      input: text,
    });

    const embedding = response.data[0]?.embedding;
    if (!embedding) {
      throw new Error('OpenAI returned no embedding data');
    }

    if (embedding.length !== this.dimensions) {
      throw new Error(
        `Expected ${this.dimensions} dimensions, got ${embedding.length}`,
      );
    }

    return embedding;
  }
}
