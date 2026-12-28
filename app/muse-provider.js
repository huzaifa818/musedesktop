// Muse provider: no API key. Tasks go to the paired Muse Chrome extension
// through the localhost bridge; replies may carry a musedesktop-actions block
// whose steps run through the same desktop driver as every other provider.
const crypto = require("node:crypto");
const http = require("node:http");
const { Speech, noTranscript } = require("./speech");
const { validate, maxRounds, LocalCommands } = require("./commands");
const { View } = require("./zoom");

const PORT = Number(process.env.MUSEDESKTOP_PORT || 8766);
const PAIRING_MAX_FAILURES = 5;
const PAIRING_WINDOW_MS = 60_000;
const PAIRING_LOCK_MS = 60_000;
const hash = (v) => crypto.createHash("sha256").update(String(v)).digest("hex");
const safeEqual = (a, b) =>
  a.length === b.length &&
  crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

class MuseBridge {
  constructor({
    tokenHash = null,
    onTokenHash = null,
    pairingState = null,
    onPairingState = null,
  } = {}) {
    this.queue = [];
    this.queueEpoch = crypto.randomUUID();
    this.waiters = new Map();
    this.pairing = null;
    this.tokenHash = tokenHash;
    this.onTokenHash = onTokenHash;
    this.pairingState = {
      failures: Number.isSafeInteger(pairingState?.failures)
        ? Math.max(0, Math.min(PAIRING_MAX_FAILURES, pairingState.failures))
        : 0,
      windowStartedAt: Number.isFinite(pairingState?.windowStartedAt)
        ? Math.max(0, pairingState.windowStartedAt)
        : 0,
      lockedUntil: Number.isFinite(pairingState?.lockedUntil)
        ? Math.max(0, pairingState.lockedUntil)
        : 0,
    };
    this.onPairingState = onPairingState;
    this.lastHeartbeat = 0;
    this.server = null;
    this.nextId = 1;
  }
  savePairingState() {
    this.onPairingState?.({ ...this.pairingState });
  }
  pairingLockout(now = Date.now()) {
    if (this.pairingState.lockedUntil > now)
      return Math.ceil((this.pairingState.lockedUntil - now) / 1000);
    if (
      this.pairingState.windowStartedAt &&
      now - this.pairingState.windowStartedAt >= PAIRING_WINDOW_MS
    ) {
      this.pairingState = {
        failures: 0,
        windowStartedAt: now,
        lockedUntil: 0,
      };
      this.savePairingState();
    }
    return 0;
  }
  failedPairing(now = Date.now()) {
    this.pairingLockout(now);
    if (!this.pairingState.windowStartedAt)
      this.pairingState.windowStartedAt = now;
    this.pairingState.failures++;
    if (this.pairingState.failures >= PAIRING_MAX_FAILURES) {
      this.pairingState.failures = PAIRING_MAX_FAILURES;
      this.pairingState.lockedUntil = now + PAIRING_LOCK_MS;
    }
    this.savePairingState();
    return this.pairingState.lockedUntil > now
      ? Math.ceil((this.pairingState.lockedUntil - now) / 1000)
      : 0;
  }
  resetPairingFailures() {
    this.pairingState = {
      failures: 0,
      windowStartedAt: 0,
      lockedUntil: 0,
    };
    this.savePairingState();
  }
  startPairing() {
    const code = String(crypto.randomInt(100000, 1000000));
    this.pairing = {
      codeHash: hash(code),
      expiresAt: Date.now() + 5 * 60_000,
      attempts: 0,
    };
    return code;
  }
  paired() {
    return Boolean(this.tokenHash);
  }
  connected() {
    return this.paired() && Date.now() - this.lastHeartbeat < 5 * 60_000;
  }
  status() {
    return this.connected()
      ? "connected"
      : this.paired()
        ? "reconnecting"
        : "waiting";
  }
  async ask(text, { timeoutMs = 180_000, image = null, signal } = {}) {
    if (signal?.aborted) return Promise.reject(Error("Cancelled"));
    const id = this.nextId++;
    const reply = new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.waiters.delete(id);
        reject(
          Error(
            "Muse did not reply in time. Check the extension is connected.",
          ),
        );
      }, timeoutMs);
      const onAbort = () => {
        clearTimeout(timer);
        this.waiters.delete(id);
        reject(Error("Cancelled"));
      };
      if (signal?.aborted) return onAbort();
      signal?.addEventListener("abort", onAbort, { once: true });
      this.waiters.set(id, {
        resolve: (v) => {
          clearTimeout(timer);
          signal?.removeEventListener("abort", onAbort);
          resolve(v);
        },
      });
    });
    this.queue.push({
      id,
      from: "huzaifa",
      kind: "chat",
      text: String(text),
      ...(image ? { image } : {}),
      at: Date.now(),
    });
    if (this.queue.length > 200) this.queue.splice(0, this.queue.length - 200);
    return reply;
  }
  handleReply(id, text) {
    const messageId = Number(id);
    if (!Number.isSafeInteger(messageId) || messageId < 1) return false;
    const waiter = this.waiters.get(messageId);
    if (!waiter) return false;
    this.waiters.delete(messageId);
    waiter.resolve(String(text || ""));
    return true;
  }
  listen(port = PORT) {
    if (this.server) return this.server;
    this.serverError = null;
    const extensionOrigins = new Set([
      "chrome-extension://peepoimgofiaeppbeoipiemipdgfofhf",
      "chrome-extension://caidcaemelnpopmfhimlhcnnhahccjmd",
      "chrome-extension://jnakhhjmpmoohbjgfccbccfoifnmbdjd",
    ]);
    const send = (req, res, code, body) => {
      const origin = req.headers.origin;
      const headers = {
        "content-type": "application/json",
        "cache-control": "no-store",
        vary: "Origin",
      };
      if (origin && extensionOrigins.has(origin)) {
        headers["access-control-allow-origin"] = origin;
        headers["access-control-allow-methods"] = "GET, POST, OPTIONS";
        headers["access-control-allow-headers"] = "Authorization, Content-Type";
        headers["access-control-max-age"] = "600";
      }
      res.writeHead(code, headers);
      res.end(body === null ? undefined : JSON.stringify(body));
    };
    this.server = http.createServer((req, res) => {
      const origin = req.headers.origin;
      if (origin && !extensionOrigins.has(origin))
        return send(req, res, 403, { error: "origin_not_allowed" });
      if (req.method === "OPTIONS") {
        if (!origin || !extensionOrigins.has(origin))
          return send(req, res, 403, { error: "origin_not_allowed" });
        return send(req, res, 204, null);
      }
      const url = new URL(req.url, "http://127.0.0.1");
      let raw = "";
      req.on("data", (c) => {
        raw += c;
        if (raw.length > 2_000_000) req.destroy();
      });
      req.on("end", () => {
        let body = {};
        try {
          body = raw ? JSON.parse(raw) : {};
        } catch {
          return send(req, res, 400, { error: "bad_json" });
        }
        if (req.method === "POST" && url.pathname === "/pair/confirm") {
          const now = Date.now();
          const retryAfterSeconds = this.pairingLockout(now);
          if (retryAfterSeconds)
            return send(req, res, 429, {
              error: "pairing_locked",
              retryAfterSeconds,
              message:
                "Too many incorrect codes. Try pairing again after the lockout.",
            });
          if (!this.pairing || this.pairing.expiresAt < now)
            return send(req, res, 410, { error: "pairing_expired" });
          if (!safeEqual(hash(body.code || ""), this.pairing.codeHash)) {
            const retryAfter = this.failedPairing(now);
            if (retryAfter)
              return send(req, res, 429, {
                error: "pairing_locked",
                retryAfterSeconds: retryAfter,
                message:
                  "Too many incorrect codes. Try pairing again after the lockout.",
              });
            return send(req, res, 401, {
              error: "pairing_code_mismatch",
              attemptsRemaining:
                PAIRING_MAX_FAILURES - this.pairingState.failures,
            });
          }
          const token = crypto.randomBytes(32).toString("hex");
          this.tokenHash = hash(token);
          this.onTokenHash?.(this.tokenHash);
          this.pairing = null;
          this.resetPairingFailures();
          this.lastHeartbeat = now;
          return send(req, res, 200, { ok: true, token });
        }
        const token = (req.headers.authorization || "").replace(
          /^Bearer\s+/i,
          "",
        );
        if (!this.tokenHash || !safeEqual(hash(token), this.tokenHash))
          return send(req, res, 401, { error: "auth_required" });
        this.lastHeartbeat = Date.now();
        if (req.method === "POST" && url.pathname === "/muse/disconnect") {
          this.tokenHash = null;
          this.onTokenHash?.(null);
          this.lastHeartbeat = 0;
          this.queue = [];
          this.queueEpoch = crypto.randomUUID();
          for (const id of this.waiters.keys())
            this.handleReply(id, "Muse extension disconnected.");
          return send(req, res, 200, { ok: true, paired: false });
        }
        if (url.pathname === "/muse/heartbeat")
          return send(req, res, 200, {
            ok: true,
            paired: true,
            connectionState: "connected",
          });
        if (url.pathname === "/muse/status")
          return send(req, res, 200, {
            ok: true,
            paired: true,
            connectionState: this.status(),
          });
        if (url.pathname === "/muse/queue") {
          const rawSince = url.searchParams.get("since");
          const since = rawSince === null ? 0 : Number(rawSince);
          if (!Number.isSafeInteger(since) || since < 0)
            return send(req, res, 400, { error: "invalid_since" });
          const messages = this.queue.filter((m) => m.id > since);
          const latestId = this.nextId - 1;
          const oldestId = this.queue[0]?.id ?? latestId + 1;
          const cursor = messages.length
            ? messages[messages.length - 1].id
            : Math.max(since, latestId);
          return send(req, res, 200, {
            ok: true,
            queueEpoch: this.queueEpoch,
            messages,
            items: messages,
            cursor,
            oldestId,
            latestId,
            truncated: since > 0 && since < oldestId - 1,
          });
        }
        if (url.pathname === "/muse/reply")
          return send(req, res, 200, {
            ok: this.handleReply(body.id, body.text),
          });
        return send(req, res, 404, { error: "not_found" });
      });
    });
    const server = this.server;
    server.once("error", (error) => {
      this.serverError = error;
      if (this.server === server) this.server = null;
      console.error("MuseDesktop local bridge failed:", error.message);
    });
    server.listen(port, "127.0.0.1");
    return server;
  }
  close(callback) {
    const server = this.server;
    this.server = null;
    if (server?.listening) server.close(callback);
    else callback?.();
  }
}

