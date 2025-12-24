import { user } from './services/user';

/** This validation just cleans up the input,
 * actual validation is done on the server */
function validatePassword(password) {
  // trim and remove control characters
  const cleanPassword = password.trim().replace(/[\0\r\n]/g, '');

  if (cleanPassword.length < 12) {
    throw new Error('Password must be at least 12 characters long.');
  }

  return cleanPassword;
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
      const clientValidatedPassword = validatePassword(password);

      await user.setPassword(clientValidatedPassword, token);
      window.location.href = '/login.html';
    } catch (error) {
      setError(error?.message || 'Saving password failed. Please try again.');
    }
  });

  form.addEventListener('focusin', () => {
    setError('');
  });
}

document.addEventListener('DOMContentLoaded', () => {
  connectPasswordForm();
});
