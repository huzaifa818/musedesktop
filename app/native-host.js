"use strict";
// Native-messaging bridge between the Muse bridge extension (Edge/Chrome)
// and the MuseDesktop bridge server on 127.0.0.1.
//
// The official Muse extension has no localhost handshake, and an extension
// page fetching 127.0.0.1 is subject to CORS and Private Network Access
// preflights. Native messaging avoids both: the browser only starts this
// host for the extension ids in the host manifest's allowed_origins, and
// passes that origin as a launch argument, which is checked again here.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFile } = require("node:child_process");
const { BRIDGE_ORIGINS, PORT } = require("./muse-provider");

const HOST_NAME = "com.musedesktop.bridge";
const ALLOWED_PATHS = new Set([
  "/pair/auto",
  "/muse/disconnect",
  "/muse/heartbeat",
  "/muse/status",
  "/muse/queue",
  "/muse/reply",
]);
const MAX_MESSAGE_BYTES = 1024 * 1024;

function originFromArgv(argv = []) {
  return (
    argv
      .find((arg) =>
        BRIDGE_ORIGINS.some((origin) => arg === origin || arg === origin + "/"),
      )
      ?.replace(/\/$/, "") || null
  );
}

function isNativeHostLaunch(argv = []) {
  return argv.includes("--native-host") || Boolean(originFromArgv(argv));
}

function encodeMessage(message) {
  const body = Buffer.from(JSON.stringify(message), "utf8");
  const header = Buffer.alloc(4);
  header.writeUInt32LE(body.length, 0);
  return Buffer.concat([header, body]);
}

function createDecoder(onMessage) {
  let buffer = Buffer.alloc(0);
  return (chunk) => {
    buffer = Buffer.concat([buffer, chunk]);
    while (buffer.length >= 4) {
      const length = buffer.readUInt32LE(0);
      if (length > MAX_MESSAGE_BYTES)
        throw new Error("native message too large");
      if (buffer.length < 4 + length) return;
      const body = buffer.subarray(4, 4 + length);
      buffer = buffer.subarray(4 + length);
      onMessage(JSON.parse(body.toString("utf8")));
    }
  };
}

async function relay(message, { origin, port = PORT, fetchImpl = fetch } = {}) {
  const id = message?.id ?? null;
  if (!BRIDGE_ORIGINS.includes(origin))
    return { id, status: 403, body: { error: "origin not allowed" } };
  const pathname = String(message?.path || "").split("?")[0];
  if (!ALLOWED_PATHS.has(pathname))
    return { id, status: 404, body: { error: "path not allowed" } };
  const method = message.method === "GET" ? "GET" : "POST";
  try {
    const response = await fetchImpl(
      `http://127.0.0.1:${port}${message.path}`,
      {
        method,
        headers: {
          origin,
          "content-type": "application/json",
          ...(message.token
            ? { authorization: `Bearer ${message.token}` }
            : {}),
        },
        ...(method === "POST"
          ? { body: JSON.stringify(message.body ?? {}) }
          : {}),
      },
    );
    const text = await response.text();
    let body = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = { error: text };
    }
    return { id, status: response.status, body };
  } catch (error) {
    return {
      id,
      status: 0,
      body: { error: `bridge unreachable: ${error.message}` },
    };
  }
}

function runNativeHost({
  input = process.stdin,
  output = process.stdout,
  argv = process.argv,
  port = PORT,
} = {}) {
  const origin = originFromArgv(argv);
  const decode = createDecoder((message) => {
    relay(message, { origin, port }).then((response) =>
      output.write(encodeMessage(response)),
    );
  });
  input.on("data", (chunk) => {
    try {
      decode(chunk);
    } catch {
      input.destroy();
    }
  });
}

function hostManifest(exePath) {
  return {
    name: HOST_NAME,
    description: "MuseDesktop bridge for the Muse extension",
    path: exePath,
    type: "stdio",
    allowed_origins: BRIDGE_ORIGINS.map((origin) => origin + "/"),
  };
}

function nativeHostManifestPaths({
  platform = process.platform,
  home = os.homedir(),
  manifestDir,
} = {}) {
  if (platform === "win32")
    return [path.join(manifestDir, HOST_NAME + ".json")];
  if (platform === "darwin") {
    return [
      path.join(
        home,
        "Library/Application Support/Google/Chrome/NativeMessagingHosts",
        HOST_NAME + ".json",
      ),
      path.join(
        home,
        "Library/Application Support/Microsoft Edge/NativeMessagingHosts",
        HOST_NAME + ".json",
      ),
    ];
  }
  return [
    path.join(
      home,
      ".config/google-chrome/NativeMessagingHosts",
      HOST_NAME + ".json",
    ),
    path.join(
      home,
      ".config/microsoft-edge/NativeMessagingHosts",
      HOST_NAME + ".json",
    ),
  ];
}

async function registerNativeHost({
  exePath,
  manifestDir,
  platform = process.platform,
  home,
  execFileImpl = execFile,
} = {}) {
  const manifest = JSON.stringify(hostManifest(exePath), null, 2);
  const paths = nativeHostManifestPaths({ platform, home, manifestDir });
  for (const file of paths) {
    await fs.promises.mkdir(path.dirname(file), { recursive: true });
    await fs.promises.writeFile(file, manifest);
  }
  if (platform === "win32") {
    const keys = [
      `HKCU\\Software\\Google\\Chrome\\NativeMessagingHosts\\${HOST_NAME}`,
      `HKCU\\Software\\Microsoft\\Edge\\NativeMessagingHosts\\${HOST_NAME}`,
    ];
    await Promise.all(
      keys.map(
        (key) =>
          new Promise((resolve, reject) => {
            execFileImpl(
              "reg",
              ["add", key, "/ve", "/t", "REG_SZ", "/d", paths[0], "/f"],
              (error) => (error ? reject(error) : resolve()),
            );
          }),
      ),
    );
  }
  return paths;
}

module.exports = {
  HOST_NAME,
  ALLOWED_PATHS,
  originFromArgv,
  isNativeHostLaunch,
  encodeMessage,
  createDecoder,
  relay,
  runNativeHost,
  hostManifest,
  nativeHostManifestPaths,
  registerNativeHost,
};
