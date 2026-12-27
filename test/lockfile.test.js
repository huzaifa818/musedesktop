const { test } = require("node:test");
const assert = require("node:assert/strict");
const { checkLockfile, checkProject } = require("../scripts/check-lockfile");

const resolved = "https://registry.npmjs.org/@example/tool/-/tool-1.2.3.tgz";
const integrity = "sha512-" + Buffer.alloc(64).toString("base64");

function fixture(changes = {}) {
  return {
    lockfileVersion: 3,
    packages: {
      "": {},
      "node_modules/parent/node_modules/@example/tool": {
        version: "1.2.3",
        resolved,
        integrity,
        ...changes,
      },
    },
  };
}

test("the project and nested scoped registry packages pass before install", () => {
  checkProject();
  checkLockfile({}, fixture());
});

test("a dependency must match its own registry tarball and digest format", () => {
  for (const change of [
    { resolved: "file:../tool" },
    { resolved: resolved.replace(".org/", ".org.example/") },
    { resolved: resolved.replace("@example/", "@other/") },
    { resolved: resolved + "?extra" },
    { version: "1.2.4" },
    { link: true },
    { integrity: undefined },
    { integrity: "sha512-short" },
    { integrity: integrity.replace("sha512", "sha1") },
  ])
    assert.throws(() => checkLockfile({}, fixture(change)), /registry tarball/);
});

test("project and transitive install hooks require explicit review", () => {
  for (const hook of ["preinstall", "postinstall", "prepare"])
    assert.throws(
      () => checkLockfile({ scripts: { [hook]: "echo test" } }, fixture()),
      /project install hook/,
    );
  assert.throws(
    () => checkLockfile({}, fixture({ hasInstallScript: true })),
    /dependency install hook/,
  );
});

test("a missing package map or older lockfile cannot skip the checks", () => {
  assert.throws(
    () => checkLockfile({}, { lockfileVersion: 3 }),
    /root package/,
  );
  assert.throws(
    () => checkLockfile({}, { ...fixture(), lockfileVersion: 2 }),
    /v3 lockfile/,
  );
});

test("the lockfile root must match package identity, direct dependencies and platform", () => {
  const manifest = {
    name: "sample-app",
    version: "1.2.3",
    dependencies: { example: "1.2.3" },
    devDependencies: {},
    engines: { node: ">=22" },
    os: ["win32"],
  };
  const lock = fixture();
  lock.packages[""] = {
    name: "sample-app",
    version: "1.2.3",
    dependencies: { example: "1.2.3" },
    devDependencies: {},
    engines: { node: ">=22" },
    os: ["win32"],
  };
  checkLockfile(manifest, lock);
  for (const [key, value] of [
    ["name", "other-app"],
    ["version", "1.2.4"],
    ["dependencies", { other: "1.2.3" }],
    ["engines", { node: ">=18" }],
    ["os", ["darwin"]],
  ]) {
    const invalid = structuredClone(lock);
    invalid.packages[""][key] = value;
    assert.throws(
      () => checkLockfile(manifest, invalid),
      /lockfile root|operating-system|Node.js engine/,
    );
  }
});
