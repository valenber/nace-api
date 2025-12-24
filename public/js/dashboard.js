import { user } from './services/user';

function displayUserEmail(email) {
  const element = document.getElementById('user-email');
  if (element) {
    element.textContent = email;
  }
}

async function refreshUserState() {
  const response = await user.fetchCurrent();
  if (response) {
    const { email } = response;
    displayUserEmail(email);
  }
}

function initDashboard() {
  document.getElementById('logout-btn').addEventListener('click', user.logout);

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
