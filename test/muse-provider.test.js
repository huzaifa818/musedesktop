const test = require("node:test");
const assert = require("node:assert");
const {
  MuseBridge,
  parseActions,
  detectLanguage,
} = require("../app/muse-provider");
const { reviewLevel } = require("../app/providers");
test("muse bridge pairing and reply", async () => {
  const b = new MuseBridge();
  const code = b.startPairing();
  assert.match(code, /^\d{6}$/);
  const p = b.ask("Desktop par Test folder banao");
  assert.equal(b.queue[0].kind, "chat");
  b.handleReply(b.queue[0].id, "Done");
  assert.equal(await p, "Done");
});
test("parse actions and language", () => {
  const r = parseActions(
    'Done\n```musedesktop-actions\n[{"type":"open"}]\n```',
  );
  assert.equal(r.text, "Done");
  assert.equal(r.actions.length, 1);
  assert.equal(detectLanguage("Desktop par folder banao"), "roman-urdu");
  assert.equal(
    detectLanguage("Mujhe Chrome kholo aur YouTube open karo"),
    "roman-urdu",
  );
  assert.equal(detectLanguage("یہ فائل کھولو اور کروم کھول دو"), "ur");
  assert.equal(detectLanguage("Open YouTube"), "en");
});
test("permissions default allow", () => {
  assert.equal(reviewLevel({}), "never");
});
const { Muse } = require("../app/muse-provider");
test("an unpaired Muse request explains how to connect the official extension", async () => {
  let message = "";
  const bridge = {
    serverError: null,
    listen() {},
    paired: () => false,
    startPairing: () => "123456",
  };
  const client = new Muse("", {
    museBridge: bridge,
    status: () => {},
    prepare: () => {},
    error: (value) => {
      message = value;
    },
  });
  await client.ask("Explain this screen");
  assert.match(message, /official Muse from Meta Chrome extension/);
  assert.match(message, /Connect MuseDesktop/);
  assert.match(message, /123456/);
  assert.doesNotMatch(message, /MuseDesktop Bridge extension/);
});
test("muse client runs reply steps through act then done", async () => {
  const { MuseBridge } = require("../app/muse-provider");
  const bridge = new MuseBridge({ tokenHash: "x" });
  const acted = [];
  let doneText = "";
  const client = new Muse("", {
    museBridge: bridge,
    status: () => {},
    prepare: () => {},
    working: () => false,
    cancel: () => {},
    arm: () => {},
    frame: async () => "data:image/jpeg;base64,/9j/2Q==",
    bind: () => async (steps) => {
      acted.push(...steps);
      return "Executed";
    },
    observe: async () => "",
    act: async (steps) => {
      acted.push(...steps);
      return "Executed";
    },
    done: (t) => {
      doneText = t;
    },
    error: (t) => {
      throw Error(t);
    },
  });
  const asking = client.ask("Desktop par Test folder banao");
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(bridge.queue.length, 1);
  assert.match(bridge.queue[0].text, /Test folder/);
  bridge.handleReply(
    bridge.queue[0].id,
    '```musedesktop-actions\n[{"action":"open","text":"desktop","effect":"none"}]\n```',
  );
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(acted.length, 1);
  assert.equal(acted[0].action, "open");
  bridge.handleReply(bridge.queue[1].id, "Ho gaya, folder khul gaya.");
  await asking;
  assert.match(doneText, /Ho gaya/);
  client.close();
  bridge.close();
});

const crypto = require("node:crypto");
const { once } = require("node:events");

async function startBridge(bridge) {
  const server = bridge.listen(0);
  await once(server, "listening");
  const address = server.address();
  return {
    url: `http://127.0.0.1:${address.port}`,
    close: () =>
      new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      }),
  };
}

async function confirmPairing(url, code) {
  const response = await fetch(url + "/pair/confirm", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ code }),
  });
  return { status: response.status, body: await response.json() };
}

test("pairing failures remain rate-limited across regenerated codes and app restarts", async (t) => {
  let persisted;
  const first = new MuseBridge({
    onPairingState: (state) => {
      persisted = state;
    },
  });
  const running = await startBridge(first);
  t.after(running.close);

  let code = first.startPairing();
  for (let attempt = 1; attempt <= 5; attempt++) {
    const wrong = String(((Number(code) - 100000 + 1) % 900000) + 100000);
    const result = await confirmPairing(running.url, wrong);
    if (attempt < 5) {
      assert.equal(result.status, 401);
      assert.equal(result.body.attemptsRemaining, 5 - attempt);
      code = first.startPairing();
    } else {
      assert.equal(result.status, 429);
      assert.ok(result.body.retryAfterSeconds > 0);
    }
  }

  assert.equal(persisted.failures, 5);
  assert.ok(persisted.lockedUntil > Date.now());

  const restarted = new MuseBridge({ pairingState: persisted });
  const restartedServer = await startBridge(restarted);
  t.after(restartedServer.close);
  const validCode = restarted.startPairing();
  const locked = await confirmPairing(restartedServer.url, validCode);
  assert.equal(locked.status, 429);
  assert.equal(locked.body.error, "pairing_locked");

  restarted.pairingState = {
    failures: 5,
    windowStartedAt: Date.now() - 61_000,
    lockedUntil: Date.now() - 1,
  };
  const freshCode = restarted.startPairing();
  const unlocked = await confirmPairing(restartedServer.url, freshCode);
  assert.equal(unlocked.status, 200);
  assert.equal(unlocked.body.ok, true);
});

