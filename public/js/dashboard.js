async function fetchCurrentUser() {
  try {
    const response = await fetch('/auth/me');

    if (!response.ok) {
      window.location.href = '/login';
      return null;
    }

    return await response.json();
  } catch (error) {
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

async function initDashboard() {
  const response = await fetchCurrentUser();
  if (response) {
    const { email } = response;
    displayUserEmail(email);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  initDashboard();
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    initDashboard();
  }
});
