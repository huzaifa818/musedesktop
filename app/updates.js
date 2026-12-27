const fs = require("node:fs");
const path = require("node:path");
const { translate } = require("./i18n");
const repository = "huzaifa818/musedesktop";
const github = "https://github.com/" + repository + "/releases";
const catalog =
  "https://api.github.com/repos/" + repository + "/releases?per_page=30";
const day = 24 * 60 * 60 * 1000;
const versionPattern = /^(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})$/;
function newer(a, b) {
  const before = b.split(".").map(Number);
  const after = a.split(".").map(Number);
  for (let i = 0; i < 3; i++)
    if (after[i] !== before[i]) return after[i] > before[i];
  return false;
}

// Only install updates for the supported Windows release. Never accept a
// prerelease, downgrade, differently named asset, or renderer-supplied URL.
function findUpdate(releases, current, platform, arch) {
  if (!Array.isArray(releases) || !versionPattern.test(current))
    throw Error("Unexpected release data.");
  let best;
  for (const release of releases) {
    if (
      !release ||
      typeof release !== "object" ||
      release.draft ||
      release.prerelease ||
      typeof release.tag_name !== "string" ||
      !release.tag_name.startsWith("v") ||
      !Array.isArray(release.assets)
    )
      continue;
    const version = release.tag_name.slice(1);
    if (
      !versionPattern.test(version) ||
      !newer(version, best?.version ?? current)
    )
      continue;
    const assets = new Set(
      release.assets
        .filter((a) => a?.state === "uploaded" && typeof a.name === "string")
        .map((a) => a.name),
    );
    // MuseDesktop 1.0.0 publishes Windows packages only. Ignore old
    // cross-platform assets so an unsupported installation is never updated.
    if (platform !== "win32" || !["x64", "arm64"].includes(arch)) continue;
    const prefix = "MuseDesktop-" + version + "-";
    const file = prefix + "win-" + arch + "-Setup.exe";
    if (!assets.has(file)) continue;
    best = {
      version,
      file,
      automatic: assets.has("latest.yml"),
    };
  }
  return best;
}

function verifyManifest(info, target) {
  if (
    info?.version !== target.version ||
    !Array.isArray(info.files) ||
    !info.files.some((f) => f?.url === target.file) ||
    info.files.some(
      (f) =>
        !f ||
        f.url !== target.file ||
        typeof f.sha512 !== "string" ||
        !/^[a-zA-Z0-9+/]{86}==$/.test(f.sha512),
    )
  )
    throw Error("The update manifest does not match the release.");
}

// Only an installed Windows copy has an uninstaller beside the executable.
function installsItself({
  platform = process.platform,
  execPath = process.execPath,
  exists = fs.existsSync,
} = {}) {
  if (platform !== "win32") return false;
  return exists(
    path.join(path.dirname(execPath), "Uninstall MuseDesktop.exe"),
  );
}

