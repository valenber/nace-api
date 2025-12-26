class AuthService {
  refreshPromise = null;

  async fetch(url, options, skipRefresh = false) {
    const response = await fetch(url, options);

    if (response.ok) {
      return await response.json();
    }

    // repeat original request once after refreshing
    if (response.status === 401 && !skipRefresh) {
      const refreshed = await this.refreshSession();
      if (refreshed) {
        return await this.fetch(url, options, true);
      }
    }

    throw new Error(`Request failed: ${response.status}`);
  }

  async refreshSession() {
    if (this.refreshPromise) {
      return this.refreshPromise;
    }

    this.refreshPromise = this.doRefresh();
    const result = await this.refreshPromise;
    this.refreshPromise = null;
    return result;
  }

  async doRefresh() {
    try {
      const response = await fetch('/auth/refresh', { method: 'POST' });
      return response.ok;
    } catch {
      return false;
    }
  }
}

export const auth = new AuthService();
