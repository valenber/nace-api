export const EMBEDDING_PROVIDER = 'EMBEDDING_PROVIDER';

export type EmbeddingTaskType = 'query' | 'document';

export interface EmbeddingOptions {
  taskType?: EmbeddingTaskType;
}

export interface EmbeddingProvider {
  readonly model: string;
  readonly dimensions: number;
  generate(text: string, options?: EmbeddingOptions): Promise<number[]>;
}
