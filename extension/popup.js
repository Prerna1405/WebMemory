const DEFAULT_API_BASE = 'http://localhost:4000';

const statusDot = document.getElementById('statusDot');
const statusText = document.getElementById('statusText');
const authView = document.getElementById('authView');
const saveView = document.getElementById('saveView');

const apiBaseInput = document.getElementById('apiBaseInput');
const loginForm = document.getElementById('loginForm');
const emailInput = document.getElementById('emailInput');
const passwordInput = document.getElementById('passwordInput');
const tokenInput = document.getElementById('tokenInput');
const saveTokenBtn = document.getElementById('saveTokenBtn');
const authMsg = document.getElementById('authMsg');

const userLabel = document.getElementById('userLabel');
const logoutBtn = document.getElementById('logoutBtn');
const pageFavicon = document.getElementById('pageFavicon');
const pageTitlePreview = document.getElementById('pageTitlePreview');
const pageDomainPreview = document.getElementById('pageDomainPreview');

const saveForm = document.getElementById('saveForm');
const titleInput = document.getElementById('titleInput');
const urlInput = document.getElementById('urlInput');
const descInput = document.getElementById('descInput');
const collectionSelect = document.getElementById('collectionSelect');
const typeSelect = document.getElementById('typeSelect');
const tagsInput = document.getElementById('tagsInput');
const notesInput = document.getElementById('notesInput');
const saveBtn = document.getElementById('saveBtn');
const saveMsg = document.getElementById('saveMsg');

let state = {
  apiBase: DEFAULT_API_BASE,
  token: null,
  favicon: null,
};

function showMsg(el, text, kind) {
  el.textContent = text;
  el.className = `message ${kind}`;
  el.classList.remove('hidden');
}

function hideMsg(el) {
  el.classList.add('hidden');
}

function setStatus(online, label) {
  statusDot.className = `dot ${online ? 'online' : 'offline'}`;
  statusText.textContent = label;
}

function guessType(url) {
  const lower = (url || '').toLowerCase();
  if (lower.includes('youtube.com') || lower.includes('youtu.be') || lower.includes('vimeo.com')) return 'video';
  if (lower.includes('arxiv.org') || lower.includes('ieee.org') || lower.includes('acm.org')) return 'research';
  if (lower.includes('/docs') || lower.includes('developer.mozilla.org') || lower.includes('docs.')) return 'documentation';
  if (lower.includes('medium.com') || lower.includes('dev.to') || lower.includes('/blog')) return 'article';
  if (lower.includes('github.com') || lower.includes('stackoverflow.com')) return 'reference';
  return 'website';
}

async function checkHealth(apiBase) {
  try {
    const res = await fetch(`${apiBase}/api/health`);
    if (res.ok) {
      setStatus(true, 'Connected');
      return true;
    }
  } catch {
    // Offline
  }
  setStatus(false, 'Offline');
  return false;
}

