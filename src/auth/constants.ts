import { config } from '../config';

export const COOKIE_NAMES = {
  ACCESS_TOKEN: 'access_token',
  REFRESH_TOKEN: 'refresh_token',
} as const;

export const jwtConstants = {
  secret: config.auth.jwtSecret,
  accessTokenExpiry: config.auth.accessTokenTtl,
  refreshTokenExpiry: config.auth.refreshTokenTtl,
};

export const cookieMaxAge = {
  accessToken: config.auth.accessTokenTtl * 1000,
  refreshToken: config.auth.refreshTokenTtl * 1000,
};
