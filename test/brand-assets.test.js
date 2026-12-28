const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const read = (name) => fs.readFileSync(path.join(root, name));

test("the new Muse M artwork is the single source for app and website branding", () => {
  const app = read("assets/icon.svg").toString("utf8");
  const website = read("docs/icon.svg").toString("utf8");
  const wallpapers = read("docs/wallpapers/icon.svg").toString("utf8");

  assert.equal(website, app);
  assert.equal(wallpapers, app);
  assert.match(app, /#43C5EC/);
  assert.match(app, /#167DE6/);
  assert.match(app, /#064DC8/);
  assert.match(app, /<path fill="#FFFFFF"/);
  assert.doesNotMatch(app, /#3844df|#b8ebff/i);
});

test("the Windows app, installer, taskbar and tray use the new icon family", () => {
  const pkg = JSON.parse(read("package.json").toString("utf8"));
  assert.equal(pkg.build.icon, "assets/icon.png");
  assert.equal(pkg.build.win.icon, "assets/icon.ico");

  const png = read("assets/icon.png");
  assert.equal(png.toString("hex", 0, 8), "89504e470d0a1a0a");
  assert.equal(png.readUInt32BE(16), 1024);
  assert.equal(png.readUInt32BE(20), 1024);

  const tray = read("assets/tray.png");
  assert.equal(tray.toString("hex", 0, 8), "89504e470d0a1a0a");
  assert.equal(tray.readUInt32BE(16), 36);
  assert.equal(tray.readUInt32BE(20), 36);

  const ico = read("assets/icon.ico");
  assert.equal(ico.readUInt16LE(0), 0);
  assert.equal(ico.readUInt16LE(2), 1);
  assert.equal(ico.readUInt16LE(4), 7);
  assert.equal(ico[6], 0); // 256-pixel frame is encoded as zero.
  assert.equal(ico[7], 0);
});
