import { user, apiKeys } from './services/index';
import { classify } from './services/classify.js';

let keyToRevoke = null;

function displayUserEmail(email) {
  const element = document.getElementById('user-email');
  if (element) {
    element.textContent = email;
  }
}

async function refreshUserState() {
  const response = await user.fetchCurrent();
  if (!response) {
    window.location.href = '/login';
    return;
  }
  displayUserEmail(response.email);
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/'/g, '&#39;')
    .replace(/"/g, '&quot;');
}

function formatDate(isoString) {
  return new Date(isoString).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function renderKeyRow(key, isRevoked = false) {
  const safeName = escapeHtml(key.name);
  const safeHint = escapeHtml(key.keyHint);
  const dateText = isRevoked
    ? `Revoked ${formatDate(key.revokedAt)}`
    : `Created ${formatDate(key.createdAt)}`;

  const isPublic = key.keyType === 'public';
  const hasFullKey = isPublic && key.key;

  let keyDisplay = `<code class="api-key-hint body-sm">${safeHint}</code>`;

  if (hasFullKey) {
    const safeKey = escapeHtml(key.key);
    keyDisplay = `
      <div class="public-key-display">
        <code class="api-key-full body-sm">${safeKey}</code>
        <button type="button" class="btn-icon copy-public-key-btn" data-key="${safeKey}" title="Copy key" aria-label="Copy key to clipboard">
          📋
        </button>
      </div>
    `;
  }

  let originsDisplay = '';
  if (isPublic && key.allowedOrigins && key.allowedOrigins.length > 0) {
    const originsList = key.allowedOrigins.map(o => escapeHtml(o)).join(', ');
    originsDisplay = `<span class="api-key-origins body-sm">Origins: ${originsList}</span>`;
  }

  return `
    <div class="api-key-row ${isPublic ? 'public-key' : ''}" data-key-id="${key.id}">
      <div class="api-key-info">
        <span class="api-key-name">${safeName}${isPublic ? ' <span class="key-type-badge">Public</span>' : ''}</span>
        ${keyDisplay}
        ${originsDisplay}
        <span class="api-key-date body-sm">${dateText}</span>
      </div>
      ${
        !isRevoked
          ? `
        <div class="api-key-actions">
          <button class="btn-tertiary revoke-btn" data-key-id="${key.id}" data-key-name="${safeName}">
            Revoke
          </button>
        </div>
      `
          : ''
      }
    </div>
  `;
}

async function renderApiKeysList() {
  const listContainer = document.getElementById('api-keys-list');

  try {
    const keys = await apiKeys.list();

    if (!keys || keys.length === 0) {
      listContainer.innerHTML = `
        <p class="body api-keys-empty">No API keys yet. Create one to get started.</p>
      `;
      return;
    }

    const activeKeys = keys
      .filter((k) => !k.revokedAt)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const revokedKeys = keys
      .filter((k) => k.revokedAt)
      .sort((a, b) => new Date(b.revokedAt) - new Date(a.revokedAt));

    let html = activeKeys.map((k) => renderKeyRow(k, false)).join('');

    if (revokedKeys.length > 0) {
      html += `
        <div class="revoked-keys-section">
          <h4>REVOKED KEYS</h4>
          ${revokedKeys.map((k) => renderKeyRow(k, true)).join('')}
        </div>
      `;
    }

    if (activeKeys.length === 0 && revokedKeys.length > 0) {
      html =
        `<p class="body api-keys-empty">No active API keys.</p>` +
        `<div class="revoked-keys-section">
          <h4>Revoked Keys</h4>
          ${revokedKeys.map((k) => renderKeyRow(k, true)).join('')}
        </div>`;
    }

    listContainer.innerHTML = html;
  } catch (error) {
    listContainer.innerHTML = `
      <p class="error-text api-keys-error">
        Failed to load API keys. Please refresh the page.
      </p>
    `;
    console.error('Failed to load API keys:', error);
  }
}

function openCreateDialog() {
  const dialog = document.getElementById('create-key-dialog');
  document.getElementById('key-name').value = '';
  document.getElementById('create-key-error').textContent = '';
  document.getElementById('allowed-origins').value = '';
  document.querySelector('input[name="keyType"][value="secret"]').checked = true;
  document.getElementById('allowed-origins-section').classList.add('hidden');
  dialog.showModal();
}

function closeCreateDialog() {
  document.getElementById('create-key-dialog').close();
}

function validateOrigin(origin) {
  // Check for wildcard pattern like https://*.example.com
  const wildcardPattern = /^https?:\/\/\*\.[a-z0-9]+([\-\.][a-z0-9]+)*\.[a-z]{2,}(:\d+)?$/i;
  if (wildcardPattern.test(origin)) {
    return { valid: true };
  }

  // Check for regular URL origin
  try {
    const url = new URL(origin);
    // Origins should not have path, query, or fragment
    if (url.pathname !== '/' || url.search || url.hash) {
      return {
        valid: false,
        error: 'Origin should not include path, query, or fragment (e.g., use "https://example.com" not "https://example.com/path")',
      };
    }
    // Only allow http/https protocols
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return {
        valid: false,
        error: 'Origin must use http:// or https:// protocol',
      };
    }
    return { valid: true };
  } catch (e) {
    return {
      valid: false,
      error: 'Invalid origin format. Use "https://example.com" or "https://*.example.com" for wildcards',
    };
  }
}

async function handleCreateKey(event) {
  event.preventDefault();

  const nameInput = document.getElementById('key-name');
  const errorEl = document.getElementById('create-key-error');
  const name = nameInput.value.trim();

  if (!name) {
    errorEl.textContent = 'Please enter a key name';
    return;
  }

  const keyType = document.querySelector('input[name="keyType"]:checked').value;
  let allowedOrigins = [];

  if (keyType === 'public') {
    const originsText = document.getElementById('allowed-origins').value.trim();
    if (!originsText) {
      errorEl.textContent = 'Please enter at least one allowed origin for public keys';
      return;
    }
    allowedOrigins = originsText
      .split('\n')
      .map(o => o.trim())
      .filter(o => o.length > 0);

    if (allowedOrigins.length === 0) {
      errorEl.textContent = 'Please enter at least one allowed origin for public keys';
      return;
    }

    // Validate each origin format
    for (let i = 0; i < allowedOrigins.length; i++) {
      const validation = validateOrigin(allowedOrigins[i]);
      if (!validation.valid) {
        errorEl.textContent = `Origin ${i + 1} (${allowedOrigins[i]}): ${validation.error}`;
        return;
      }
    }
  }

  try {
    const result = await apiKeys.create(name, keyType, allowedOrigins);
    closeCreateDialog();

    // For secret keys, show the "copy once" dialog
    // For public keys, the key is always visible in the list
    if (keyType === 'secret') {
      showKeyCreatedDialog(result.key);
    }

    await renderApiKeysList();
  } catch (error) {
    errorEl.textContent = 'Failed to create API key. Please try again.';
    console.error('Create key error:', error);
  }
}

function showKeyCreatedDialog(key) {
  const dialog = document.getElementById('key-created-dialog');
  document.getElementById('new-key-value').textContent = key;
  document.getElementById('copy-feedback').textContent = '';
  document.getElementById('copy-feedback').classList.remove('success');
  dialog.showModal();
}

function closeKeyCreatedDialog() {
  document.getElementById('key-created-dialog').close();
}

async function copyKeyToClipboard() {
  const key = document.getElementById('new-key-value').textContent;
  const feedback = document.getElementById('copy-feedback');

  try {
    await navigator.clipboard.writeText(key);
    feedback.textContent = 'Copied to clipboard!';
    feedback.classList.add('success');
  } catch (error) {
    feedback.textContent = 'Failed to copy. Please select and copy manually.';
    feedback.classList.remove('success');
  }
}

function openRevokeDialog(keyId, keyName) {
  keyToRevoke = keyId;
  const dialog = document.getElementById('revoke-key-dialog');
  document.getElementById('revoke-key-name').textContent = keyName;
  document.getElementById('revoke-key-error').textContent = '';
  dialog.showModal();
}

function closeRevokeDialog() {
  keyToRevoke = null;
  document.getElementById('revoke-key-dialog').close();
}

async function handleRevokeKey() {
  if (!keyToRevoke) return;

  const errorEl = document.getElementById('revoke-key-error');

  try {
    await apiKeys.revoke(keyToRevoke);
    closeRevokeDialog();
    await renderApiKeysList();
  } catch (error) {
    errorEl.textContent = 'Failed to revoke key. Please try again.';
    console.error('Revoke key error:', error);
  }
}

async function handleListClick(event) {
  const revokeBtn = event.target.closest('.revoke-btn');
  if (revokeBtn) {
    const keyId = revokeBtn.dataset.keyId;
    const keyName = revokeBtn.dataset.keyName;
    openRevokeDialog(keyId, keyName);
    return;
  }

  const copyBtn = event.target.closest('.copy-public-key-btn');
  if (copyBtn) {
    const key = copyBtn.dataset.key;
    try {
      await navigator.clipboard.writeText(key);
      const originalText = copyBtn.textContent;
      const originalLabel = copyBtn.getAttribute('aria-label');
      copyBtn.textContent = '✓';
      copyBtn.setAttribute('aria-label', 'Key copied to clipboard');
      setTimeout(() => {
        copyBtn.textContent = originalText;
        copyBtn.setAttribute('aria-label', originalLabel);
      }, 2000);
    } catch (error) {
      console.error('Failed to copy key:', error);
      const originalText = copyBtn.textContent;
      const originalLabel = copyBtn.getAttribute('aria-label');
      copyBtn.textContent = '✗';
      copyBtn.setAttribute('aria-label', 'Failed to copy key');
      setTimeout(() => {
        copyBtn.textContent = originalText;
        copyBtn.setAttribute('aria-label', originalLabel);
      }, 2000);
    }
  }
}

function handleDialogBackdropClick(event) {
  if (event.target === event.currentTarget) {
    event.target.close();
  }
}

function updateCharCount() {
  const textarea = document.getElementById('classify-input');
  const counter = document.getElementById('char-count');
  counter.textContent = textarea.value.length;
}

function renderClassifyResults(matches, latency) {
  const resultsSection = document.getElementById('classify-results');
  const resultsList = document.getElementById('results-list');
  const latencyBadge = document.getElementById('latency');

  latencyBadge.textContent = `${latency}ms`;

  const maxConfidence = matches[0]?.confidence || 1;

  resultsList.innerHTML = matches
    .map((match, index) => {
      const barWidth = Math.round((match.confidence / maxConfidence) * 100);
      const isTop = index === 0;
      const labelWithoutCode = match.label.replace(/^\d+\.\d+\s*/, '');
      const safeLabel = escapeHtml(labelWithoutCode);

      return `
        <li class="result-item ${isTop ? 'result-top' : ''}">
          <div class="result-bar" style="width: ${barWidth}%"></div>
          <div class="result-content">
            <code class="result-code">${match.code}</code>
            <span class="result-label">${safeLabel}</span>
          </div>
        </li>
      `;
    })
    .join('');

  resultsSection.classList.remove('hidden');
}

function setClassifyLoading(loading) {
  const btn = document.getElementById('classify-btn');
  btn.disabled = loading;
  btn.textContent = loading ? 'Classifying...' : 'Classify';
}

async function handleClassify(event) {
  event.preventDefault();

  const textarea = document.getElementById('classify-input');
  const errorEl = document.getElementById('classify-error');
  const text = textarea.value.trim();
  const language = document.querySelector('input[name="language"]:checked').value;

  errorEl.textContent = '';

  if (text.length < 10) {
    errorEl.textContent = 'Please provide at least 10 characters.';
    return;
  }

  setClassifyLoading(true);

  try {
    const result = await classify.classify(text, language);

    if (!result || !result.matches) {
      errorEl.textContent = 'Classification failed. Please try again.';
      return;
    }

    if (result.matches.length === 0) {
      errorEl.textContent = 'No matching codes found. Try a different description.';
      return;
    }

    renderClassifyResults(result.matches, result.latency);
  } catch (error) {
    console.error('Classification error:', error);
    errorEl.textContent = 'Something went wrong. Please try again.';
  } finally {
    setClassifyLoading(false);
  }
}

function initClassifyUI() {
  document
    .getElementById('classify-form')
    .addEventListener('submit', handleClassify);

  document
    .getElementById('classify-input')
    .addEventListener('input', updateCharCount);
}

function initApiKeysUI() {
  document
    .getElementById('create-key-btn')
    .addEventListener('click', openCreateDialog);

  document
    .getElementById('create-key-form')
    .addEventListener('submit', handleCreateKey);
  document
    .getElementById('cancel-create-btn')
    .addEventListener('click', closeCreateDialog);

  // Toggle allowed origins section based on key type
  document.querySelectorAll('input[name="keyType"]').forEach(radio => {
    radio.addEventListener('change', (e) => {
      const allowedOriginsSection = document.getElementById('allowed-origins-section');
      if (e.target.value === 'public') {
        allowedOriginsSection.classList.remove('hidden');
      } else {
        allowedOriginsSection.classList.add('hidden');
      }
    });
  });

  document
    .getElementById('copy-key-btn')
    .addEventListener('click', copyKeyToClipboard);
  document
    .getElementById('close-key-created-btn')
    .addEventListener('click', closeKeyCreatedDialog);

  document
    .getElementById('cancel-revoke-btn')
    .addEventListener('click', closeRevokeDialog);
  document
    .getElementById('confirm-revoke-btn')
    .addEventListener('click', handleRevokeKey);

  document
    .getElementById('api-keys-list')
    .addEventListener('click', handleListClick);

  ['create-key-dialog', 'key-created-dialog', 'revoke-key-dialog'].forEach(
    (id) => {
      document
        .getElementById(id)
        .addEventListener('click', handleDialogBackdropClick);
    },
  );

  renderApiKeysList();
}

function switchToTab(panelId) {
  const tabs = document.querySelectorAll('.tab');
  const panels = document.querySelectorAll('section[role="tabpanel"]');

  tabs.forEach((tab) => {
    const isActive = tab.getAttribute('aria-controls') === panelId;
    tab.classList.toggle('active', isActive);
    tab.setAttribute('aria-selected', isActive);
  });

  panels.forEach((panel) => {
    panel.classList.toggle('hidden', panel.id !== panelId);
  });
}

function initTabsUI() {
  const tabContainer = document.querySelector('.tabs');

  tabContainer.addEventListener('click', (event) => {
    const tab = event.target.closest('.tab');
    if (!tab || tab.classList.contains('active')) return;

    const panelId = tab.getAttribute('aria-controls');
    switchToTab(panelId);
  });

  tabContainer.addEventListener('keydown', (event) => {
    const tab = event.target.closest('.tab');
    if (!tab) return;

    const tabs = [...tabContainer.querySelectorAll('.tab')];
    const currentIndex = tabs.indexOf(tab);

    let nextIndex = currentIndex;
    if (event.key === 'ArrowRight') {
      nextIndex = (currentIndex + 1) % tabs.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
    } else {
      return;
    }

    event.preventDefault();
    tabs[nextIndex].focus();
    switchToTab(tabs[nextIndex].getAttribute('aria-controls'));
  });
}

function initDashboard() {
  document.getElementById('logout-btn').addEventListener('click', user.logout);

  refreshUserState();
  initTabsUI();
  initClassifyUI();
  initApiKeysUI();
}

document.addEventListener('DOMContentLoaded', () => {
  initDashboard();
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    refreshUserState();
  }
});