test("queue cursor exposes a process epoch and a stable latest ID", async (t) => {
  const token = "queue-cursor-test-token";
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  const bridge = new MuseBridge({ tokenHash });
  bridge.queue = Array.from({ length: 200 }, (_, index) => ({
    id: index + 201,
    from: "huzaifa",
    kind: "chat",
    text: "message " + (index + 201),
  }));
  bridge.nextId = 401;
  const running = await startBridge(bridge);
  t.after(running.close);

  const getQueue = async (since) => {
    const response = await fetch(running.url + "/muse/queue?since=" + since, {
      headers: { authorization: "Bearer " + token },
    });
    assert.equal(response.status, 200);
    return response.json();
  };

  const first = await getQueue(1);
  assert.match(first.queueEpoch, /^[0-9a-f-]{36}$/i);
  assert.equal(first.oldestId, 201);
  assert.equal(first.latestId, 400);
  assert.equal(first.cursor, 400);
  assert.equal(first.truncated, true);
  assert.equal(first.messages.length, 200);

  const caughtUp = await getQueue(400);
  assert.equal(caughtUp.queueEpoch, first.queueEpoch);
  assert.equal(caughtUp.latestId, 400);
  assert.equal(caughtUp.cursor, 400);
  assert.deepEqual(caughtUp.messages, []);
});

test("reply IDs resolve only their matching waiter", async () => {
  const bridge = new MuseBridge();
  const first = bridge.ask("first request");
  const second = bridge.ask("second request");
  const [firstId, secondId] = bridge.queue.map((message) => message.id);

  assert.equal(bridge.handleReply("not-an-id", "wrong"), false);
  assert.equal(bridge.handleReply(999999, "wrong"), false);
  assert.equal(bridge.waiters.size, 2);

  assert.equal(bridge.handleReply(secondId, "second answer"), true);
  assert.equal(await second, "second answer");
  assert.equal(bridge.waiters.has(firstId), true);
  assert.equal(bridge.handleReply(firstId, "first answer"), true);
  assert.equal(await first, "first answer");
  assert.equal(bridge.waiters.size, 0);
});

test("an already-cancelled request is never added to the extension queue", async () => {
  const bridge = new MuseBridge();
  const controller = new AbortController();
  controller.abort();

  await assert.rejects(
    bridge.ask("This request was cancelled", {
      signal: controller.signal,
    }),
    /Cancelled/,
  );
  assert.equal(bridge.queue.length, 0);
  assert.equal(bridge.waiters.size, 0);
});

test("Muse bridge CORS is restricted to the existing official extension", async (t) => {
  const bridge = new MuseBridge();
  const running = await startBridge(bridge);
  t.after(running.close);

  const allowed = await fetch(running.url + "/muse/status", {
    method: "OPTIONS",
    headers: {
      origin: "chrome-extension://jnakhhjmpmoohbjgfccbccfoifnmbdjd",
      "access-control-request-method": "POST",
      "access-control-request-headers": "authorization,content-type",
    },
  });
  assert.equal(allowed.status, 204);
  assert.equal(
    allowed.headers.get("access-control-allow-origin"),
    "chrome-extension://jnakhhjmpmoohbjgfccbccfoifnmbdjd",
  );
  assert.match(
    allowed.headers.get("access-control-allow-headers"),
    /authorization/i,
  );

  const rejected = await fetch(running.url + "/muse/status", {
    headers: { origin: "https://untrusted.example" },
  });
  assert.equal(rejected.status, 403);
  assert.equal((await rejected.json()).error, "origin_not_allowed");

  const obsolete = await fetch(running.url + "/muse/status", {
    headers: {
      origin: "chrome-extension://peepoimgofiaeppbeoipiemipdgfofhf",
    },
  });
  assert.equal(obsolete.status, 403);
  assert.equal((await obsolete.json()).error, "origin_not_allowed");
});

test("Muse bridge disconnect revokes the extension token and releases pending tasks", async (t) => {
  let savedTokenHash;
  const bridge = new MuseBridge({
    onTokenHash: (value) => {
      savedTokenHash = value;
    },
  });
  const running = await startBridge(bridge);
  t.after(running.close);

  const code = bridge.startPairing();
  const paired = await confirmPairing(running.url, code);
  assert.equal(paired.status, 200);
  const token = paired.body.token;
  assert.equal(typeof savedTokenHash, "string");

  const pending = bridge.ask("Open the browser");
  const disconnect = await fetch(running.url + "/muse/disconnect", {
    method: "POST",
    headers: {
      authorization: "Bearer " + token,
      "content-type": "application/json",
    },
    body: "{}",
  });
  assert.equal(disconnect.status, 200);
  assert.equal((await disconnect.json()).paired, false);
  assert.equal(savedTokenHash, null);
  assert.equal(await pending, "Muse extension disconnected.");
  assert.equal(bridge.paired(), false);

  const staleToken = await fetch(running.url + "/muse/status", {
    headers: { authorization: "Bearer " + token },
  });
  assert.equal(staleToken.status, 401);
});
