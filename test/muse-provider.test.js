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
  assert.equal(detectLanguage("Open YouTube"), "en");
});
test("permissions default allow", () => {
  assert.equal(reviewLevel({}), "never");
});
const { Muse } = require("../app/muse-provider");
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
