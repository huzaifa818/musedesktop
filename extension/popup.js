'use strict';
const BASE = 'http://127.0.0.1:8766';
const $ = (id) => document.getElementById(id);
let lastId = 0;
const lastIdReady = chrome.storage.local.get('musedesktopPopupLastId').then((stored) => {
  if (Number.isInteger(stored.musedesktopPopupLastId) && stored.musedesktopPopupLastId > 0) lastId = stored.musedesktopPopupLastId;
}).catch(() => {});
async function token() { return (await chrome.storage.local.get('musedesktopToken')).musedesktopToken || ''; }
async function api(path, options = {}) {
  const t = await token();
  const res = await fetch(BASE + path, { ...options, signal: AbortSignal.timeout(5000), headers: { 'content-type': 'application/json', ...(t ? { authorization: `Bearer ${t}` } : {}) } });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `HTTP ${res.status}`);
  return body;
}
let refreshing = false;
async function refresh() {
  await lastIdReady;
  if (refreshing) return; // concurrent refresh appended queue rows twice
  refreshing = true;
  try {
    if (!(await token())) { $('status').textContent = 'Not paired yet. Open MuseDesktop, right-click the orb, open Settings for the pairing code.'; return; }
    await api('/muse/heartbeat', { method: 'POST', body: '{}' });
    $('pairSection').hidden = true; $('mainSection').hidden = false;
    $('status').textContent = 'Connected to MuseDesktop. Auto-connect is on.';
    let { messages, latestId } = await api(`/muse/queue?since=${lastId}`);
if (Number.isInteger(latestId) && latestId < lastId) { lastId = 0; await chrome.storage.local.set({ musedesktopPopupLastId: 0 }); ({ messages } = await api('/muse/queue?since=0')); }
    for (const m of messages) {
      lastId = Math.max(lastId, m.id);
  chrome.storage.local.set({ musedesktopPopupLastId: lastId });
      const li = document.createElement('li');
      li.textContent = `${m.from} (${m.kind}): ${m.text}`;
      if (m.kind === 'voice-note' && m.audioId) {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'ghost';
        b.textContent = `Play voice note (${m.durationSeconds || '?'}s)`;
        b.addEventListener('click', async () => {
          const note = await api(`/muse/voice-note/${m.audioId}`);
          const audio = new Audio(note.dataUrl); await audio.play();
        });
        li.appendChild(document.createElement('br')); li.appendChild(b);
      }
      $('queue').appendChild(li);
    }
    chrome.runtime.sendMessage({ type: 'heartbeat' }).catch(() => {});
  } catch (err) {
    if (err.message === 'auth_required') {
      // Token revoked/expired: offer pairing again instead of claiming
      // the app is unreachable while hiding the pair section.
      await chrome.storage.local.remove('musedesktopToken');
      $('pairSection').hidden = false; $('mainSection').hidden = true;
      $('status').textContent = 'Pairing expired. Enter the code from MuseDesktop Settings to pair again.';
    } else {
      $('status').textContent = err.message === 'auth_locked'
        ? 'Too many attempts. Wait a minute; pairing is still saved and will reconnect automatically.'
        : 'MuseDesktop app is not reachable. Open the app; pairing is saved and this extension will reconnect automatically.';
    }
    $('error').textContent = err.message;
  } finally { refreshing = false; }
}
let pairing = false;
$('pairBtn').addEventListener('click', async () => {
  if (pairing) return; // double-click: second confirm fails on consumed code
  const code = $('pairCode').value.replace(/\D/g, '');
  if (code.length !== 6) { $('error').textContent = 'Enter the 6-digit code from MuseDesktop Settings.'; return; }
  pairing = true; $('pairBtn').disabled = true;
  try {
    const res = await fetch(`${BASE}/pair/confirm`, { method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(5000),
      body: JSON.stringify({ code, deviceName: 'MuseDesktop Chrome Extension' }) });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error || 'Pairing failed');
    await chrome.storage.local.set({ musedesktopToken: body.token });
    $('error').textContent = '';
    await refresh();
  } catch (err) { $('error').textContent = `Pairing failed: ${err.message}`; }
  finally { pairing = false; $('pairBtn').disabled = false; }
});
$('sendBtn').addEventListener('click', async () => {
  const text = $('reply').value.trim(); if (!text) return;
  await api('/muse/reply', { method: 'POST', body: JSON.stringify({ text }) });
  $('reply').value = ''; await refresh();
});
$('refreshBtn').addEventListener('click', refresh);
refresh();
