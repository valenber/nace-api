import { Test, TestingModule } from '@nestjs/testing';
import { NaceService } from './nace.service';

describe('NaceService', () => {
  let service: NaceService;

  const mockDb = {
    execute: jest.fn(),
    select: jest.fn().mockReturnThis(),
    from: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    limit: jest.fn(),
  };

  const mockOpenAI = {
    embeddings: {
      create: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NaceService,
        {
          provide: 'DB',
          useValue: mockDb,
        },
      ],
    }).compile();

    service = module.get<NaceService>(NaceService);

    Object.defineProperty(service, 'openai', {
      value: mockOpenAI,
      writable: true,
    });

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('searchSimilar', () => {
    const testEmbedding = [0.1, 0.2, 0.3];

    beforeEach(() => {
      mockOpenAI.embeddings.create.mockResolvedValue({
        data: [{ embedding: testEmbedding }],
      });
    });

    it('should call OpenAI with correct model and input', async () => {
      mockDb.execute.mockResolvedValue([]);

      await service.searchSimilar('software development', 5);

      expect(mockOpenAI.embeddings.create).toHaveBeenCalledWith({
        model: 'text-embedding-3-small',
        input: 'software development',
      });
    });

    it('should map database results to typed objects', async () => {
      mockDb.execute.mockResolvedValue([
        { code: '62.01', level: 'class', labels: { en: 'Programming' }, similarity: 0.92 },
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

    it('should throw when OpenAI fails', async () => {
      mockOpenAI.embeddings.create.mockRejectedValue(new Error('API error'));

      await expect(service.searchSimilar('test', 5)).rejects.toThrow('API error');
    });
  });

  describe('findByCode', () => {
    const mockCode = {
      code: '01.11',
      level: 'class',
      labels: { en: 'Growing of cereals' },
    };

    it('should return code when found', async () => {
      mockDb.limit.mockResolvedValue([mockCode]);

      const result = await service.findByCode('01.11');

      expect(result).toEqual(mockCode);
    });

    it('should return null when not found', async () => {
      mockDb.limit.mockResolvedValue([]);

      const result = await service.findByCode('99.99');

      expect(result).toBeNull();
    });
  });
});
