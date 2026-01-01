import { OpenAIEmbeddingProvider } from './openai.provider';

describe('OpenAIEmbeddingProvider', () => {
  describe('constructor', () => {
    it('sets correct dimensions for text-embedding-3-small', () => {
      const provider = new OpenAIEmbeddingProvider('text-embedding-3-small');

      expect(provider.model).toBe('text-embedding-3-small');
      expect(provider.dimensions).toBe(1536);
    });

    it('throws on unknown model', () => {
      expect(() => {
        new OpenAIEmbeddingProvider('unknown-model');
      }).toThrow('Unknown OpenAI embedding model: unknown-model');
    });
  });
});
