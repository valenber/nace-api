import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { UserService } from '../user/user.service';
import { PasswordService } from './password.service';

describe('AuthService', () => {
  let service: AuthService;
  let userService: UserService;
  let jwtService: JwtService;
  let passwordService: PasswordService;

  const mockUserService = {
    findOne: jest.fn(),
    updateLastLoginAt: jest.fn(),
  };

  const mockJwtService = {
    sign: jest.fn(),
    verify: jest.fn(),
  };

  const mockPasswordService = {
    hash: jest.fn(),
    compare: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: UserService,
          useValue: mockUserService,
        },
        {
          provide: JwtService,
          useValue: mockJwtService,
        },
        {
          provide: PasswordService,
          useValue: mockPasswordService,
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    userService = module.get<UserService>(UserService);
    jwtService = module.get<JwtService>(JwtService);
    passwordService = module.get<PasswordService>(PasswordService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should have userService injected', () => {
    expect(userService).toBeDefined();
  });

  it('should have jwtService injected', () => {
    expect(jwtService).toBeDefined();
  });

  it('should have passwordService injected', () => {
    expect(passwordService).toBeDefined();
  });

  describe('validateRegistrationToken', () => {
    it('should return email for valid registration token', () => {
      const email = 'test@example.com';
      mockJwtService.verify.mockReturnValue({
        email,
        type: 'email-registration',
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 86400,
      });

      const result = service.validateRegistrationToken('valid-token');

      expect(result).toBe(email);
      expect(mockJwtService.verify).toHaveBeenCalledWith(
        'valid-token',
        expect.any(Object),
      );
    });

    it('should throw UnauthorizedException for expired token', () => {
      const jwtError = new Error('jwt expired');
      jwtError.name = 'TokenExpiredError';
      mockJwtService.verify.mockImplementation(() => {
        throw jwtError;
      });

      expect(() => service.validateRegistrationToken('expired-token')).toThrow(
        UnauthorizedException,
      );
      expect(() => service.validateRegistrationToken('expired-token')).toThrow(
        'Invalid or expired registration token',
      );
    });

    it('should throw UnauthorizedException for wrong token type', () => {
      mockJwtService.verify.mockReturnValue({
        email: 'test@example.com',
        type: 'access-token',
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 86400,
      });

      expect(() =>
        service.validateRegistrationToken('wrong-type-token'),
      ).toThrow(UnauthorizedException);
      expect(() =>
        service.validateRegistrationToken('wrong-type-token'),
      ).toThrow('Invalid registration token');
    });

    it('should throw UnauthorizedException for malformed token', () => {
      const jwtError = new Error('jwt malformed');
      jwtError.name = 'JsonWebTokenError';
      mockJwtService.verify.mockImplementation(() => {
        throw jwtError;
      });

      expect(() => service.validateRegistrationToken('malformed')).toThrow(
        UnauthorizedException,
      );
      expect(() => service.validateRegistrationToken('malformed')).toThrow(
        'Invalid or expired registration token',
      );
    });

    it('should throw UnauthorizedException for token with missing email field', () => {
      mockJwtService.verify.mockReturnValue({
        type: 'email-registration',
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 86400,
      });

      expect(() => service.validateRegistrationToken('no-email-token')).toThrow(
        UnauthorizedException,
      );
      expect(() => service.validateRegistrationToken('no-email-token')).toThrow(
        'Invalid registration token',
      );
    });

    it('should throw UnauthorizedException for non-string email', () => {
      mockJwtService.verify.mockReturnValue({
        email: 123,
        type: 'email-registration',
      });

      expect(() =>
        service.validateRegistrationToken('invalid-email-type'),
      ).toThrow(UnauthorizedException);
    });
  });
});
