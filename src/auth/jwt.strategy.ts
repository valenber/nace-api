import { ExtractJwt, Strategy } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable } from '@nestjs/common';
import { Request } from 'express';
import { jwtConstants, COOKIE_NAMES } from './constants';

const { ACCESS_TOKEN } = COOKIE_NAMES;

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        (request: Request): string | null => {
          const token: unknown = request?.cookies?.[ACCESS_TOKEN];
          return typeof token === 'string' ? token : null;
        },
      ]),
      ignoreExpiration: false,
      secretOrKey: jwtConstants.secret,
      algorithms: ['HS256'], // Only accept HS256 algorithm
      issuer: 'nace-api', // Verify issuer claim
      audience: 'nace-api-users', // Verify audience claim
    });
  }

  validate(payload: unknown) {
    if (
      typeof payload === 'object' &&
      payload !== null &&
      'sub' in payload &&
      'email' in payload &&
      typeof payload.sub === 'string' &&
      typeof payload.email === 'string'
    ) {
      return { id: payload.sub, email: payload.email };
    }
    return null;
  }
}
