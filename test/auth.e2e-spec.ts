import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import cookieParser from 'cookie-parser';
import { AppModule } from './../src/app.module';
import { COOKIE_NAMES } from './../src/auth/constants';
import { seedTestData } from './setup/seed-test-data';
import { TEST_USER, INACTIVE_TEST_USER } from './fixtures/test-users';

const { ACCESS_TOKEN, REFRESH_TOKEN } = COOKIE_NAMES;

describe('AuthController (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    // Seed test user before all tests
    await seedTestData();
  });

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.use(cookieParser());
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

  describe('Rate Limiting', () => {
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
