import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UserService } from '../user/user.service';
import { jwtConstants } from './constants';
import { securityLogger } from '../logger/logger.config';

@Injectable()
export class AuthService {
  constructor(
    private userService: UserService,
    private jwtService: JwtService,
  ) {}

  validateUser(
    username: string,
    password: string,
  ): { id: number; username: string } | null {
    const user = this.userService.findOne(username);
    if (user && user.password === password) {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { password: _password, ...result } = user;
      return result;
    }
    return null;
  }

  login(user: { id: number; username: string }) {
    const payload = { username: user.username, sub: user.id };
    return {
      access_token: this.generateAccessToken(payload),
      refresh_token: this.generateRefreshToken(payload),
    };
  }

  generateAccessToken(payload: { username: string; sub: number }): string {
    return this.jwtService.sign(payload, {
      expiresIn: jwtConstants.accessTokenExpiry,
    });
  }

  generateRefreshToken(payload: { username: string; sub: number }): string {
    return this.jwtService.sign(payload, {
      expiresIn: jwtConstants.refreshTokenExpiry,
    });
  }

  validateRefreshToken(token: string): {
    username: string;
    sub: number;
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
        'username' in payload &&
        'sub' in payload &&
        typeof payload.username === 'string' &&
        typeof payload.sub === 'number'
      ) {
        return payload as {
          username: string;
          sub: number;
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
