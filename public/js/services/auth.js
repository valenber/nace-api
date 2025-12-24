class AuthService {
  // NOTE: recursive call to try to refresh expired token once
  async fetch(url, options, skipRefresh = false) {
    const response = await fetch(url, options);

    if (response.ok) {
      return await response.json();
    }

    if (response.status === 401 && !skipRefresh) {
      const refreshed = await this.refreshSession();
      if (refreshed) {
        return await this.fetch(url, options, true);
      }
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
}

export const auth = new AuthService();
