"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const {
  MuseBridge,
  BRIDGE_ORIGIN,
  BRIDGE_EDGE_ORIGIN,
} = require("../app/muse-provider");
const {
  HOST_NAME,
  originFromArgv,
  isNativeHostLaunch,
  encodeMessage,
  createDecoder,
  relay,
  hostManifest,
  nativeHostManifestPaths,
} = require("../app/native-host");

test("native host framing round-trips split chunks", () => {
  const seen = [];
  const decode = createDecoder((message) => seen.push(message));
  const framed = encodeMessage({ id: 1, path: "/pair/auto" });
  decode(framed.subarray(0, 3));
  decode(framed.subarray(3));
  assert.deepEqual(seen, [{ id: 1, path: "/pair/auto" }]);
});

test("native host launch detection reads the browser origin argument", () => {
  assert.equal(originFromArgv(["app", BRIDGE_ORIGIN + "/"]), BRIDGE_ORIGIN);
  assert.equal(
    originFromArgv(["app", BRIDGE_EDGE_ORIGIN + "/"]),
    BRIDGE_EDGE_ORIGIN,
  );
  assert.equal(isNativeHostLaunch(["app", "--native-host"]), true);
  assert.equal(isNativeHostLaunch(["app"]), false);
});

test("host manifest only allows the bridge extension origins", () => {
  const manifest = hostManifest("C:\\MuseDesktop\\MuseDesktop.exe");
  assert.equal(manifest.name, HOST_NAME);
  assert.equal(manifest.type, "stdio");
  assert.deepEqual(manifest.allowed_origins, [
    BRIDGE_ORIGIN + "/",
    BRIDGE_EDGE_ORIGIN + "/",
  ]);
  const windows = nativeHostManifestPaths({
    platform: "win32",
    manifestDir: "C:\\data",
  });
  assert.equal(windows.length, 1);
  assert.match(windows[0], /com\.musedesktop\.bridge\.json$/);
});

test("relay pairs through the bridge and rejects other origins and paths", async (t) => {
  const bridge = new MuseBridge({});
  const server = bridge.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => server.close());
  const port = server.address().port;
  const paired = await relay(
    { id: 7, method: "POST", path: "/pair/auto", body: {} },
    { origin: BRIDGE_EDGE_ORIGIN, port },
  );
  assert.equal(paired.id, 7);
  assert.equal(paired.status, 200);
  assert.ok(paired.body.token);
  const status = await relay(
    { id: 8, method: "GET", path: "/muse/status", token: paired.body.token },
    { origin: BRIDGE_EDGE_ORIGIN, port },
  );
  assert.equal(status.status, 200);
  assert.equal(
    (
      await relay(
        { path: "/pair/auto" },
        { origin: "chrome-extension://aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", port },
      )
    ).status,
    403,
  );
  assert.equal(
    (await relay({ path: "/etc/passwd" }, { origin: BRIDGE_ORIGIN, port }))
      .status,
    404,
  );
});
