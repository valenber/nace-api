async function login(email, password) {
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

function setError(message) {
  const errorDiv = document.getElementById('error-message');
  errorDiv.textContent = message;
}

function connectLoginForm() {
  const form = document.getElementById('login-form');
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const email = form.elements['email'].value;
    const password = form.elements['password'].value;

    try {
      await login(email, password);
      window.location.href = '/dashboard';
    } catch (error) {
      setError('Invalid email or password.');
    }
  });

  form.addEventListener('focusin', () => {
    setError('');
  });
}

document.addEventListener('DOMContentLoaded', () => {
  connectLoginForm();
});
