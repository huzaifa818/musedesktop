// Muse provider: no API key. Tasks go to the paired Muse Chrome extension
// through the localhost bridge; replies may carry a musedesktop-actions block
// whose steps run through the same desktop driver as every other provider.
const crypto = require("node:crypto");
const http = require("node:http");
const { Speech, noTranscript } = require("./speech");
const { validate, maxRounds, LocalCommands } = require("./commands");
const { View } = require("./zoom");

const PORT = Number(process.env.MUSEDESKTOP_PORT || 8766);
const hash = (v) => crypto.createHash("sha256").update(String(v)).digest("hex");
const safeEqual = (a, b) =>
  a.length === b.length &&
  crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

class MuseBridge {
  constructor({ tokenHash = null, onTokenHash = null } = {}) {
    this.queue = [];
    this.waiters = new Map();
    this.pairing = null;
    this.tokenHash = tokenHash;
    this.onTokenHash = onTokenHash;
    this.lastHeartbeat = 0;
    this.server = null;
    this.nextId = 1;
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
    const waiter =
      this.waiters.get(Number(id)) || [...this.waiters.values()][0];
    if (!waiter) return false;
    this.waiters.clear();
    waiter.resolve(String(text || ""));
    return true;
  }
  listen(port = PORT) {
    if (this.server) return this.server;
    const send = (res, code, body) => {
      res.writeHead(code, { "content-type": "application/json" });
      res.end(JSON.stringify(body));
    };
    this.server = http.createServer((req, res) => {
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
          return send(res, 400, { error: "bad_json" });
        }
        if (req.method === "POST" && url.pathname === "/pair/confirm") {
          if (!this.pairing || this.pairing.expiresAt < Date.now())
            return send(res, 410, { error: "pairing_expired" });
          if (!safeEqual(hash(body.code || ""), this.pairing.codeHash)) {
            this.pairing.attempts = (this.pairing.attempts || 0) + 1;
            if (this.pairing.attempts >= 5) {
              this.pairing = null;
              return send(res, 429, {
                error: "pairing_locked",
                message:
                  "Too many incorrect codes. Start pairing again in MuseDesktop.",
              });
            }
            return send(res, 401, {
              error: "pairing_code_mismatch",
              attemptsRemaining: 5 - this.pairing.attempts,
            });
          }
          const token = crypto.randomBytes(32).toString("hex");
          this.tokenHash = hash(token);
          this.onTokenHash?.(this.tokenHash);
          this.pairing = null;
          this.lastHeartbeat = Date.now();
          return send(res, 200, { ok: true, token });
        }
        const token = (req.headers.authorization || "").replace(
          /^Bearer\s+/i,
          "",
        );
        if (!this.tokenHash || !safeEqual(hash(token), this.tokenHash))
          return send(res, 401, { error: "auth_required" });
        this.lastHeartbeat = Date.now();
        if (url.pathname === "/muse/heartbeat")
          return send(res, 200, {
            ok: true,
            paired: true,
            connectionState: "connected",
          });
        if (url.pathname === "/muse/status")
          return send(res, 200, {
            ok: true,
            paired: true,
            connectionState: this.status(),
          });
        if (url.pathname === "/muse/queue") {
          const rawSince = url.searchParams.get("since");
          const since = rawSince === null ? 0 : Number(rawSince);
          if (!Number.isInteger(since) || since < 0)
            return send(res, 400, { error: "invalid_since" });
          const messages = this.queue.filter((m) => m.id > since);
          // queue cursor
          const latestId = this.queue.length
            ? this.queue[this.queue.length - 1].id
            : 0;
          return send(res, 200, {
            ok: true,
            messages,
            items: messages,
            cursor: messages.length ? messages[messages.length - 1].id : since,
            latestId,
          });
        }
        if (url.pathname === "/muse/reply")
          return send(res, 200, { ok: this.handleReply(body.id, body.text) });
        return send(res, 404, { error: "not_found" });
      });
    });
    this.server.on("error", () => {});
    this.server.listen(port, "127.0.0.1");
    return this.server;
  }
  close() {
    this.server?.close();
    this.server = null;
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
const detectLanguage = (text) =>
  /\b(karo|banao|kholo|mujhe|mera|desktop par|nahi|haan)\b/i.test(String(text))
    ? "roman-urdu"
    : "en";

const instructions = [
  "You are Muse inside MuseDesktop, controlling this Windows desktop.",
  "Reply in the same language as the request: Roman Urdu for Roman Urdu, English for English.",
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
        const prompt = [
          instructions,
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