async function apiFetch(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (state.token) {
    headers.Authorization = `Bearer ${state.token}`;
  }
  const res = await fetch(`${state.apiBase}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

async function loadCurrentTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.url) return;

  const url = tab.url;
  const title = tab.title || url;
  urlInput.value = url;
  titleInput.value = title;
  pageTitlePreview.textContent = title;
  typeSelect.value = guessType(url);

  try {
    const parsed = new URL(url);
    pageDomainPreview.textContent = parsed.hostname.replace(/^www\./, '');
  } catch {
    pageDomainPreview.textContent = url;
  }

  if (tab.favIconUrl && tab.favIconUrl.startsWith('http')) {
    state.favicon = tab.favIconUrl;
    pageFavicon.src = tab.favIconUrl;
    pageFavicon.classList.remove('hidden');
  }

  // Safely read meta description from active page if allowed
  if (url.startsWith('http://') || url.startsWith('https://')) {
    try {
      const results = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => {
          const og = document.querySelector('meta[property="og:description"]')?.getAttribute('content');
          const md = document.querySelector('meta[name="description"]')?.getAttribute('content');
          return (og || md || '').trim().slice(0, 400);
        },
      });
      if (results?.[0]?.result) {
        descInput.value = results[0].result;
      }
    } catch {
      // Restricted pages (chrome://, Chrome Web Store, etc.)
    }
  }
}

async function loadCollections() {
  try {
    const data = await apiFetch('/api/collections');
    collectionSelect.innerHTML = '<option value="">No collection</option>';
    for (const c of data.collections || []) {
      const opt = document.createElement('option');
      opt.value = c.id;
      opt.textContent = c.name;
      collectionSelect.appendChild(opt);
    }
  } catch {
    // Keep empty selector
  }
}

async function showAuthenticated() {
  try {
    const me = await apiFetch('/api/auth/me');
    userLabel.textContent = `Signed in as ${me.user.name}`;
    authView.classList.add('hidden');
    saveView.classList.remove('hidden');
    await Promise.all([loadCollections(), loadCurrentTab()]);
  } catch {
    state.token = null;
    await chrome.storage.local.remove('token');
    authView.classList.remove('hidden');
    saveView.classList.add('hidden');
  }
}

async function init() {
  const stored = await chrome.storage.local.get(['apiBase', 'token']);
  state.apiBase = (stored.apiBase || DEFAULT_API_BASE).replace(/\/$/, '');
  state.token = stored.token || null;
  apiBaseInput.value = state.apiBase;

  await checkHealth(state.apiBase);

  if (state.token) {
    await showAuthenticated();
  } else {
    authView.classList.remove('hidden');
    saveView.classList.add('hidden');
  }
}

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  hideMsg(authMsg);
  const apiBase = apiBaseInput.value.trim().replace(/\/$/, '') || DEFAULT_API_BASE;
  state.apiBase = apiBase;
  await chrome.storage.local.set({ apiBase });

  const healthy = await checkHealth(apiBase);
  if (!healthy) {
    showMsg(authMsg, 'Cannot reach backend server. Ensure WebMemory backend is running on ' + apiBase, 'error');
    return;
  }

  try {
    const data = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: emailInput.value.trim(),
        password: passwordInput.value,
      }),
    });
    state.token = data.token;
    await chrome.storage.local.set({ token: data.token, apiBase });
    await showAuthenticated();
  } catch (err) {
    showMsg(authMsg, err.message || 'Sign in failed.', 'error');
  }
});

saveTokenBtn.addEventListener('click', async () => {
  hideMsg(authMsg);
  const token = tokenInput.value.trim();
  const apiBase = apiBaseInput.value.trim().replace(/\/$/, '') || DEFAULT_API_BASE;
  if (!token) {
    showMsg(authMsg, 'Paste a JWT token from WebMemory Settings.', 'error');
    return;
  }
  state.apiBase = apiBase;
  state.token = token;
  await chrome.storage.local.set({ apiBase, token });
  await checkHealth(apiBase);
  await showAuthenticated();
});

logoutBtn.addEventListener('click', async () => {
  state.token = null;
  await chrome.storage.local.remove('token');
  saveView.classList.add('hidden');
  authView.classList.remove('hidden');
  hideMsg(saveMsg);
});

saveForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  hideMsg(saveMsg);
  const url = urlInput.value.trim();
  if (!url.startsWith('http://') && !url.startsWith('https://')) {
    showMsg(saveMsg, 'Only http:// and https:// pages can be saved.', 'error');
    return;
  }

  saveBtn.disabled = true;
  saveBtn.textContent = 'Saving...';

  const tags = tagsInput.value
    .split(',')
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);

  try {
    await apiFetch('/api/resources', {
      method: 'POST',
      body: JSON.stringify({
        url,
        title: titleInput.value.trim(),
        description: descInput.value.trim(),
        collectionId: collectionSelect.value || null,
        resourceType: typeSelect.value,
        tags,
        personalNotes: notesInput.value.trim(),
        favicon: state.favicon,
      }),
    });

    showMsg(saveMsg, 'Saved to your WebMemory knowledge map!', 'success');
    saveBtn.textContent = 'Saved ✓';
    chrome.action.setBadgeText({ text: '✓' });
    chrome.action.setBadgeBackgroundColor({ color: '#10b981' });
    setTimeout(() => chrome.action.setBadgeText({ text: '' }), 2200);
  } catch (err) {
    if (err.status === 409) {
      showMsg(saveMsg, err.message || 'This URL is already saved in WebMemory.', 'error');
    } else {
      showMsg(saveMsg, err.message || 'Failed to save page.', 'error');
    }
    saveBtn.disabled = false;
    saveBtn.textContent = 'Save to WebMemory';
  }
});

init();
