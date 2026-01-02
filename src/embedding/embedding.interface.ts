export const EMBEDDING_PROVIDER = 'EMBEDDING_PROVIDER';

export interface EmbeddingProvider {
  readonly model: string;
  readonly dimensions: number;
  generate(text: string): Promise<number[]>;
}
