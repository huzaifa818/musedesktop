"use strict";
importScripts("queue-cursor.js");

/* MuseDesktop Bridge extension (Manifest V3).
   The saved token is used only with the loopback bridge on this PC. */
const BASE = "http://127.0.0.1:8766";
const EPOCH_KEY = "musedesktopLastSeenEpoch";
const ID_KEY = "musedesktopLastSeenId";

async function getToken() {
  const data = await chrome.storage.local.get("musedesktopToken");
  return data.musedesktopToken || "";
}

async function api(path, options = {}) {
  const token = await getToken();
  const response = await fetch(BASE + path, {
    ...options,
    signal: AbortSignal.timeout(5000),
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || `HTTP ${response.status}`);
  return body;
}

async function setBadge(state, count = 0) {
  const connected = state === true || state === "connected";
  const reconnecting = state === "reconnecting";
  await chrome.action.setBadgeBackgroundColor({
    color: connected ? "#16a34a" : reconnecting ? "#d97706" : "#dc2626",
  });
  await chrome.action.setBadgeText({
    text: connected
      ? count
        ? String(Math.min(count, 9))
        : ""
      : reconnecting
        ? "…"
        : "!",
  });
  await chrome.action.setTitle({
    title: connected
      ? "MuseDesktop connected"
      : reconnecting
        ? "MuseDesktop paired. Reconnecting when the app is open."
        : "MuseDesktop not paired. Open the app Settings for the pairing code.",
  });
}

async function heartbeatOnce() {
  try {
    const token = await getToken();
    if (!token) {
      await setBadge(false);
      return { connected: false, paired: false };
    }

    await api("/muse/heartbeat", { method: "POST", body: "{}" });
    const stored = await chrome.storage.local.get([EPOCH_KEY, ID_KEY]);
    const previous = MuseDesktopQueueCursor.readCursor(
      stored[EPOCH_KEY],
      stored[ID_KEY],
    );
    let queue = await api(
      `/muse/queue?since=${MuseDesktopQueueCursor.since(previous)}`,
    );

    // Message IDs restart with the desktop process. The queue epoch detects
    // that restart even after the new process has already passed the old ID.
    if (MuseDesktopQueueCursor.needsReset(queue, previous))
      queue = await api("/muse/queue?since=0");

    const result = MuseDesktopQueueCursor.reconcile(queue, previous);
    await chrome.storage.local.set({
      [EPOCH_KEY]: result.cursor.epoch,
      [ID_KEY]: result.cursor.id,
    });

    const fresh = result.fresh;
    await setBadge("connected", fresh.length);
    if (fresh.length) {
      const latest = fresh[fresh.length - 1];
      chrome.notifications
        .create(`musedesktop-${result.cursor.epoch}-${latest.id}`, {
          type: "basic",
          iconUrl: "icons/icon128.png",
          title: "MuseDesktop message waiting",
          message:
            latest.kind === "voice-note"
              ? "A voice note is waiting. Open MuseDesktop Bridge to listen and reply."
              : "A message is waiting. Open MuseDesktop Bridge to reply.",
        })
        .catch(() => {});
    }
    return { connected: true, paired: true, fresh: fresh.length };
  } catch (error) {
    const paired = Boolean(await getToken());
    await setBadge(paired ? "reconnecting" : false);
    scheduleRetry();
    return {
      connected: false,
      paired,
      reconnecting: paired,
      error: error.message,
    };
  }
}

let heartbeatInFlight = null;
function heartbeat() {
  if (heartbeatInFlight) return heartbeatInFlight;
  heartbeatInFlight = heartbeatOnce().finally(() => {
    heartbeatInFlight = null;
  });
  return heartbeatInFlight;
}

let retryTimer = null;
let retryDelayMs = 5000;
function scheduleRetry() {
  if (retryTimer) return;
  retryTimer = setTimeout(() => {
    retryTimer = null;
    heartbeat()
      .then((result) => {
        retryDelayMs = result?.connected
          ? 5000
          : Math.min(60_000, retryDelayMs * 2);
      })
      .catch(() => {});
  }, retryDelayMs);
}

function ensureAlarm() {
  chrome.alarms
    .get("musedesktop-heartbeat")
    .then((alarm) => {
      if (!alarm || alarm.periodInMinutes > 0.5)
        chrome.alarms.create("musedesktop-heartbeat", {
          periodInMinutes: 0.5,
        });
    })
    .catch(() => {});
}

chrome.runtime.onInstalled.addListener(() => {
  ensureAlarm();
  heartbeat();
});
chrome.runtime.onStartup.addListener(() => {
  ensureAlarm();
  heartbeat();
});
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "musedesktop-heartbeat") heartbeat();
});
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== "heartbeat") return false;
  heartbeat().then(sendResponse);
  return true;
});

ensureAlarm();
heartbeat();