function parseActions(reply) {
  const text = String(reply || "");
  const match = text.match(/```musedesktop-actions\s*([\s\S]*?)```/);
  if (!match) return { text, actions: [] };
  try {
    const parsed = JSON.parse(match[1]);
    const actions = Array.isArray(parsed)
      ? parsed
      : parsed.steps || parsed.actions || [];
    return { text: text.replace(match[0], "").trim(), actions };
  } catch {
    return { text, actions: [] };
  }
}
const romanUrduWords = [
  "karo",
  "kar do",
  "krdo",
  "banao",
  "kholo",
  "mujhe",
  "mera",
  "meri",
  "mere",
  "desktop par",
  "nahi",
  "nahin",
  "haan",
  "hai",
  "hain",
  "hy",
  "karna",
  "krna",
  "chahiye",
  "batao",
  "btao",
  "dikhao",
  "kya",
  "kaise",
  "kahan",
  "theek",
  "acha",
  "yar",
  "yr",
];
const romanUrduPattern = new RegExp(
  "\\b(?:" + romanUrduWords.join("|") + ")\\b",
  "i",
);
const detectLanguage = (text) => {
  const value = String(text);
  if (/[\u0600-\u06FF]/u.test(value)) return "ur";
  return romanUrduPattern.test(value) ? "roman-urdu" : "en";
};
const instructions = [
  "You are Muse inside MuseDesktop, controlling this Windows desktop.",
  "Answer in text only. Never speak, play generated audio, create voice replies or send voice notes.",
  "Use the same language and writing system as the user’s latest request: English, Urdu script, or Roman Urdu.",
  "Do not turn a question into an action. Only perform actions the user actually requested.",
  "To act, include exactly one fenced block:",
  "```musedesktop-actions",
  '[{"action":"open","text":"chrome","effect":"none"}]',
  "```",
  "Actions: open (listed app/folder name in text), move, click, double_click,",
  "right_click, scroll, press (key/chord in text), type (text), wait, label, box.",
  "Every step needs effect: none, pay, delete, send, move, run or agree.",
  "Positions x,y are 0-1000 on each axis of the screenshot you were sent.",
  "Send 1-8 steps, then you will get a fresh screenshot and the result.",
  "When the task is finished, reply with plain text only, no action block.",
].join("\n");

