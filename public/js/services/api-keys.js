import { auth } from './auth';

class ApiKeysService {
  async list() {
    return await auth.fetch('/api-keys');
  }

  async create(name) {
    return await auth.fetch('/api-keys', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    });
  }

  async revoke(id) {
    return await auth.fetch(`/api-keys/${id}/revoke`, {
      method: 'POST',
    });
  }
}

export const apiKeys = new ApiKeysService();
