import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { ApiKeyGuard, ApiKeyRequest } from './api-key.guard';
import { ApiKeysService } from '../api-keys.service';

describe('ApiKeyGuard', () => {
  let guard: ApiKeyGuard;
  let mockApiKeysService: jest.Mocked<Pick<ApiKeysService, 'validateKey'>>;
  let mockRequest: Partial<ApiKeyRequest>;
  let mockContext: ExecutionContext;

  beforeEach(() => {
    mockApiKeysService = {
      validateKey: jest.fn(),
    };

    mockRequest = {
      headers: {},
    };

    mockContext = {
      switchToHttp: () => ({
        getRequest: () => mockRequest,
      }),
    } as ExecutionContext;

    guard = new ApiKeyGuard(mockApiKeysService as unknown as ApiKeysService);
  });

  describe('missing authorization header', () => {
    it('should throw UnauthorizedException', async () => {
      mockRequest.headers = {};

      await expect(guard.canActivate(mockContext)).rejects.toThrow(
        UnauthorizedException,
      );
      await expect(guard.canActivate(mockContext)).rejects.toThrow(
        'Missing authorization header',
      );
    });
  });

  describe('invalid header format', () => {
    it('should reject non-Bearer auth type', async () => {
      mockRequest.headers = { authorization: 'Basic abc123' };

      await expect(guard.canActivate(mockContext)).rejects.toThrow(
        'Invalid authorization header format',
      );
    });

    it('should reject Bearer without key', async () => {
      mockRequest.headers = { authorization: 'Bearer' };

      await expect(guard.canActivate(mockContext)).rejects.toThrow(
        'Invalid authorization header format',
      );
    });

    it('should reject Bearer with empty key', async () => {
      mockRequest.headers = { authorization: 'Bearer ' };

      await expect(guard.canActivate(mockContext)).rejects.toThrow(
        'Invalid authorization header format',
      );
    });
  });

  describe('invalid key', () => {
    it('should reject when service returns null', async () => {
      mockRequest.headers = { authorization: 'Bearer nace_sk_invalid123' };
      mockApiKeysService.validateKey.mockResolvedValue(null);

      await expect(guard.canActivate(mockContext)).rejects.toThrow(
        'Invalid or revoked API key',
      );
      expect(mockApiKeysService.validateKey).toHaveBeenCalledWith(
        'nace_sk_invalid123',
      );
    });
  });

  describe('valid key', () => {
    it('should return true and attach apiKey to request', async () => {
      const apiKeyInfo = {
        id: 'key-id',
        userId: 'user-id',
        name: 'test-key',
        keyType: 'secret',
        allowedOrigins: null,
      };
      mockRequest.headers = {
        authorization: 'Bearer nace_sk_valid00000000000000000000000',
      };
      mockApiKeysService.validateKey.mockResolvedValue(apiKeyInfo);

      const result = await guard.canActivate(mockContext);

      expect(result).toBe(true);
      expect(mockRequest.apiKey).toEqual(apiKeyInfo);
    });
  });
});
