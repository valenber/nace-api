import { Test, TestingModule } from '@nestjs/testing';
import { NaceService } from './nace.service';
import { EMBEDDING_PROVIDER } from '../embedding/embedding.interface';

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
    model: 'text-embedding-3-small',
    dimensions: 1536,
    generate: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NaceService,
        {
          provide: 'DB',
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

    it('should call embedding provider with query text', async () => {
      mockDb.execute.mockResolvedValue([]);

      await service.searchSimilar('software development', 5);

      expect(mockEmbeddingProvider.generate).toHaveBeenCalledWith(
        'software development',
      );
    });

    it('should map database results to typed objects', async () => {
      mockDb.execute.mockResolvedValue([
        {
          code: '62.01',
          level: 'class',
          labels: { en: 'Programming' },
          similarity: 0.92,
        },
      ]);

      const result = await service.searchSimilar('coding', 5);

      expect(result).toHaveLength(1);
      expect(result[0]).toEqual({
        code: '62.01',
        level: 'class',
        labels: { en: 'Programming' },
        similarity: 0.92,
      });
    });

    it('should return empty array when no results', async () => {
      mockDb.execute.mockResolvedValue([]);

      const result = await service.searchSimilar('xyz123', 5);

      expect(result).toEqual([]);
    });

    it('should throw when embedding provider fails', async () => {
      mockEmbeddingProvider.generate.mockRejectedValue(new Error('API error'));

      await expect(service.searchSimilar('test', 5)).rejects.toThrow(
        'Failed to generate text embedding',
      );
    });

    it('should throw when DB request fails', async () => {
      mockDb.execute.mockRejectedValue(new Error('invalid request'));

      await expect(service.searchSimilar('test', 5)).rejects.toThrow(
        'Database operation failed',
      );
    });
  });
});
