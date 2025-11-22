import { Strategy } from 'passport-local';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { securityLogger } from '../logger/logger.config';
import type { User } from '../user/user.entity';

@Injectable()
export class LocalStrategy extends PassportStrategy(Strategy) {
  constructor(private authService: AuthService) {
    super();
  }

  validate(username: string, password: string): Omit<User, 'password'> {
    const user = this.authService.validateUser(username, password);
    if (!user) {
      securityLogger.warn({
        event: 'login_failed',
        username,
        reason: 'invalid_credentials',
      });
      throw new UnauthorizedException();
    }
    return user;
  }
}
