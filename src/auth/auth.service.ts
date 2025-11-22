import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UserService } from '../user/user.service';
import { PasswordService } from './password.service';
import { jwtConstants } from './constants';
import { securityLogger } from '../logger/logger.config';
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
    const user = await this.userService.findOne(email);
    if (
      user &&
      (await this.passwordService.compare(password, user.passwordHash))
    ) {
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

      securityLogger.warn({
        event: 'token_validation_failed',
        reason: 'invalid_payload',
      });
      throw new UnauthorizedException('Invalid token payload');
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      securityLogger.warn({
        event: 'token_validation_failed',
        reason: 'expired_or_malformed',
      });
      throw new UnauthorizedException('Invalid refresh token');
    }
  }
}
