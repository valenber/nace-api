// Cookie names
export const COOKIE_NAMES = {
  ACCESS_TOKEN: 'access_token',
  REFRESH_TOKEN: 'refresh_token',
} as const;

// Token time-to-live base values (in seconds for JWT)
export const TOKEN_TTL = {
  ACCESS_TOKEN_SECONDS: parseInt(
    process.env.JWT_ACCESS_TOKEN_TTL ?? '1800',
    10,
  ), // Default: 30 minutes
  REFRESH_TOKEN_SECONDS: parseInt(
    process.env.JWT_REFRESH_TOKEN_TTL ?? '604800',
    10,
  ), // Default: 7 days
};

export const jwtConstants = {
  secret: process.env.JWT_SECRET ?? 'DO_NOT_USE_THIS_VALUE_IN_PRODUCTION',
  accessTokenExpiry: TOKEN_TTL.ACCESS_TOKEN_SECONDS,
  refreshTokenExpiry: TOKEN_TTL.REFRESH_TOKEN_SECONDS,
};

// Cookie maxAge in milliseconds (converted from seconds)
export const cookieMaxAge = {
  accessToken: TOKEN_TTL.ACCESS_TOKEN_SECONDS * 1000,
  refreshToken: TOKEN_TTL.REFRESH_TOKEN_SECONDS * 1000,
};
