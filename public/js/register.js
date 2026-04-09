import { user } from './services/user';

let pendingCaptchaToken = null;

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
  const submitButton = form.querySelector('input[type="submit"]');

  // Disable submit until captcha token arrives (only when captcha is enabled)
  if (user.captchaEnabled) {
    submitButton.disabled = true;
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();

    const email = form.elements['email'].value;
    submitButton.disabled = true;

    try {
      await user.register(email, pendingCaptchaToken || undefined);
      displaySuccessMessage(email);
    } catch (error) {
      if (user.captchaEnabled) {
        // Reset captcha so a fresh token is obtained before next attempt
        pendingCaptchaToken = null;
        submitButton.disabled = true;
        user.resetTurnstile('turnstile-container', handleCaptchaToken);
      } else {
        submitButton.disabled = false;
      }
      setError('Registration failed. Please try again later.');
    }
  });

  form.addEventListener('focusin', () => {
    setError('');
  });
}

function handleCaptchaToken(token) {
  const form = document.getElementById('register-form');
  const submitButton = form?.querySelector('input[type="submit"]');

  if (token) {
    pendingCaptchaToken = token;
    if (submitButton) submitButton.disabled = false;
  } else {
    pendingCaptchaToken = null;
    if (submitButton) submitButton.disabled = true;
  }
}

function renderWidget() {
  user.renderTurnstile('turnstile-container', handleCaptchaToken);
}

// Set before Turnstile script can possibly fire its onload callback.
// onTurnstileLoad (defined in register.html) will call this once Turnstile is ready.
// If Turnstile fires before fetchCaptchaConfig resolves, captchaEnabled will be false
// and renderTurnstile will bail — so we also render explicitly after config loads.
window._turnstileRenderCallback = renderWidget;

document.addEventListener('DOMContentLoaded', async () => {
  await user.fetchCaptchaConfig();
  connectRegisterForm();

  if (!user.captchaEnabled) {
    return;
  }

  // Now that captchaEnabled is true, render the widget.
  // If onTurnstileLoad already fired (Turnstile is ready), render immediately.
  // If not, onTurnstileLoad will fire later and call _turnstileRenderCallback.
  renderWidget();
});
