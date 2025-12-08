import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UserService } from '../user/user.service';
import { PasswordService } from './password.service';
import { jwtConstants } from './constants';
import { logAuth } from '../logger/logger.config';
import { User } from '../user/user.entity';

@Injectable()
export class AuthService {
  constructor(
    private userService: UserService,
    private jwtService: JwtService,
    private passwordService: PasswordService,
  ) {}

  async validateUser(
    email: string,
    password: string,
  ): Promise<Omit<User, 'passwordHash'> | null> {
    // Dummy hash for timing attack prevention
    // Valid bcrypt hash prevents email enumeration via response time analysis
    const DUMMY_HASH =
      '$2b$12$dummyHashToPreventTimingAttack1234567890123456789012';

    const user = await this.userService.findOne(email);

    const hashToCompare = user?.passwordHash ?? DUMMY_HASH;
    const isPasswordValid = await this.passwordService.compare(
      password,
      hashToCompare,
    );

    if (user && isPasswordValid) {
      if (!user.isActive) {
        logAuth.warn({
          event: 'login_failed',
          userId: user.id,
          context: { reason: 'account_inactive' },
        });
        return null;
      }

      const { passwordHash: _passwordHash, ...result } = user;
      return result;
    }

    return null;
  }

  login(user: { id: string; email: string }) {
    const payload = { email: user.email, sub: user.id };
    return {
      access_token: this.generateAccessToken(payload),
      refresh_token: this.generateRefreshToken(payload),
    };
  }

  generateAccessToken(payload: { email: string; sub: string }): string {
    return this.jwtService.sign(payload, {
      expiresIn: jwtConstants.accessTokenExpiry,
    });
  }

  generateRefreshToken(payload: { email: string; sub: string }): string {
    return this.jwtService.sign(payload, {
      expiresIn: jwtConstants.refreshTokenExpiry,
    });
  }

  validateRefreshToken(token: string): {
    email: string;
    sub: string;
    iat: number;
    exp: number;
  } {
    try {
      const payload: unknown = this.jwtService.verify(token, {
        secret: jwtConstants.secret,
      });

      if (
        typeof payload === 'object' &&
        payload !== null &&
        'email' in payload &&
        'sub' in payload &&
        typeof payload.email === 'string' &&
        typeof payload.sub === 'string'
      ) {
        return payload as {
          email: string;
          sub: string;
          iat: number;
          exp: number;
        };
      }

      logAuth.warn({
        event: 'token_validation_failed',
        context: { reason: 'invalid_payload' },
      });
      throw new UnauthorizedException('Invalid token payload');
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      logAuth.warn({
        event: 'token_validation_failed',
        context: { reason: 'expired_or_malformed' },
      });
      throw new UnauthorizedException('Invalid refresh token');
    }
  }

  /**
   * Generate registration token for email verification
   * Contains email and type for identification
   *
   * @param email - User's email address
   * @returns JWT token valid for 24 hours
   */
  generateRegistrationToken(email: string): string {
    return this.jwtService.sign(
      {
        email,
        type: 'email-registration',
      },
      {
        expiresIn: '24h',
      },
    );
  }

  validateRegistrationToken(token: string): string {
    try {
      const payload: unknown = this.jwtService.verify(token, {
        secret: jwtConstants.secret,
      });

      if (
        typeof payload === 'object' &&
        payload !== null &&
        'email' in payload &&
        'type' in payload &&
        typeof payload.email === 'string' &&
        payload.type === 'email-registration'
      ) {
        return payload.email;
      }

      logAuth.warn({
        event: 'token_validation_failed',
        context: { reason: 'invalid_registration_token_payload' },
      });
      throw new UnauthorizedException('Invalid registration token');
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      logAuth.warn({
        event: 'token_validation_failed',
        context: { reason: 'expired_or_malformed_registration_token' },
      });
      throw new UnauthorizedException('Invalid or expired registration token');
    }
  }
}
