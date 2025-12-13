import { z } from 'zod';

const schema = z.object({
  // server
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  ALLOWED_ORIGINS: z
    .string()
    .default('')
    .transform((val) =>
      val
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    ),

  // database
  DATABASE_URL: z.string().url(),

  // redis (optional)
  REDIS_URL: z.string().url().optional(),

  // auth - never default secrets
  JWT_SECRET: z.string().min(32),
  JWT_ACCESS_TOKEN_TTL: z.coerce.number().int().positive().default(1800),
  JWT_REFRESH_TOKEN_TTL: z.coerce.number().int().positive().default(604800),

  // throttling
  THROTTLE_TTL: z.coerce.number().int().positive().default(60000),
  THROTTLE_LIMIT: z.coerce.number().int().positive().default(100),
  THROTTLE_LOGIN_LIMIT: z.coerce.number().int().positive().default(5),
  THROTTLE_REFRESH_LIMIT: z.coerce.number().int().positive().default(10),
  API_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(60),

  // email
  EMAIL_TRANSPORT: z.enum(['smtp', 'console']).default('console'),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  SMTP_SECURE: z.stringbool().default(false),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  EMAIL_FROM: z.string().email().optional(),
  EMAIL_FROM_NAME: z.string().optional(),
  APP_URL: z.string().url().optional(),
});

export type Env = z.infer<typeof schema>;

export const env = schema.parse(process.env);

export const config = {
  server: {
    port: env.PORT,
    nodeEnv: env.NODE_ENV,
    allowedOrigins: env.ALLOWED_ORIGINS,
    isProduction: env.NODE_ENV === 'production',
    isDevelopment: env.NODE_ENV === 'development',
    isTest: env.NODE_ENV === 'test',
  },
  database: {
    url: env.DATABASE_URL,
  },
  redis: {
    url: env.REDIS_URL,
    enabled: !!env.REDIS_URL,
  },
  auth: {
    jwtSecret: env.JWT_SECRET,
    accessTokenTtl: env.JWT_ACCESS_TOKEN_TTL,
    refreshTokenTtl: env.JWT_REFRESH_TOKEN_TTL,
  },
  throttle: {
    ttl: env.THROTTLE_TTL,
    limit: env.THROTTLE_LIMIT,
    loginLimit: env.THROTTLE_LOGIN_LIMIT,
    refreshLimit: env.THROTTLE_REFRESH_LIMIT,
    apiRateLimit: env.API_RATE_LIMIT_PER_MINUTE,
  },
  email: {
    transport: env.EMAIL_TRANSPORT,
    smtp: {
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      user: env.SMTP_USER,
      pass: env.SMTP_PASS,
    },
    from: env.EMAIL_FROM,
    fromName: env.EMAIL_FROM_NAME,
    appUrl: env.APP_URL,
  },
} as const;
