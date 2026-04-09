import { auth } from './auth';

class UserManager {
  constructor() {
    this.captchaSiteKey = '';
    this.captchaEnabled = false;
    this.turnstileWidgetId = null;
    this.turnstileToken = null;
  }

  async fetchCaptchaConfig() {
    try {
      const response = await fetch('/auth/captcha-config');
      const config = await response.json();
      this.captchaSiteKey = config.siteKey;
      this.captchaEnabled = config.enabled;
      return config;
    } catch (e) {
      console.error('Failed to fetch captcha config:', e);
      return { siteKey: '', enabled: false };
    }
  }

  renderTurnstile(containerId, onTokenReady) {
    if (!this.captchaEnabled || !this.captchaSiteKey) {
      if (onTokenReady) onTokenReady(null);
      return null;
    }

    // Already rendered — don't re-render and reset the token
    if (this.turnstileWidgetId !== null) {
      return this.turnstileWidgetId;
    }

    const self = this;

    this.turnstileWidgetId = turnstile.render(`#${containerId}`, {
      sitekey: this.captchaSiteKey,
      theme: 'light',
      appearance: 'interaction-only',
      callback: function(token) {
        self.turnstileToken = token;
        if (onTokenReady) onTokenReady(token);
      },
      'expired-callback': function() {
        self.turnstileToken = null;
        if (onTokenReady) onTokenReady(null);
      },
      'error-callback': function() {
        self.turnstileToken = null;
        if (onTokenReady) onTokenReady(null);
      },
    });

    return this.turnstileWidgetId;
  }

  resetTurnstile(containerId, onTokenReady) {
    if (this.turnstileWidgetId !== null) {
      try {
        turnstile.remove(this.turnstileWidgetId);
      } catch (e) {
        // Widget may not exist
      }
      this.turnstileWidgetId = null;
      this.turnstileToken = null;
    }
    this.renderTurnstile(containerId, onTokenReady);
  }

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

  async register(email, captchaToken = null) {
    const body = { email };
    if (captchaToken) {
      body.captchaToken = captchaToken;
    }

    const response = await fetch('/auth/register', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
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
