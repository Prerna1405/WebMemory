// WebMemory Manifest V3 Service Worker

const DEFAULT_API_BASE = 'http://localhost:4000';

chrome.runtime.onInstalled.addListener(async () => {
  const existing = await chrome.storage.local.get(['apiBase']);
  if (!existing.apiBase) {
    await chrome.storage.local.set({ apiBase: DEFAULT_API_BASE });
  }

  chrome.contextMenus.create({
    id: 'save-to-webmemory',
    title: 'Save page to WebMemory',
    contexts: ['page'],
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== 'save-to-webmemory' || !tab?.url) return;
  if (!tab.url.startsWith('http://') && !tab.url.startsWith('https://')) return;

  const { apiBase, token } = await chrome.storage.local.get(['apiBase', 'token']);
  if (!token) {
    chrome.action.setBadgeText({ text: '!' });
    chrome.action.setBadgeBackgroundColor({ color: '#f59e0b' });
    return;
  }

  try {
    const res = await fetch(`${apiBase || DEFAULT_API_BASE}/api/resources`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        url: tab.url,
        title: tab.title || tab.url,
        autoFetchMetadata: true,
      }),
    });

    if (res.ok) {
      chrome.action.setBadgeText({ text: '✓' });
      chrome.action.setBadgeBackgroundColor({ color: '#10b981' });
      setTimeout(() => chrome.action.setBadgeText({ text: '' }), 2500);
    } else if (res.status === 409) {
      chrome.action.setBadgeText({ text: 'DUP' });
      chrome.action.setBadgeBackgroundColor({ color: '#6366f1' });
      setTimeout(() => chrome.action.setBadgeText({ text: '' }), 2500);
    }
  } catch {
    chrome.action.setBadgeText({ text: 'ERR' });
    chrome.action.setBadgeBackgroundColor({ color: '#ef4444' });
    setTimeout(() => chrome.action.setBadgeText({ text: '' }), 2500);
  }
});
