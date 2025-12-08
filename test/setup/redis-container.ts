import { GenericContainer, StartedTestContainer } from 'testcontainers';

export async function startRedisContainer(): Promise<StartedTestContainer> {
  const container = await new GenericContainer('redis:7-alpine')
    .withExposedPorts(6379)
    .start();

  process.env.REDIS_URL = `redis://localhost:${container.getMappedPort(6379)}`;

  return container;
}
