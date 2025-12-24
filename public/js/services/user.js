class UserManager {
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

  async fetchCurrent(skipRefresh = false) {
    try {
      const response = await fetch('/auth/me');

      if (response.ok) {
        return await response.json();
      }

      if (response.status === 401 && !skipRefresh) {
        const refreshed = await this.refreshSession();
        if (refreshed) {
          return fetchCurrentUser(true);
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
