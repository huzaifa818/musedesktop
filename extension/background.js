'use strict';
/* MuseDesktop Bridge extension (clean-room MV3).
   Auto-connects to the local MuseDesktop app after first pairing.
   Token lives in chrome.storage.local. No cookies are read or set. */
const BASE = 'http://127.0.0.1:8766';

async function getToken() {
  const data = await chrome.storage.local.get('musedesktopToken');
  return data.musedesktopToken || '';
}
async function api(path, options = {}) {
  const token = await getToken();
  const res = await fetch(BASE + path, {
    ...options,
    // A hung/wrong process on the port must not hang heartbeat forever.
    signal: AbortSignal.timeout(5000),
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `HTTP ${res.status}`);
  return body;
}
async function setBadge(state, count = 0) {
  // state: true/'connected' | 'reconnecting' (paired, app/Chrome briefly
  // away) | false (never paired). Reconnecting is amber, not an error:
  // the token is still saved and pairing does not need redoing.
  const connected = state === true || state === 'connected';
  const reconnecting = state === 'reconnecting';
  await chrome.action.setBadgeBackgroundColor({ color: connected ? '#16a34a' : reconnecting ? '#d97706' : '#dc2626' });
  await chrome.action.setBadgeText({ text: connected ? (count ? String(Math.min(count, 9)) : '') : reconnecting ? '…' : '!' });
  await chrome.action.setTitle({ title: connected ? 'MuseDesktop connected'
    : reconnecting ? 'MuseDesktop paired. Reconnecting automatically when the app is open.'
    : 'MuseDesktop not paired. Open the app Settings for the pairing code.' });
}
async function heartbeat() {
  try {
    const token = await getToken();
    if (!token) { await setBadge(false); return { connected: false, paired: false }; }
    await api('/muse/heartbeat', { method: 'POST', body: '{}' });
    // lastSeenId must persist in storage: an MV3 service worker is killed
    // when idle and restarted by the 1-minute alarm, so an in-memory cursor
    // reset to 0 and re-notified every queued message every minute.
    const stored = await chrome.storage.local.get('musedesktopLastSeenId');
    const lastSeenId = stored.musedesktopLastSeenId;
    // Fetch the whole (capped) queue so an app restart, which resets its
    // message ids to 1, is detectable instead of looking like "no news".
    const since = Number.isInteger(lastSeenId) && lastSeenId > 0 ? lastSeenId : 0;
  let queue = await api(`/muse/queue?since=${since}`);
  let messages = queue.messages || [];
    let maxId = Number.isInteger(queue.latestId) ? queue.latestId : messages.reduce((max, m) => Math.max(max, m.id), 0);
  if (lastSeenId !== undefined && maxId < lastSeenId) {
    queue = await api('/muse/queue?since=0');
    messages = queue.messages || [];
    maxId = Number.isInteger(queue.latestId) ? queue.latestId : messages.reduce((max, m) => Math.max(max, m.id), 0);
  }
    let fresh = [];
    if (lastSeenId === undefined) {
      // First run after pairing: adopt the current queue as seen, do not
      // notify for history that predates this extension install.
    } else if (maxId < lastSeenId) {
      // App restarted and ids restarted: everything queued is unseen.
      fresh = messages.filter((m) => m.from === 'huzaifa');
    } else {
      fresh = messages.filter((m) => m.from === 'huzaifa' && m.id > lastSeenId);
    }
    if (maxId !== lastSeenId) {
      await chrome.storage.local.set({ musedesktopLastSeenId: maxId });
    }
    await setBadge('connected', fresh.length);
    if (fresh.length) {
      chrome.notifications.create(`musedesktop-${Date.now()}`, {
        type: 'basic', iconUrl: 'icons/icon128.png',
        title: 'MuseDesktop message waiting',
        message: fresh[fresh.length - 1].kind === 'voice-note'
          ? 'Huzaifa sent a voice note. Open MuseDesktop Bridge to listen and reply in the same language.'
          : 'Huzaifa sent a message. Open MuseDesktop Bridge to reply in the same language.',
      });
    }
    return { connected: true, paired: true, fresh: fresh.length };
  } catch (err) {
    // Never delete the token here: app closed / Chrome minimized / lockout
    // are transient. Only the popup clears it on a definitive auth_required.
    const paired = Boolean(await getToken());
    await setBadge(paired ? 'reconnecting' : false);
    scheduleRetry();
    return { connected: false, paired, reconnecting: paired, error: err.message };
  }
}
let retryTimer = null; let retryDelayMs = 5000;
function scheduleRetry() {
  // Fast auto-reconnect while the worker is alive (app reopened, Chrome
  // restored from minimize); the alarm is the long-term safety net.
  if (retryTimer) return;
  retryTimer = setTimeout(() => {
    retryTimer = null;
    heartbeat().then((r) => {
      retryDelayMs = r && r.connected ? 5000 : Math.min(60000, retryDelayMs * 2);
    }).catch(() => {});
  }, retryDelayMs);
}
function ensureAlarm() {
  chrome.alarms.get('musedesktop-heartbeat').then((alarm) => {
    // 30s is the MV3 alarm floor on current Chrome; older builds clamp it.
    if (!alarm || alarm.periodInMinutes > 0.5) {
      chrome.alarms.create('musedesktop-heartbeat', { periodInMinutes: 0.5 });
    }
  }).catch(() => {});
}
// Keepalive: a 20s heartbeat while the worker lives resets Chrome's MV3
// idle-kill timer (each fetch counts as activity), so minimize/background
// does not silently drop the connection. The alarm revives a killed worker.
setInterval(() => { heartbeat().catch(() => {}); }, 20000);
chrome.runtime.onInstalled.addListener(() => { ensureAlarm(); heartbeat(); });
chrome.runtime.onStartup.addListener(() => { ensureAlarm(); heartbeat(); });
chrome.alarms.onAlarm.addListener((alarm) => { if (alarm.name === 'musedesktop-heartbeat') heartbeat(); });
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg && msg.type === 'heartbeat') { heartbeat().then(sendResponse); return true; }
  return false;
});
ensureAlarm();
heartbeat();
