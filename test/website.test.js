const test = require("node:test");
const assert = require("node:assert/strict");
const { existsSync, readFileSync } = require("node:fs");
const { join } = require("node:path");
const { version } = require("../package.json");

const docs = join(__dirname, "../docs");
const page = readFileSync(join(docs, "index.html"), "utf8");
const links = [...page.matchAll(/\s(?:href|src|poster)="([^"]+)"/g)].map(
  (match) => match[1],
);

test("every link inside the website leads somewhere", () => {
  const ids = new Set(
    [...page.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]),
  );
  for (const link of links) {
    if (/^https:/.test(link)) continue;
    const [file, hash] = link.split("#");
    if (file) assert.ok(existsSync(join(docs, file)), link);
    else assert.ok(ids.has(hash), hash);
  }
  for (const id of [
    "demo",
    "stargazing",
    "recording",
    "latency",
    "questions",
  ])
    assert.ok(ids.has(id), id);
});

test("the website offers only the current Windows installer and portable archive", () => {
  const downloads = links.filter(
    (link) => link.includes("/releases/") && link.includes("/download/"),
  );
  const base = `https://github.com/huzaifa818/musedesktop/releases/download/v${version}/MuseDesktop-${version}-`;
  assert.deepEqual(downloads, [
    base + "win-x64-Setup.exe",
    `https://github.com/huzaifa818/musedesktop/releases/download/v${version}/MuseDesktop-${version}-win-x64.zip`,
  ]);
  assert.match(page, new RegExp(`Version ${version.replaceAll(".", "\\.")},`));
  assert.match(page, /Windows 10 and Windows 11/);
  assert.doesNotMatch(page, /Skydive|macOS|AppImage|Apple silicon/);
});

test("package metadata and Electron builder targets are Windows-only", () => {
  const manifest = require("../package.json");
  assert.deepEqual(manifest.os, ["win32"]);
  assert.equal(manifest.build.mac, undefined);
  assert.equal(manifest.build.linux, undefined);
  assert.deepEqual(manifest.build.win.target, ["nsis", "zip"]);
});

test("the website loads nothing from other servers", () => {
  const loaded = [
    ...page.matchAll(
      /<(?:script|img|source|track|link rel="stylesheet")[^>]*\s(?:src|href)="([^"]+)"/g,
    ),
  ].map((match) => match[1]);
  assert.ok(loaded.length > 5);
  for (const file of loaded) assert.doesNotMatch(file, /^(?:https?:)?\/\//);
  for (const file of ["site.css", "site.js"])
    assert.doesNotMatch(
      readFileSync(join(docs, file), "utf8"),
      /https?:|fetch\(|XMLHttpRequest|sendBeacon/,
    );
});

test("release workflows verify all Windows assets and never overwrite a published release", () => {
  const release = readFileSync(
    join(__dirname, "../.github/workflows/release.yml"),
    "utf8",
  );
  const verify = readFileSync(
    join(__dirname, "../.github/workflows/verify-downloads.yml"),
    "utf8",
  );
  for (const file of [
    "dist/MuseDesktop-*-win-x64-Setup.exe",
    "dist/MuseDesktop-*-win-x64-Setup.exe.blockmap",
    "dist/MuseDesktop-*-win-x64.zip",
    "dist/latest.yml",
  ])
    assert.ok(release.includes(file), "release workflow: " + file);
  for (const name of [
    "$prefix-Setup.exe",
    "$prefix-Setup.exe.blockmap",
    "$prefix.zip",
    "latest.yml",
    "SHA256SUMS",
  ])
    assert.ok(verify.includes(name), "verify workflow: " + name);
  assert.match(
    release,
    /sha256sum "\$setup" "\$blockmap" "\$portable" latest\.yml/,
  );
  assert.match(release, /Refusing to overwrite published assets/);
  assert.doesNotMatch(release, /--clobber/);
  assert.match(verify, /pull_request:/);
  assert.match(verify, /v1\.0\.0/);
  assert.match(verify, /SHA-256 mismatch or missing checksum/);
});
