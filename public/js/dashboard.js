async function refreshSession() {
  try {
    const response = await fetch('/auth/refresh', { method: 'POST' });
    return response.ok;
  } catch {
    return false;
  }
}

async function logout() {
  try {
    await fetch('/auth/logout', { method: 'POST' });
  } finally {
    window.location.href = '/login';
  }
}

async function fetchCurrentUser(skipRefresh = false) {
  try {
    const response = await fetch('/auth/me');

    if (response.ok) {
      return await response.json();
    }

    if (response.status === 401 && !skipRefresh) {
      const refreshed = await refreshSession();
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

function displayUserEmail(email) {
  const element = document.getElementById('user-email');
  if (element) {
    element.textContent = email;
  }
}

async function refreshUserState() {
  const response = await fetchCurrentUser();
  if (response) {
    const { email } = response;
    displayUserEmail(email);
  }
}

function initDashboard() {
  document.getElementById('logout-btn').addEventListener('click', logout);

  refreshUserState();
}

document.addEventListener('DOMContentLoaded', () => {
  initDashboard();
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    refreshUserState();
  }
});
