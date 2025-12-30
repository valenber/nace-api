/* eslint-disable @typescript-eslint/no-unsafe-member-access --
 * we assert on the responses of the endpoints there is not point typing them */
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import cookieParser from 'cookie-parser';
import type { StartedTestContainer } from 'testcontainers';
import { AppModule } from './../src/app.module';
import { COOKIE_NAMES } from './../src/auth/constants';
import { seedTestData, cleanupTestData } from './setup/seed-test-data';
import { startRedisContainer } from './setup/redis-container';
import { TEST_USER, INACTIVE_TEST_USER } from './fixtures/test-users';
import { AuthService } from './../src/auth/auth.service';
import { JwtService } from '@nestjs/jwt';
import { UserService } from './../src/user/user.service';

const { ACCESS_TOKEN, REFRESH_TOKEN } = COOKIE_NAMES;

describe('AuthController (e2e)', () => {
  let app: INestApplication<App>;
  let redisContainer: StartedTestContainer;

  beforeAll(async () => {
    redisContainer = await startRedisContainer();
    await cleanupTestData();
    await seedTestData();
  }, 30000);

  afterAll(async () => {
    await cleanupTestData();
    await redisContainer.stop();
  });

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  describe('/auth/login (POST)', () => {
    it('should set cookies and return success message when credentials are valid', () => {
      return request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: TEST_USER.email, password: TEST_USER.password })
        .expect(200)
        .expect((res) => {
          expect(res.body).toEqual({ message: 'Login successful' });
          expect(res.headers['set-cookie']).toBeDefined();
          expect(res.headers['set-cookie'].length).toBe(2);
          expect(res.headers['set-cookie'][0]).toContain(ACCESS_TOKEN);
          expect(res.headers['set-cookie'][1]).toContain(REFRESH_TOKEN);
        });
    });

    it('should return 401 when password is invalid', () => {
      return request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: TEST_USER.email, password: 'wrongpassword' })
        .expect(401);
    });

    it('should return 401 when email is invalid', () => {
      return request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'invalid@example.com', password: TEST_USER.password })
        .expect(401);
    });

    it('should return 401 when credentials are missing', () => {
      return request(app.getHttpServer())
        .post('/auth/login')
        .send({})
        .expect(401);
    });

    it('should return 401 when email is missing', () => {
      return request(app.getHttpServer())
        .post('/auth/login')
        .send({ password: TEST_USER.password })
        .expect(401);
    });

    it('should return 401 when password is missing', () => {
      return request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: TEST_USER.email })
        .expect(401);
    });

    it('should return 401 when account is inactive', () => {
      return request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: INACTIVE_TEST_USER.email,
          password: INACTIVE_TEST_USER.password,
        })
        .expect(401);
    });
  });

  describe('/auth/refresh (POST)', () => {
    it('should refresh tokens when valid refresh token is provided', async () => {
      // First login to get tokens
      const loginRes = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: TEST_USER.email, password: TEST_USER.password });

      const cookies: unknown = loginRes.headers['set-cookie'];
      const cookieArray = Array.isArray(cookies) ? cookies : [cookies];

      // Extract refresh token cookie
      const refreshTokenCookie = cookieArray.find(
        (cookie): cookie is string =>
          typeof cookie === 'string' && cookie.startsWith(`${REFRESH_TOKEN}=`),
      );

      if (!refreshTokenCookie) {
        throw new Error('Refresh token cookie not found');
      }

      // Use refresh token to get new tokens
      return request(app.getHttpServer())
        .post('/auth/refresh')
        .set('Cookie', refreshTokenCookie)
        .expect(200)
        .expect((res) => {
          expect(res.body).toEqual({ message: 'Tokens refreshed' });
          expect(res.headers['set-cookie']).toBeDefined();
          expect(res.headers['set-cookie'].length).toBe(2);
        });
    });

    it('should return 401 when refresh token is missing', () => {
      return request(app.getHttpServer())
        .post('/auth/refresh')
        .expect(401)
        .expect((res) => {
          const body: unknown = res.body;
          if (
            typeof body === 'object' &&
            body !== null &&
            'message' in body &&
            typeof (body as { message: unknown }).message === 'string'
          ) {
            expect((body as { message: string }).message).toBe(
              'Refresh token not found',
            );
          } else {
            throw new Error('Unexpected response body structure');
          }
        });
    });

    it('should return 401 when refresh token is invalid', () => {
      return request(app.getHttpServer())
        .post('/auth/refresh')
        .set('Cookie', `${REFRESH_TOKEN}=invalid_token`)
        .expect(401);
    });

    it('should return 401 when user account is inactive', async () => {
      // Get the AuthService and UserService from the app
      const authService = app.get(AuthService);
      const userService = app.get(UserService);

      // Find the inactive user from the database
      const inactiveUser = await userService.findOne(INACTIVE_TEST_USER.email);

      if (!inactiveUser) {
        throw new Error('Inactive test user not found in database');
      }

      // Create a valid refresh token for the inactive user
      const inactiveUserToken = authService.generateRefreshToken({
        email: inactiveUser.email,
        sub: inactiveUser.id,
      });

      // Try to refresh with the inactive user's token
      return request(app.getHttpServer())
        .post('/auth/refresh')
        .set('Cookie', `${REFRESH_TOKEN}=${inactiveUserToken}`)
        .expect(401)
        .expect((res) => {
          const body: unknown = res.body;
          if (
            typeof body === 'object' &&
            body !== null &&
            'message' in body &&
            typeof (body as { message: unknown }).message === 'string'
          ) {
            expect((body as { message: string }).message).toBe(
              'Account is inactive',
            );
          } else {
            throw new Error('Unexpected response body structure');
          }
        });
    });

    it('should return 401 when user does not exist', async () => {
      // Create a valid token for a non-existent user
      const authService = app.get(AuthService);
      const nonExistentUserToken = authService.generateRefreshToken({
        email: 'nonexistent@example.com',
        sub: '00000000-0000-0000-0000-000000000000', // Non-existent UUID
      });

      // Try to refresh with the non-existent user's token
      return request(app.getHttpServer())
        .post('/auth/refresh')
        .set('Cookie', `${REFRESH_TOKEN}=${nonExistentUserToken}`)
        .expect(401)
        .expect((res) => {
          const body: unknown = res.body;
          if (
            typeof body === 'object' &&
            body !== null &&
            'message' in body &&
            typeof (body as { message: unknown }).message === 'string'
          ) {
            expect((body as { message: string }).message).toBe(
              'Invalid refresh token',
            );
          } else {
            throw new Error('Unexpected response body structure');
          }
        });
    });
  });

  describe('/auth/logout (POST)', () => {
    it('should clear cookies and return success message', async () => {
      // First login to get tokens
      const loginRes = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: TEST_USER.email, password: TEST_USER.password });

      const cookies: unknown = loginRes.headers['set-cookie'];
      const cookieArray = Array.isArray(cookies) ? cookies : [cookies];

      // Extract access token cookie
      const accessTokenCookie = cookieArray.find(
        (cookie): cookie is string =>
          typeof cookie === 'string' && cookie.startsWith(`${ACCESS_TOKEN}=`),
      );

      if (!accessTokenCookie) {
        throw new Error('Access token cookie not found');
      }

      // Logout
      return request(app.getHttpServer())
        .post('/auth/logout')
        .set('Cookie', accessTokenCookie)
        .expect(200)
        .expect((res) => {
          expect(res.body).toEqual({ message: 'Logout successful' });
          expect(res.headers['set-cookie']).toBeDefined();
          expect(res.headers['set-cookie'][0]).toContain('access_token=;');
          expect(res.headers['set-cookie'][1]).toContain('refresh_token=;');
        });
    });

    it('should return 401 when access token is missing', () => {
      return request(app.getHttpServer()).post('/auth/logout').expect(401);
    });
  });

  describe('/auth/set-password (POST)', () => {
    it('should create account with valid token and strong password', async () => {
      const authService = app.get(AuthService);
      const email = `test-${Date.now()}@example.com`;
      const token = authService.generateRegistrationToken(email);
      const password = 'very-strong-password-12345';

      const res = await request(app.getHttpServer())
        .post('/auth/set-password')
        .send({ token, password })
        .expect(200);

      expect(res.body).toEqual({ message: 'Account created successfully' });

      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email, password })
        .expect(200);
    });

    it('should return 401 for invalid token', () => {
      return request(app.getHttpServer())
        .post('/auth/set-password')
        .send({ token: 'invalid-token', password: 'strong-password-123' })
        .expect(401)
        .expect((res) =>
          expect(res.body.message).toBe(
            'Invalid or expired registration token',
          ),
        );
    });

    it('should return 401 for expired token', async () => {
      const jwtService = app.get(JwtService);
      const email = `expired-${Date.now()}@example.com`;
      const expiredToken = jwtService.sign(
        { email, type: 'email-registration' },
        { expiresIn: '0s' },
      );

      await new Promise((resolve) => setTimeout(resolve, 100));

      return request(app.getHttpServer())
        .post('/auth/set-password')
        .send({ token: expiredToken, password: 'strong-password-123' })
        .expect(401);
    });

    it('should return 401 if user already exists', async () => {
      const authService = app.get(AuthService);
      const token = authService.generateRegistrationToken(TEST_USER.email);

      return request(app.getHttpServer())
        .post('/auth/set-password')
        .send({ token, password: 'strong-password-123' })
        .expect(401)
        .expect((res) =>
          expect(res.body.message).toBe(
            'Invalid or expired registration token',
          ),
        );
    });

    it('should return 400 for compromised password', async () => {
      const authService = app.get(AuthService);
      const email = `breach-${Date.now()}@example.com`;
      const token = authService.generateRegistrationToken(email);

      return request(app.getHttpServer())
        .post('/auth/set-password')
        .send({ token, password: 'password123456' })
        .expect(400)
        .expect((res) =>
          expect(res.body.message).toContain('leaked in a data breach'),
        );
    });

    it('should return 400 for password too short', async () => {
      const authService = app.get(AuthService);
      const email = `short-${Date.now()}@example.com`;
      const token = authService.generateRegistrationToken(email);

      return request(app.getHttpServer())
        .post('/auth/set-password')
        .send({ token, password: 'short' })
        .expect(400)
        .expect((res) =>
          expect(res.body.message).toContain(
            'Password must be at least 12 characters',
          ),
        );
    });

    it('should return 400 for password too long', async () => {
      const authService = app.get(AuthService);
      const email = `long-${Date.now()}@example.com`;
      const token = authService.generateRegistrationToken(email);
      const longPassword = 'a'.repeat(129);

      return request(app.getHttpServer())
        .post('/auth/set-password')
        .send({ token, password: longPassword })
        .expect(400)
        .expect((res) =>
          expect(res.body.message).toContain('Password is too long'),
        );
    });

    it('should return 400 for missing token field', () => {
      return request(app.getHttpServer())
        .post('/auth/set-password')
        .send({ password: 'strong-password-123' })
        .expect(400)
        .expect((res) =>
          expect(res.body.message).toContain('Token must be a string'),
        );
    });

    it('should return 400 for missing password field', async () => {
      const authService = app.get(AuthService);
      const email = `missing-${Date.now()}@example.com`;
      const token = authService.generateRegistrationToken(email);

      return request(app.getHttpServer())
        .post('/auth/set-password')
        .send({ token })
        .expect(400);
    });

    it('should return 429 after rate limit exceeded', async () => {
      const server = app.getHttpServer();

      // Make 3 failed attempts (invalid tokens - should all return 401)
      for (let i = 0; i < 3; i++) {
        await request(server)
          .post('/auth/set-password')
          .send({ token: 'invalid-token', password: 'test-password-123' });
      }

      // 4th attempt should be rate limited (even with valid token)
      const authService = app.get(AuthService);
      const email = `ratelimit-test-${Date.now()}@example.com`;
      const validToken = authService.generateRegistrationToken(email);

      return request(server)
        .post('/auth/set-password')
        .send({ token: validToken, password: 'test-password-final-123' })
        .expect(429);
    });
  });

  describe('Rate Limiting', () => {
    it('should block register after 3 attempts for same email', async () => {
      const server = app.getHttpServer();
      const email = `ratelimit-${Date.now()}@example.com`;

      // Make 3 register attempts with same email (should all go through)
      for (let i = 0; i < 3; i++) {
        await request(server).post('/auth/register').send({ email });
      }

      // 4th attempt should be rate limited
      return request(server).post('/auth/register').send({ email }).expect(429);
    });

    it('should block login after 5 attempts', async () => {
      const server = app.getHttpServer();

      // Make 5 login attempts (should all go through)
      for (let i = 0; i < 5; i++) {
        await request(server)
          .post('/auth/login')
          .send({ email: TEST_USER.email, password: 'wrongpassword' });
      }

      // 6th attempt should be rate limited
      return request(server)
        .post('/auth/login')
        .send({ email: TEST_USER.email, password: 'wrongpassword' })
        .expect(429);
    });

    it('should block refresh after 10 attempts', async () => {
      const server = app.getHttpServer();

      // Make 10 refresh attempts (should all go through)
      for (let i = 0; i < 10; i++) {
        await request(server).post('/auth/refresh').send({});
      }

      // 11th attempt should be rate limited
      return request(server).post('/auth/refresh').send({}).expect(429);
    });
  });
});
