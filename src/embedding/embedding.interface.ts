export interface EmbeddingProvider {
  readonly model: string;
  readonly dimensions: number;
  generate(text: string): Promise<number[]>;
}
