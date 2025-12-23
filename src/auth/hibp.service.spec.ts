import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { HibpService } from './hibp.service';

describe('HibpService', () => {
  let service: HibpService;
  let mockFetch: jest.SpyInstance;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [HibpService],
    }).compile();

    service = module.get<HibpService>(HibpService);
    mockFetch = jest.spyOn(global, 'fetch');
  });

  afterEach(() => {
    jest.clearAllMocks();
    jest.restoreAllMocks();
  });

  describe('checkPassword', () => {
    it('should throw BadRequestException for compromised password', async () => {
      const password = 'password';
      const sha1 = '5BAA61E4C9B93F3F0682250B6CF8331B7EE68FD8';
      const suffix = sha1.substring(5);

      mockFetch.mockResolvedValue({
        ok: true,
        text: () => Promise.resolve(`${suffix}:123\nOTHERHASH:456\n`),
      });

      await expect(service.checkPassword(password)).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.checkPassword(password)).rejects.toThrow(
        'This password has been leaked in a data breach. Please choose a different one.',
      );

      expect(mockFetch).toHaveBeenCalledWith(
        'https://api.pwnedpasswords.com/range/5BAA6',
        expect.objectContaining({
          headers: { 'User-Agent': 'nace-api' },
        }),
      );
    });

    it('should not throw for unique password', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        text: () => Promise.resolve('AAAAA1234:1\nBBBBB5678:2\nCCCCC9012:3\n'),
      });

      await expect(
        service.checkPassword('unique-password-xyz'),
      ).resolves.not.toThrow();

      expect(mockFetch).toHaveBeenCalled();
    });

    it('should fail-open if HIBP API is down', async () => {
      mockFetch.mockRejectedValue(new Error('Network error'));

      await expect(
        service.checkPassword('any-password'),
      ).resolves.not.toThrow();

      expect(mockFetch).toHaveBeenCalled();
    });

    it('should handle HIBP API returning non-200 status', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 500,
      });

      await expect(
        service.checkPassword('any-password'),
      ).resolves.not.toThrow();

      expect(mockFetch).toHaveBeenCalled();
    });

    it('should fail-open on timeout', async () => {
      const abortError = new Error('The operation was aborted');
      abortError.name = 'AbortError';

      mockFetch.mockImplementation(() => {
        return new Promise((_, reject) => {
          setTimeout(() => reject(abortError), 100);
        });
      });

      await expect(
        service.checkPassword('any-password'),
      ).resolves.not.toThrow();

      expect(mockFetch).toHaveBeenCalled();
    });

    it('should use k-anonymity by sending only first 5 chars', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        text: () => Promise.resolve(''),
      });

      await service.checkPassword('test-password');

      // k-anonymity: only first 5 chars of SHA-1 hash are sent to HIBP API
      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringMatching(/\/[A-F0-9]{5}$/i),
        expect.anything(),
      );
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });
  });
});
