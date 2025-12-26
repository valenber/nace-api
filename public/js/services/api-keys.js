import { auth } from './auth';

class ApiKeysService {
  async list() {
    return await auth.fetch('/api-keys');
  }

  async create(name, keyType, allowedOrigins) {
    const body = { name };
    if (keyType) body.keyType = keyType;
    if (allowedOrigins && allowedOrigins.length > 0) {
      body.allowedOrigins = allowedOrigins;
    }

    return await auth.fetch('/api-keys', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  }

  async revoke(id) {
    return await auth.fetch(`/api-keys/${id}/revoke`, {
      method: 'POST',
    });
  }
}

export const apiKeys = new ApiKeysService();
