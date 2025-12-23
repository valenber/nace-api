function validatePassword(password) {
  // trim and remove control characters
  const cleanPassword = password.trim().replace(/[\0\r\n]/g, '');

  if (cleanPassword.length < 12) {
    throw new Error('Password must be at least 12 characters long.');
  }

  return cleanPassword;
}

async function savePassword(password, token) {
  const validPassword = validatePassword(password);
  const response = await fetch('/auth/set-password', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ password: validPassword, token }),
  });

  if (!response.ok) {
    // NOTE: our endpoint returns meaningful error messages
    const body = await response.json();

    throw new Error(body?.message || response.statusText);
  }

  return await response.json();
}

function setError(message) {
  const errorDiv = document.getElementById('error-message');
  errorDiv.textContent = message;
}

function getTokenFromURL() {
  const params = new URLSearchParams(window.location.search);
  return params.get('token');
}

function connectPasswordForm() {
  const token = getTokenFromURL();

  if (!token) {
    setError(
      'Missing authentication token. Please use the link provided in your email.',
    );
    return;
  }

  const form = document.getElementById('password-form');
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const password = form.elements['password'].value;

    try {
      await savePassword(password, token);
      window.location.href = '/login.html';
    } catch (error) {
      setError(
        error?.message || 'Saving password failed. Try stronger password.',
      );
    }
  });

  form.addEventListener('focusin', () => {
    setError('');
  });
}

document.addEventListener('DOMContentLoaded', () => {
  connectPasswordForm();
});