class Updates {
  constructor({
    tr = (text, values) => translate("en", text, values),
    app,
    ask,
    shell,
    busy,
    beforeRestart,
    request = fetch,
    platform = process.platform,
    arch = process.arch,
    progress = () => {},
    offered = () => {},
    installs = installsItself,
    engine = () => require("electron-updater").autoUpdater,
  }) {
    Object.assign(this, {
      tr,
      app,
      ask,
      shell,
      busy,
      beforeRestart,
      request,
      platform,
      arch,
      engine,
      progress,
      offered,
      installs,
    });
    this.offer = null;
    this.current = app.getVersion();
  }
  // Only a saved “on” starts the daily check. Until MuseDesktop has said that it
  // asks GitHub, nothing is sent.
  schedule(choice) {
    this.close();
    this.enabled = choice === true && this.app.isPackaged;
    if (this.updater) this.updater.autoInstallOnAppQuit = this.enabled;
    if (!this.enabled) return;
    this.launchTimer = setTimeout(() => this.check(false), 30000);
    this.timer = setInterval(() => this.check(false), day);
    this.launchTimer.unref();
    this.timer.unref();
  }
  // Quitting stops the timers. A downloaded update still installs.
  close() {
    clearTimeout(this.launchTimer);
    clearInterval(this.timer);
  }
  shouldTell(choice) {
    return typeof choice !== "boolean" && this.app.isPackaged;
  }
  // What the bar can mention when it has nothing else to say.
  propose(update) {
    this.offer = update;
    this.offered();
  }
  later() {
    this.offer = null;
  }
  page(update = this.offer) {
    return this.shell.openExternal(
      github + (update ? "/tag/v" + update.version : ""),
    );
  }
  async latest() {
    const response = await this.request(catalog, {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "MuseDesktop-update-check",
      },
      redirect: "error",
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) throw Error("Cannot reach GitHub Releases.");
    return findUpdate(
      await response.json(),
      this.current,
      this.platform,
      this.arch,
    );
  }
  async confirm(title, text, action) {
    const accepted = await this.ask({
      title,
      text,
      action: action && this.tr(action),
    });
    return !!action && accepted === true;
  }
  canInstall(update) {
    return this.app.isPackaged && update.automatic && this.installs();
  }
  // A daily check is quiet: it downloads the update and leaves an offer.
  // Someone who asks while that runs joins it instead of starting another.
  async check(manual = true) {
    if (this.checking) {
      if (!manual || !this.quiet) return;
      this.quiet = false;
      if (!this.getting) return this.progress(this.tr("Checking for updates…"));
      const { percent } = this;
      this.report(0);
      if (percent) this.report(percent);
      return;
    }
    this.checking = true;
    this.quiet = !manual;
    if (manual) this.progress(this.tr("Checking for updates…"));
    try {
      const update = this.ready || (await this.latest());
      if (this.quiet) {
        if (!update || !this.enabled) return;
        if (!this.ready) {
          if (!this.canInstall(update)) return this.propose(update);
          await this.download(update);
          if (this.quiet && !this.enabled) return;
          this.ready = update;
        }
        if (this.quiet) return this.propose(update);
      }
      // This answer replaces an offer that’s still waiting.
      this.offer = null;
      if (!update) {
        await this.confirm(
          this.tr("MuseDesktop is up to date"),
          this.tr(
            "You’re running {version}. No newer compatible download is available.",
            { version: this.current },
          ),
        );
        return;
      }
      if (!this.ready) {
        const canInstall = this.canInstall(update);
        const accept = await this.confirm(
          this.tr("MuseDesktop {version} is available", {
            version: update.version,
          }),
          this.tr(
            canInstall
              ? "Current version {version}. Download the update now? You’ll choose when to restart."
              : "Current version {version}. Open the release page to update this installation manually.",
            { version: this.current },
          ),
          canInstall ? "Download update" : "View release",
        );
        if (!accept) return;
        if (!canInstall) return await this.page(update);
        await this.download(update);
        this.ready = update;
      }
      if (this.busy())
        return await this.confirm(
          this.tr("Update downloaded"),
          this.tr(
            "Stop what MuseDesktop is doing, then check for updates again to restart.",
          ),
        );
      if (
        await this.confirm(
          this.tr("MuseDesktop {version} is ready", {
            version: update.version,
          }),
          this.tr("It restarts in a few seconds and keeps your settings."),
          "Restart",
        )
      ) {
        // An updater error can clear the download while the dialog is open.
        if (this.ready !== update) return;
        await this.restart();
      }
    } catch {
      if (!this.quiet) await this.failure();
    } finally {
      this.checking = false;
      this.getting = null;
      this.progress("");
    }
  }
  // Only a press on Restart gets here. The offer may be older than the task.
  async restart() {
    if (!this.ready) return;
    if (this.busy())
      return await this.confirm(
        this.tr("A session is active"),
        this.tr("Stop the session before restarting."),
      );
    this.quiet = false;
    this.beforeRestart();
    this.updater.quitAndInstall();
  }
  async failure() {
    if (
      await this.confirm(
        this.tr("Couldn’t complete the update"),
        this.tr("Check your connection or download a release from GitHub."),
        "View release",
      )
    )
      await this.page(null);
  }
  report(percent) {
    this.percent = percent;
    const text = this.tr("Getting MuseDesktop {version}", {
      version: this.getting,
    });
    if (this.quiet) this.progress(text);
    else this.progress(text, percent);
  }
  async download(update) {
    if (!this.updater) {
      const engine = (this.updater = this.engine());
      engine.autoDownload = false;
      engine.autoInstallOnAppQuit = !!this.enabled;
      engine.allowDowngrade = false;
      engine.allowPrerelease = false;
      engine.disableDifferentialDownload = true;
      engine.on("download-progress", (info) => {
        const percent = info?.percent;
        if (typeof percent !== "number" || !Number.isFinite(percent)) return;
        this.report(Math.max(0, Math.min(100, Math.round(percent))));
      });
      // Squirrel can still reject a signature after quitAndInstall is called.
      engine.on("error", () => {
        if (!this.ready) return;
        this.ready = null;
        if (this.offer) this.propose(null);
        if (!this.quiet) this.failure().catch(() => {});
      });
    }
    const engine = this.updater;
    engine.setFeedURL({
      provider: "generic",
      url: github + "/download/v" + update.version + "/",
      useMultipleRangeRequest: false,
    });
    const check = await engine.checkForUpdates();
    if (!check?.isUpdateAvailable) throw Error("Update unavailable");
    verifyManifest(check.updateInfo, update);
    this.getting = update.version;
    this.report(0);
    await engine.downloadUpdate();
    this.progress("");
  }
}
module.exports = { findUpdate, installsItself, verifyManifest, Updates };