// Same client shape as ChatCompletions: ask/audio/close/fail/interrupt, with
// status/done/error/act/frame callbacks supplied by main.js.
class Muse {
  constructor(key, callbacks) {
    Object.assign(this, callbacks);
    this.shortcuts ??= new LocalCommands();
    this.bridge = callbacks.museBridge || new MuseBridge();
    this.bridge.listen();
    this.history = [];
    this.speech = new Speech(
      () => {
        this.interrupt();
        this.status("Listening…");
      },
      (audio, pending) => this.ask(null, audio, pending),
      this.prepare,
      24000,
      this.working,
    );
  }
  audio(data) {
    if (this.closed) return;
    this.speech.push(data);
  }
  async ask(text, audio, pending) {
    if (this.closed) return;
    this.turn?.abort();
    const turn = pending?.controller ?? new AbortController();
    this.turn = turn;
    try {
      if (audio && this.speech.recognize) {
        this.arm?.();
        this.status("Transcribing locally…");
        text = await this.speech.transcript(audio, turn.signal, pending);
        if (turn.signal.aborted) return;
        if (!text) return noTranscript(this, pending);
        this.partial?.(text);
        const workflow = this.workflow?.(text);
        if (workflow) {
          const result = await workflow;
          if (!turn.signal.aborted) this.done(result);
          return;
        }
        const step = this.shortcuts.match(text, this.language);
        const numbered = this.numbers?.(text);
        if (numbered) {
          const result = await numbered;
          if (!turn.signal.aborted) this.done(result);
          return;
        }
        if (step) {
          const result = await this.act(validate([step]), true);
          if (turn.signal.aborted) return;
          this.shortcuts.completed(step);
          this.done(result || "Done · " + text);
          return;
        }
        if (this.point && (await this.point(text))) {
          if (!turn.signal.aborted) this.done("Marked");
          return;
        }
        audio = null;
      }
      if (this.bridge.serverError)
        throw Error(
          this.bridge.serverError.code === "EADDRINUSE"
            ? "Port 8766 is already in use. Close the other app using it, then restart MuseDesktop."
            : "The local extension bridge could not start. Restart MuseDesktop and try again.",
        );
      if (!this.bridge.paired()) {
        const code = this.bridge.startPairing();
        throw Error(
          "Pair the MuseDesktop Bridge extension first. Pairing code: " +
            code +
            " (valid 5 minutes). Open the extension in Chrome and enter it.",
        );
      }
      const view = new View(this);
      let note = "";
      for (let round = 0; round < maxRounds; round++) {
        if (turn.signal.aborted) return;
        this.arm?.();
        this.status(round ? "Looking…" : "Thinking…");
        let image = null;
        let hint = "";
        try {
          const shot = await view.read(() => !turn.signal.aborted);
          image = shot?.image || null;
          hint = shot?.hint || "";
        } catch {
          image = null;
        }
        if (turn.signal.aborted) return;
        const languageRule = {
          en: "For this request, reply in English.",
          ur: "For this request, use natural Urdu in Urdu script.",
          "roman-urdu":
            "For this request, use natural Roman Urdu, not Urdu script.",
        }[detectLanguage(text)];
        const prompt = [
          instructions,
          languageRule,
          this.preferences || "",
          "Request: " + text,
          note ? "Previous result: " + note : "",
          hint ? "Screen controls: " + hint : "",
          image
            ? "A screenshot of the current screen is attached to this task."
            : "No screenshot available; use open/press/type steps only.",
        ]
          .filter(Boolean)
          .join("\n\n");
        this.status("Thinking…");
        const reply = await this.bridge.ask(prompt, {
          image,
          signal: turn.signal,
        });
        if (turn.signal.aborted) return;
        const { text: answer, actions } = parseActions(reply);
        if (!actions.length) {
          this.done(answer || "Done");
          return;
        }
        let steps;
        try {
          steps = view.resolve(actions).steps;
        } catch (e) {
          note = "Invalid steps, nothing ran: " + e.message;
          continue;
        }
        this.status("Working…");
        const result = await view.act(steps);
        if (turn.signal.aborted) return;
        note = result || "Executed";
        if (answer) note += " · " + answer;
      }
      this.done("Paused · Too many steps. Ask again to continue.");
    } catch (e) {
      if (turn.signal.aborted) return;
      this.fail(e.message);
    }
  }
  interrupt() {
    this.turn?.abort();
    this.speech.reset();
    this.cancel?.();
  }
  close() {
    this.closed = true;
    this.turn?.abort();
    this.speech.reset();
    this.history = [];
  }
  fail(message) {
    if (this.closed) return;
    this.close();
    this.error(message);
  }
}

module.exports = { Muse, MuseBridge, parseActions, detectLanguage, PORT };
