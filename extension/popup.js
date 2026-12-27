"use strict";
const BASE = "http://127.0.0.1:8766";
const EPOCH_KEY = "musedesktopPopupQueueEpoch";
const ID_KEY = "musedesktopPopupLastId";
const PENDING_KEY = "musedesktopPopupPendingId";
const $ = (id) => document.getElementById(id);

let cursor = { epoch: "", id: 0 };
let lastPendingId = 0;
let refreshing = false;
let pairing = false;
const renderedIds = new Set();

const cursorReady = chrome.storage.local
  .get([EPOCH_KEY, ID_KEY, PENDING_KEY])
  .then((stored) => {
    cursor = MuseDesktopQueueCursor.readCursor(
      stored[EPOCH_KEY],
      stored[ID_KEY],
    );
    lastPendingId =
      Number.isSafeInteger(stored[PENDING_KEY]) && stored[PENDING_KEY] > 0
        ? stored[PENDING_KEY]
        : 0;
  })
  .catch(() => {});

async function token() {
  return (
    (await chrome.storage.local.get("musedesktopToken")).musedesktopToken ||
    ""
  );
}

async function api(path, options = {}) {
  const savedToken = await token();
  const response = await fetch(BASE + path, {
    ...options,
    signal: AbortSignal.timeout(5000),
    headers: {
      "content-type": "application/json",
      ...(savedToken ? { authorization: `Bearer ${savedToken}` } : {}),
      ...(options.headers || {}),
    },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(body.error || `HTTP ${response.status}`);
    error.retryAfterSeconds = body.retryAfterSeconds;
    throw error;
  }
  return body;
}

function appendMessage(message) {
  const item = document.createElement("li");
  item.textContent = `${message.from} (${message.kind}): ${message.text}`;
  if (message.kind === "voice-note" && message.audioId) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "ghost";
    button.textContent = `Play voice note (${message.durationSeconds || "?"}s)`;
    button.addEventListener("click", async () => {
      try {
        const note = await api(`/muse/voice-note/${encodeURIComponent(message.audioId)}`);
        const audio = new Audio(note.dataUrl);
        await audio.play();
      } catch (error) {
        $("error").textContent = error.message;
      }
    });
    item.appendChild(document.createElement("br"));
    item.appendChild(button);
  }
  $("queue").appendChild(item);
}

async function refresh() {
  await cursorReady;
  if (refreshing) return;
  refreshing = true;
  $("error").textContent = "";
  try {
    if (!(await token())) {
      $("pairSection").hidden = false;
      $("mainSection").hidden = true;
      $("status").textContent =
        "Not paired yet. Open MuseDesktop Settings and enter the pairing code.";
      return;
    }

    await api("/muse/heartbeat", { method: "POST", body: "{}" });
    $("pairSection").hidden = true;
    $("mainSection").hidden = false;
    $("status").textContent = "Connected to MuseDesktop. Auto-connect is on.";

    let queue = await api(
      `/muse/queue?since=${MuseDesktopQueueCursor.since(cursor)}`,
    );
    if (MuseDesktopQueueCursor.needsReset(queue, cursor))
      queue = await api("/muse/queue?since=0");

    const result = MuseDesktopQueueCursor.reconcile(queue, cursor, {
      notifyOnFirst: true,
    });
    if (result.restarted) {
      $("queue").replaceChildren();
      renderedIds.clear();
      lastPendingId = 0;
    }

    for (const message of queue.messages || []) {
      if (!message || !Number.isSafeInteger(message.id)) continue;
      if (message.from === "huzaifa") lastPendingId = message.id;
      const key = `${result.cursor.epoch}:${message.id}`;
      if (renderedIds.has(key)) continue;
      appendMessage(message);
      renderedIds.add(key);
    }

    cursor = result.cursor;
    await chrome.storage.local.set({
      [EPOCH_KEY]: cursor.epoch,
      [ID_KEY]: cursor.id,
      [PENDING_KEY]: lastPendingId,
    });
    chrome.runtime.sendMessage({ type: "heartbeat" }).catch(() => {});
  } catch (error) {
    if (error.message === "auth_required") {
      await chrome.storage.local.remove("musedesktopToken");
      $("pairSection").hidden = false;
      $("mainSection").hidden = true;
      $("status").textContent =
        "Pairing expired. Enter the code from MuseDesktop Settings again.";
    } else {
      $("status").textContent =
        error.message === "pairing_locked"
          ? `Pairing is temporarily locked. Try again in ${error.retryAfterSeconds || 60} seconds.`
          : "MuseDesktop is not reachable. Open the desktop app; pairing is saved.";
    }
    $("error").textContent = error.message;
  } finally {
    refreshing = false;
  }
}

$("pairBtn").addEventListener("click", async () => {
  if (pairing) return;
  const code = $("pairCode").value.replace(/\D/g, "");
  if (code.length !== 6) {
    $("error").textContent = "Enter the 6-digit code from MuseDesktop Settings.";
    return;
  }

  pairing = true;
  $("pairBtn").disabled = true;
  try {
    const response = await fetch(`${BASE}/pair/confirm`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      signal: AbortSignal.timeout(5000),
      body: JSON.stringify({ code, deviceName: "MuseDesktop Chrome Extension" }),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(body.error || "Pairing failed");
      error.retryAfterSeconds = body.retryAfterSeconds;
      throw error;
    }

    await chrome.storage.local.set({
      musedesktopToken: body.token,
      [EPOCH_KEY]: "",
      [ID_KEY]: 0,
      [PENDING_KEY]: 0,
    });
    cursor = { epoch: "", id: 0 };
    lastPendingId = 0;
    renderedIds.clear();
    $("queue").replaceChildren();
    $("pairCode").value = "";
    await refresh();
  } catch (error) {
    $("error").textContent =
      error.message === "pairing_locked"
        ? `Too many incorrect codes. Pairing is locked for ${error.retryAfterSeconds || 60} seconds.`
        : `Pairing failed: ${error.message}`;
  } finally {
    pairing = false;
    $("pairBtn").disabled = false;
  }
});

$("sendBtn").addEventListener("click", async () => {
  const text = $("reply").value.trim();
  if (!text) return;
  if (!lastPendingId) {
    $("error").textContent = "There is no pending MuseDesktop request to reply to.";
    return;
  }
  try {
    const result = await api("/muse/reply", {
      method: "POST",
      body: JSON.stringify({ id: lastPendingId, text }),
    });
    if (!result.ok)
      throw new Error("That request is no longer waiting for a reply.");
    $("reply").value = "";
    lastPendingId = 0;
    await chrome.storage.local.set({ [PENDING_KEY]: 0 });
    await refresh();
  } catch (error) {
    $("error").textContent = error.message;
  }
});

$("refreshBtn").addEventListener("click", refresh);
refresh();
