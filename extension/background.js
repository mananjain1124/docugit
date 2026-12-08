// OfficeGit Chrome Extension — Background Service Worker (Manifest V3)

const DEFAULT_API_URL = 'http://localhost:5000/api';

async function syncNotificationBadge() {
  try {
    const { officegit_token, officegit_api_url } = await chrome.storage.local.get([
      'officegit_token',
      'officegit_api_url',
    ]);
    if (!officegit_token) {
      chrome.action.setBadgeText({ text: '' });
      return;
    }
    const apiUrl = officegit_api_url || DEFAULT_API_URL;
    const res = await fetch(`${apiUrl}/notifications`, {
      headers: { Authorization: `Bearer ${officegit_token}` },
    });
    if (!res.ok) return;
    const data = await res.json();
    const unread = data?.unreadCount || 0;
    chrome.action.setBadgeText({ text: unread > 0 ? String(unread) : '' });
    chrome.action.setBadgeBackgroundColor({ color: '#4f46e5' });
  } catch {
    // Silent fallback when API server is offline
  }
}

chrome.runtime.onInstalled.addListener(async () => {
  const { officegit_api_url } = await chrome.storage.local.get(['officegit_api_url']);
  if (!officegit_api_url) {
    await chrome.storage.local.set({ officegit_api_url: DEFAULT_API_URL });
  }
  chrome.alarms.create('officegit-sync', { periodInMinutes: 1 });
  syncNotificationBadge();
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'officegit-sync') {
    syncNotificationBadge();
  }
});

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === 'UPDATE_BADGE') {
    chrome.action.setBadgeText({ text: msg.count > 0 ? String(msg.count) : '' });
    chrome.action.setBadgeBackgroundColor({ color: '#4f46e5' });
  }
});
