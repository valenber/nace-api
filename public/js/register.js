async function register(email) {
  const response = await fetch('/auth/register', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email }),
  });

  if (!response.ok) {
    throw new Error('Registration failed');
  }

  return await response.json();
}

function setError(message) {
  const errorDiv = document.getElementById('error-message');
  errorDiv.textContent = message;
}

function displaySuccessMessage(registrationEmail) {
  const messageContainer = document.getElementById('success-message');
  const form = document.getElementById('register-form');
  const emailSpan = document.getElementById('registration-email');
  emailSpan.textContent = registrationEmail;
  form.style.display = 'none';
  messageContainer.style.display = 'block';
}

function connectRegisterForm() {
  const form = document.getElementById('register-form');
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const submitButton = form.querySelector('input[type="submit"]');
    const email = form.elements['email'].value;

    submitButton.disabled = true;

    try {
      await register(email);
      displaySuccessMessage(email);
    } catch (error) {
      console.error('Registration error:', error);
      setError('Registration failed. Please try again later.');
    } finally {
      submitButton.disabled = false;
    }
  });

  form.addEventListener('focusin', () => {
    setError('');
  });
}

document.addEventListener('DOMContentLoaded', () => {
  connectRegisterForm();
});
