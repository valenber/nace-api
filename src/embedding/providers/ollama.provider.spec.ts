import { OllamaEmbeddingProvider } from './ollama.provider';

jest.mock('../../config', () => ({
  config: {
    ollama: {
      url: 'http://localhost:11434',
    },
  },
}));

describe('OllamaEmbeddingProvider', () => {
  describe('constructor', () => {
    it('sets correct dimensions for mxbai-embed-large', () => {
      const provider = new OllamaEmbeddingProvider('mxbai-embed-large');

      expect(provider.model).toBe('mxbai-embed-large');
      expect(provider.dimensions).toBe(1024);
    });

    it('throws on unknown model', () => {
      expect(() => {
        new OllamaEmbeddingProvider('unknown-model');
      }).toThrow('Unknown Ollama embedding model: unknown-model');
    });
  });
});
