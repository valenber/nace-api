import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';

describe('AuthController (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  describe('/auth/login (POST)', () => {
    it('should return user object when credentials are valid', () => {
      return request(app.getHttpServer())
        .post('/auth/login')
        .send({ username: 'john', password: 'changeme' })
        .expect(200)
        .expect((res) => {
          expect(res.body).toHaveProperty('id');
          expect(res.body).toHaveProperty('username', 'john');
          expect(res.body).not.toHaveProperty('password');
        });
    });

    it('should return 401 when password is invalid', () => {
      return request(app.getHttpServer())
        .post('/auth/login')
        .send({ username: 'john', password: 'wrongpassword' })
        .expect(401);
    });

    it('should return 401 when username is invalid', () => {
      return request(app.getHttpServer())
        .post('/auth/login')
        .send({ username: 'invaliduser', password: 'changeme' })
        .expect(401);
    });

    it('should return 401 when credentials are missing', () => {
      return request(app.getHttpServer())
        .post('/auth/login')
        .send({})
        .expect(401);
    });

    it('should return 401 when username is missing', () => {
      return request(app.getHttpServer())
        .post('/auth/login')
        .send({ password: 'changeme' })
        .expect(401);
    });

    it('should return 401 when password is missing', () => {
      return request(app.getHttpServer())
        .post('/auth/login')
        .send({ username: 'john' })
        .expect(401);
    });
  });
});
