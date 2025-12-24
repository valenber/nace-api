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

  async refreshSession() {
    try {
      const response = await fetch('/auth/refresh', { method: 'POST' });
      return response.ok;
    } catch {
      return false;
    }
  }

  // NOTE: the recursive call is to try to refresh expired token once
  async fetchCurrent(skipRefresh = false) {
    try {
      const response = await fetch('/auth/me');

      if (response.ok) {
        return await response.json();
      }

      if (response.status === 401 && !skipRefresh) {
        const refreshed = await this.refreshSession();
        if (refreshed) {
          return this.fetchCurrent(true);
        }
      }

      window.location.href = '/login';
      return null;
    } catch {
      window.location.href = '/login';
      return null;
    }
  }
}

export const user = new UserManager();
