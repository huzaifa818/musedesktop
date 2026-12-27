const test = require("node:test");
const assert = require("node:assert/strict");
const {
  readCursor,
  since,
  needsReset,
  reconcile,
} = require("../extension/queue-cursor");

test("a queue epoch detects restart even after IDs have reached the old cursor", () => {
  const previous = readCursor("old-process", 450);
  const queue = {
    queueEpoch: "new-process",
    latestId: 500,
    cursor: 500,
    messages: [{ id: 500, from: "huzaifa", text: "new request" }],
  };

  assert.equal(needsReset(queue, previous), true);
  const next = reconcile(queue, previous);
  assert.equal(next.restarted, true);
  assert.deepEqual(next.fresh, queue.messages);
  assert.deepEqual(next.cursor, { epoch: "new-process", id: 500 });
});

test("a first-run background worker adopts queue history without notifications", () => {
  const previous = readCursor("", 0);
  const queue = {
    queueEpoch: "process-a",
    latestId: 7,
    cursor: 7,
    messages: [{ id: 7, from: "huzaifa", text: "existing request" }],
  };

  assert.equal(since(previous), 0);
  const next = reconcile(queue, previous);
  assert.equal(next.firstRun, true);
  assert.deepEqual(next.fresh, []);
  assert.equal(next.cursor.id, 7);
});

test("the popup can show history on first run and does not duplicate a cursor", () => {
  const previous = readCursor("", 0);
  const queue = {
    queueEpoch: "process-a",
    latestId: 2,
    cursor: 2,
    messages: [
      { id: 1, from: "huzaifa", text: "first" },
      { id: 2, from: "huzaifa", text: "second" },
    ],
  };

  const first = reconcile(queue, previous, { notifyOnFirst: true });
  assert.equal(first.fresh.length, 2);

  const next = reconcile(
    { ...queue, messages: [], cursor: 1 },
    first.cursor,
  );
  assert.equal(next.restarted, false);
  assert.deepEqual(next.fresh, []);
  assert.equal(next.cursor.id, 2);
});

test("missing or malformed IDs never move the cursor backwards", () => {
  const next = reconcile(
    {
      queueEpoch: "process-a",
      latestId: 20,
      cursor: 4,
      messages: [{ id: Number.NaN, from: "huzaifa" }],
    },
    readCursor("process-a", 15),
  );
  assert.equal(next.cursor.id, 20);
  assert.deepEqual(next.fresh, []);
});

test("a truncated server queue is fetched again from the oldest retained message", () => {
  const previous = readCursor("process-a", 20);
  const queue = {
    queueEpoch: "process-a",
    latestId: 400,
    oldestId: 201,
    cursor: 400,
    truncated: true,
    messages: [],
  };
  assert.equal(needsReset(queue, previous), true);
  const full = {
    ...queue,
    truncated: false,
    messages: [{ id: 400, from: "huzaifa", text: "latest retained" }],
  };
  const next = reconcile(full, previous);
  assert.equal(next.fresh.length, 1);
  assert.equal(next.cursor.id, 400);
});
