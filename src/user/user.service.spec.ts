import { Test, TestingModule } from '@nestjs/testing';
import { UserService } from './user.service';
import { SubscriptionService } from '../subscription/subscription.service';

describe('UserService', () => {
  let service: UserService;

  const mockDb = {
    select: jest.fn().mockReturnThis(),
    from: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    limit: jest.fn().mockResolvedValue([]),
    update: jest.fn().mockReturnThis(),
    set: jest.fn().mockReturnThis(),
    insert: jest.fn().mockReturnThis(),
    values: jest.fn().mockReturnThis(),
    returning: jest.fn().mockResolvedValue([]),
  };

  const mockSubscriptionService = {
    create: jest.fn().mockResolvedValue({ id: 'sub-id', tier: 'free' }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UserService,
        {
          provide: 'DB',
          useValue: mockDb,
        },
        {
          provide: SubscriptionService,
          useValue: mockSubscriptionService,
        },
      ],
    }).compile();

    service = module.get<UserService>(UserService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create user as active and email-verified', async () => {
      mockDb.returning.mockResolvedValue([{ id: 'user-id' }]);

      await service.create('test@example.com', 'hashed-password');

      expect(mockDb.values).toHaveBeenCalledWith(
        expect.objectContaining({
          isActive: true,
          emailVerified: true,
        }),
      );
    });
  });
});
