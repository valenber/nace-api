import { auth } from './auth';

class UserManager {
  async login(email, password) {
    const response = await fetch('/auth/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email, password }),
    });

    if (!response.ok) {
      throw new Error('Login failed');
    }

    return await response.json();
  }

  async register(email) {
    const response = await fetch('/auth/register', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email }),
    });

    if (!response.ok) {
      throw new Error('Registration failed');
    }

    return await response.json();
  }

  async setPassword(password, token) {
    const response = await fetch('/auth/set-password', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ password, token }),
    });

    if (!response.ok) {
      // NOTE: our endpoint returns password validation messages
      const body = await response.json();

      throw new Error(body?.message || response.statusText);
    }

    return await response.json();
  }

  async logout() {
    try {
      await fetch('/auth/logout', { method: 'POST' });
    } finally {
      window.location.href = '/login';
    }
  }

  async fetchCurrent() {
    try {
      return await auth.fetch('/auth/me');
    } catch {
      return (window.location.href = '/login');
    }
  }
}

export const user = new UserManager();
