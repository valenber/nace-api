import { Test, TestingModule } from '@nestjs/testing';
import { NaceService } from './nace.service';
import { EMBEDDING_PROVIDER } from '../embedding/embedding.interface';
import { VECTOR_STORAGE } from '../vector-storage/vector-storage.module';

describe('NaceService', () => {
  let service: NaceService;

  const mockDb = {
    execute: jest.fn(),
    select: jest.fn().mockReturnThis(),
    from: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    limit: jest.fn(),
  };

  const mockEmbeddingProvider = {
    model: 'nomic-embed-text-v2-moe',
    dimensions: 768,
    generate: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NaceService,
        {
          provide: VECTOR_STORAGE,
          useValue: mockDb,
        },
        {
          provide: EMBEDDING_PROVIDER,
          useValue: mockEmbeddingProvider,
        },
      ],
    }).compile();

    service = module.get<NaceService>(NaceService);

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('searchSimilar', () => {
    const testEmbedding = [0.1, 0.2, 0.3];

    beforeEach(() => {
      mockEmbeddingProvider.generate.mockResolvedValue(testEmbedding);
    });

    it('should call embedding provider with query text and taskType', async () => {
      mockDb.execute.mockResolvedValue([]);

      await service.searchSimilar('software development', 5, 'en');

      expect(mockEmbeddingProvider.generate).toHaveBeenCalledWith(
        'software development',
        { taskType: 'query' },
      );
    });

    it('should map database results to typed objects', async () => {
      mockDb.execute.mockResolvedValue([
        {
          code: '62.01',
          labels: { en: 'Programming' },
          similarity: 0.92,
        },
      ]);

      const result = await service.searchSimilar('coding', 5, 'en');

      expect(result).toHaveLength(1);
      expect(result[0]).toEqual({
        code: '62.01',
        labels: { en: 'Programming' },
        similarity: 0.92,
      });
    });

    it('should return empty array when no results', async () => {
      mockDb.execute.mockResolvedValue([]);

      const result = await service.searchSimilar('xyz123', 5, 'en');

      expect(result).toEqual([]);
    });

    it('should throw when embedding provider fails', async () => {
      mockEmbeddingProvider.generate.mockRejectedValue(new Error('API error'));

      await expect(service.searchSimilar('test', 5, 'en')).rejects.toThrow(
        'Failed to generate text embedding',
      );
    });

    it('should throw when DB request fails', async () => {
      mockDb.execute.mockRejectedValue(new Error('invalid request'));

      await expect(service.searchSimilar('test', 5, 'en')).rejects.toThrow(
        'Database operation failed',
      );
    });

    describe('language-specific column selection', () => {
      function getExecutedSqlString(): string {
        const calls = mockDb.execute.mock.calls as unknown[][];
        return JSON.stringify(calls[0][0]);
      }

      it('should query embeddings_es column for Spanish', async () => {
        mockDb.execute.mockResolvedValue([]);

        await service.searchSimilar('desarrollo de software', 5, 'es');

        expect(getExecutedSqlString()).toContain('embeddings_es');
      });

      it('should query embeddings_fr column for French', async () => {
        mockDb.execute.mockResolvedValue([]);

        await service.searchSimilar('développement logiciel', 5, 'fr');

        expect(getExecutedSqlString()).toContain('embeddings_fr');
      });

      it('should query embeddings_de column for German', async () => {
        mockDb.execute.mockResolvedValue([]);

        await service.searchSimilar('softwareentwicklung', 5, 'de');

        expect(getExecutedSqlString()).toContain('embeddings_de');
      });

      it('should fallback to embeddings_en for unsupported languages', async () => {
        mockDb.execute.mockResolvedValue([]);

        await service.searchSimilar('sviluppo software', 5, 'it');

        expect(getExecutedSqlString()).toContain('embeddings_en');
      });
    });
  });
});
