/* eslint-disable @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call --
 * e2e tests assert on untyped response bodies */
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import cookieParser from 'cookie-parser';
import type { StartedTestContainer } from 'testcontainers';
import { AppModule } from './../src/app.module';
import { COOKIE_NAMES } from './../src/auth/constants';
import { NaceService } from './../src/nace/nace.service';
import { seedTestData, cleanupTestData } from './setup/seed-test-data';
import { startRedisContainer } from './setup/redis-container';
import { TEST_USER } from './fixtures/test-users';

const mockNaceService = {
  searchSimilar: () =>
    Promise.resolve([
      {
        code: '62.01',
        level: 'class',
        labels: { en: 'Computer programming activities' },
        similarity: 0.85,
      },
    ]),
};

const { ACCESS_TOKEN } = COOKIE_NAMES;

describe('ApiKeysController (e2e)', () => {
  let app: INestApplication<App>;
  let accessTokenCookie: string;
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
    })
      .overrideProvider(NaceService)
      .useValue(mockNaceService)
      .compile();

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

    // login to get access token
    const loginRes = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: TEST_USER.email, password: TEST_USER.password });

    const cookies: unknown = loginRes.headers['set-cookie'];
    const cookieArray = Array.isArray(cookies) ? cookies : [cookies];

    const foundCookie = cookieArray.find(
      (cookie): cookie is string =>
        typeof cookie === 'string' && cookie.startsWith(`${ACCESS_TOKEN}=`),
    );

    if (!foundCookie) {
      throw new Error('Access token cookie not found');
    }

    accessTokenCookie = foundCookie;
  });

  afterEach(async () => {
    await app.close();
  });

  describe('API key lifecycle: create → list → use → revoke → list → use again', () => {
    it('should manage API keys through full lifecycle', async () => {
      const server = app.getHttpServer();

      // 1. create API key
      const createRes = await request(server)
        .post('/api-keys')
        .set('Cookie', accessTokenCookie)
        .send({ name: 'Test Key' })
        .expect(201);

      expect(createRes.body.id).toBeDefined();
      expect(createRes.body.key).toMatch(/^nace_sk_[0-9a-f]{32}$/);
      expect(createRes.body.name).toBe('Test Key');
      expect(createRes.body.keyHint).toMatch(/^nace_sk_\*\*\*\*[0-9a-f]{4}$/);
      expect(createRes.body.createdAt).toBeDefined();

      const keyId = createRes.body.id;
      const fullKey = createRes.body.key;

      // 2. list keys - should contain the created key
      const listRes = await request(server)
        .get('/api-keys')
        .set('Cookie', accessTokenCookie)
        .expect(200);

      expect(Array.isArray(listRes.body)).toBe(true);
      const createdKey = listRes.body.find(
        (k: { id: string }) => k.id === keyId,
      );
      expect(createdKey).toBeDefined();
      expect(createdKey.name).toBe('Test Key');
      expect(createdKey.revokedAt).toBeNull();
      // full key should NOT be returned in list
      expect(createdKey.key).toBeUndefined();

      // 3. use the key - should work
      await request(server)
        .post('/classify')
        .set('Authorization', `Bearer ${fullKey}`)
        .send({ text: 'software development company' })
        .expect(200);

      // 4. revoke the key
      const revokeRes = await request(server)
        .post(`/api-keys/${keyId}/revoke`)
        .set('Cookie', accessTokenCookie)
        .expect(200);

      expect(revokeRes.body.id).toBe(keyId);
      expect(revokeRes.body.revokedAt).toBeDefined();

      // 5. list keys - should show revoked key
      const listAfterRevokeRes = await request(server)
        .get('/api-keys')
        .set('Cookie', accessTokenCookie)
        .expect(200);

      const revokedKey = listAfterRevokeRes.body.find(
        (k: { id: string }) => k.id === keyId,
      );
      expect(revokedKey).toBeDefined();
      expect(revokedKey.revokedAt).not.toBeNull();

      // 6. use revoked key - should fail
      await request(server)
        .post('/classify')
        .set('Authorization', `Bearer ${fullKey}`)
        .send({ text: 'software development company' })
        .expect(401);
    });
  });

  describe('authentication requirements', () => {
    it('should reject unauthenticated requests to create', () => {
      return request(app.getHttpServer())
        .post('/api-keys')
        .send({ name: 'Test' })
        .expect(401);
    });

    it('should reject unauthenticated requests to list', () => {
      return request(app.getHttpServer()).get('/api-keys').expect(401);
    });

    it('should reject unauthenticated requests to revoke', () => {
      return request(app.getHttpServer())
        .post('/api-keys/some-id/revoke')
        .expect(401);
    });
  });

  describe('validation', () => {
    it('should reject empty name', () => {
      return request(app.getHttpServer())
        .post('/api-keys')
        .set('Cookie', accessTokenCookie)
        .send({ name: '' })
        .expect(400);
    });

    it('should reject missing name', () => {
      return request(app.getHttpServer())
        .post('/api-keys')
        .set('Cookie', accessTokenCookie)
        .send({})
        .expect(400);
    });

    it('should reject name over 100 characters', () => {
      return request(app.getHttpServer())
        .post('/api-keys')
        .set('Cookie', accessTokenCookie)
        .send({ name: 'a'.repeat(101) })
        .expect(400);
    });
  });

  describe('revoke non-existent key', () => {
    it('should return 404 for non-existent key', () => {
      return request(app.getHttpServer())
        .post('/api-keys/00000000-0000-0000-0000-000000000000/revoke')
        .set('Cookie', accessTokenCookie)
        .expect(404);
    });
  });

  describe('public keys with origin validation', () => {
    it('should create a public key with allowed origins', async () => {
      const server = app.getHttpServer();

      const createRes = await request(server)
        .post('/api-keys')
        .set('Cookie', accessTokenCookie)
        .send({
          name: 'Frontend Public Key',
          keyType: 'public',
          allowedOrigins: ['https://example.com', 'https://app.example.com'],
        })
        .expect(201);

      expect(createRes.body.id).toBeDefined();
      expect(createRes.body.key).toMatch(/^nace_pk_[0-9a-f]{32}$/);
      expect(createRes.body.name).toBe('Frontend Public Key');
      expect(createRes.body.keyType).toBe('public');
      expect(createRes.body.allowedOrigins).toEqual([
        'https://example.com',
        'https://app.example.com',
      ]);
    });

    it('should allow public key usage with valid origin', async () => {
      const server = app.getHttpServer();

      // Create public key
      const createRes = await request(server)
        .post('/api-keys')
        .set('Cookie', accessTokenCookie)
        .send({
          name: 'Frontend Public Key',
          keyType: 'public',
          allowedOrigins: ['https://example.com'],
        })
        .expect(201);

      const publicKey = createRes.body.key;

      // Use public key with valid origin
      await request(server)
        .post('/classify')
        .set('Authorization', `Bearer ${publicKey}`)
        .set('Origin', 'https://example.com')
        .send({ text: 'software development company' })
        .expect(200);
    });

    it('should reject public key usage without origin header', async () => {
      const server = app.getHttpServer();

      // Create public key
      const createRes = await request(server)
        .post('/api-keys')
        .set('Cookie', accessTokenCookie)
        .send({
          name: 'Frontend Public Key',
          keyType: 'public',
          allowedOrigins: ['https://example.com'],
        })
        .expect(201);

      const publicKey = createRes.body.key;

      // Use public key without origin header
      await request(server)
        .post('/classify')
        .set('Authorization', `Bearer ${publicKey}`)
        .send({ text: 'software development company' })
        .expect(401);
    });

    it('should reject public key usage with invalid origin', async () => {
      const server = app.getHttpServer();

      // Create public key
      const createRes = await request(server)
        .post('/api-keys')
        .set('Cookie', accessTokenCookie)
        .send({
          name: 'Frontend Public Key',
          keyType: 'public',
          allowedOrigins: ['https://example.com'],
        })
        .expect(201);

      const publicKey = createRes.body.key;

      // Use public key with invalid origin
      await request(server)
        .post('/classify')
        .set('Authorization', `Bearer ${publicKey}`)
        .set('Origin', 'https://evil.com')
        .send({ text: 'software development company' })
        .expect(401);
    });

    it('should support wildcard subdomain matching', async () => {
      const server = app.getHttpServer();

      // Create public key with wildcard
      const createRes = await request(server)
        .post('/api-keys')
        .set('Cookie', accessTokenCookie)
        .send({
          name: 'Frontend Public Key',
          keyType: 'public',
          allowedOrigins: ['https://*.example.com'],
        })
        .expect(201);

      const publicKey = createRes.body.key;

      // Test various subdomains
      await request(server)
        .post('/classify')
        .set('Authorization', `Bearer ${publicKey}`)
        .set('Origin', 'https://app.example.com')
        .send({ text: 'software development company' })
        .expect(200);

      await request(server)
        .post('/classify')
        .set('Authorization', `Bearer ${publicKey}`)
        .set('Origin', 'https://admin.example.com')
        .send({ text: 'software development company' })
        .expect(200);

      // Should reject non-matching origins
      await request(server)
        .post('/classify')
        .set('Authorization', `Bearer ${publicKey}`)
        .set('Origin', 'https://example.com')
        .send({ text: 'software development company' })
        .expect(401);

      await request(server)
        .post('/classify')
        .set('Authorization', `Bearer ${publicKey}`)
        .set('Origin', 'https://evil.com')
        .send({ text: 'software development company' })
        .expect(401);
    });

    it('should reject creating public key without allowed origins', async () => {
      const server = app.getHttpServer();

      await request(server)
        .post('/api-keys')
        .set('Cookie', accessTokenCookie)
        .send({
          name: 'Invalid Public Key',
          keyType: 'public',
        })
        .expect(400);
    });

    it('should reject creating public key with empty allowed origins array', async () => {
      const server = app.getHttpServer();

      await request(server)
        .post('/api-keys')
        .set('Cookie', accessTokenCookie)
        .send({
          name: 'Invalid Public Key',
          keyType: 'public',
          allowedOrigins: [],
        })
        .expect(400);
    });

    it('should list public keys with their allowed origins and full key', async () => {
      const server = app.getHttpServer();

      // Create a public key
      const createRes = await request(server)
        .post('/api-keys')
        .set('Cookie', accessTokenCookie)
        .send({
          name: 'Frontend Public Key',
          keyType: 'public',
          allowedOrigins: ['https://example.com'],
        })
        .expect(201);

      const keyId = createRes.body.id;
      const fullKey = createRes.body.key;

      // List keys
      const listRes = await request(server)
        .get('/api-keys')
        .set('Cookie', accessTokenCookie)
        .expect(200);

      const publicKey = listRes.body.find(
        (k: { id: string }) => k.id === keyId,
      );
      expect(publicKey).toBeDefined();
      expect(publicKey.keyType).toBe('public');
      expect(publicKey.allowedOrigins).toEqual(['https://example.com']);
      expect(publicKey.key).toBe(fullKey); // Public keys show full key in list
    });

    it('should allow secret keys to work without origin header', async () => {
      const server = app.getHttpServer();

      // Create secret key (default)
      const createRes = await request(server)
        .post('/api-keys')
        .set('Cookie', accessTokenCookie)
        .send({
          name: 'Backend Secret Key',
        })
        .expect(201);

      const secretKey = createRes.body.key;
      expect(createRes.body.keyType).toBe('secret');

      // Use secret key without origin header (should work)
      await request(server)
        .post('/classify')
        .set('Authorization', `Bearer ${secretKey}`)
        .send({ text: 'software development company' })
        .expect(200);
    });
  });
});
