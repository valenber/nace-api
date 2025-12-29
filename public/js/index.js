import { auth } from './services/auth';

async function redirectIfAuthenticated() {
  try {
    await auth.fetch('/auth/me');
    window.location.href = '/dashboard';
  } catch {
    // not authenticated, stay on landing page
  }
}

redirectIfAuthenticated();
