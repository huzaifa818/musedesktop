const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = require("../package.json");
const main = fs.readFileSync(path.join(__dirname, "../app/main.js"), "utf8");

test("MuseDesktop 1.0.2 is packaged for Windows only", () => {
  assert.equal(root.version, "1.0.2");
  assert.deepEqual(root.os, ["win32"]);
  assert.equal(root.build.win.icon, "assets/icon.ico");
  assert.deepEqual(root.build.win.target, ["nsis", "zip"]);
  assert.match(root.build.artifactName, /-win-\$\{arch\}/);
  assert.match(
    root.build.win.nsis?.artifactName || root.build.nsis.artifactName,
    /-win-\$\{arch\}-Setup\.exe/,
  );
  assert.match(main, /process\.platform !== "win32"/);
  assert.match(
    main,
    /MuseDesktop 1\.0\.2 supports Windows 10 and Windows 11 only/,
  );
});
