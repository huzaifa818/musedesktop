# MuseDesktop

<p align="center">
  <strong>Your Windows desktop assistant for Muse.</strong><br>
  Use your voice or keyboard to open apps, navigate windows, read what is on screen, and carry out desktop tasks.
</p>

<p align="center">
  <a href="https://github.com/huzaifa818/musedesktop/actions/workflows/ci.yml"><img alt="Windows CI" src="https://github.com/huzaifa818/musedesktop/actions/workflows/ci.yml/badge.svg"></a>
  <img alt="Version 1.0.2" src="https://img.shields.io/badge/version-1.0.2-1767d6">
  <img alt="Windows 10 and 11" src="https://img.shields.io/badge/platform-Windows%2010%20%7C%2011-1767d6">
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-1767d6"></a>
</p>

<p align="center">
  <img src="docs/social.png" width="860" alt="MuseDesktop for Windows">
</p>

<p align="center">
  <a href="https://github.com/huzaifa818/musedesktop/releases/tag/v1.0.2"><strong>Download MuseDesktop v1.0.2</strong></a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#muse-browser-extension">Browser extension</a> ·
  <a href="#privacy-and-control">Privacy and control</a> ·
  <a href="#build-from-source">Build from source</a>
</p>

---

MuseDesktop is an open-source Windows desktop assistant. Bring up its compact bar, describe what you want in plain language, and use a connected AI to understand the screen and plan the next steps. Built-in commands such as opening folders, scrolling, and labelling controls run locally.

## Download

**Current release:** MuseDesktop v1.0.2.

**Supported platform:** Windows 10 and Windows 11, 64-bit.

| Package              | Use it when                                                                                         | Download                                                                                                                                 |
| -------------------- | --------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| **Setup installer**  | You want a normal per-user Windows installation, Start menu shortcut, and automatic update support. | [MuseDesktop 1.0.2 Setup (.exe)](https://github.com/huzaifa818/musedesktop/releases/download/v1.0.2/MuseDesktop-1.0.2-win-x64-Setup.exe) |
| **Portable archive** | You want to extract the app and run it without installing it.                                       | [MuseDesktop 1.0.2 Portable (.zip)](https://github.com/huzaifa818/musedesktop/releases/download/v1.0.2/MuseDesktop-1.0.2-win-x64.zip)    |

Verify a download against the [SHA-256 checksums](https://github.com/huzaifa818/musedesktop/releases/download/v1.0.2/SHA256SUMS). Release files and notes are published on the [GitHub Releases page](https://github.com/huzaifa818/musedesktop/releases).

### Install

**Setup installer**

1. Download the Setup .exe.
2. Run it and follow the installer.
3. Open **MuseDesktop** from the Start menu and complete setup.

**Portable archive**

1. Download the ZIP archive.
2. Extract the entire folder to a location you can write to.
3. Run MuseDesktop.exe from the extracted folder.

Windows may show a SmartScreen warning for a newly downloaded or unsigned build. Verify the file checksum and publisher details before choosing whether to run it. Do not disable Windows security protections to install an application.

## Quick start

1. Launch MuseDesktop and complete the setup screens.
2. Press **Ctrl + Space** to show the bar, or choose **Ask MuseDesktop** from the tray menu.
3. Speak a request or type it into the bar and press **Enter**.
4. Press **Stop** to end the current task. Press **Esc** during a task to stop it.

Try these local commands first:

```text
open downloads
open calculator
scroll down
label Hello
```

These commands do not need an AI account or an API key.

## What it can do

- **Voice and text control:** give requests naturally or type them into the bar.
- **Desktop navigation:** open supported apps and folders, switch tabs, scroll, zoom, click, and type.
- **Screen understanding:** let a connected model inspect the current screen when a task needs visual context.
- **Local commands:** common navigation and labelling tasks run on your PC.
- **AI connections:** use the Muse bridge extension (huzaifa818/Muse-Extension in Edge or Chrome, signed in to Muse; it connects through the native-messaging host `com.musedesktop.bridge` MuseDesktop registers for both browsers — the unmodified official Web Store extension has no localhost handshake and cannot connect by itself — no pairing code), a supported account, an API key, or a compatible server you control.
- **Local processing:** use the bundled speech recognition and local model options where supported by your Windows hardware.
- **Action review:** configure access levels and approve sensitive operations before they run.
- **Stop controls:** interrupt a task from the bar or press **Esc**.

## Muse extension bridge Load huzaifa818/Muse-Extension in Edge and/or Chrome (same extension ID `jnakhhjmpmoohbjgfccbccfoifnmbdjd`; Chrome origin `chrome-extension://jnakhhjmpmoohbjgfccbccfoifnmbdjd`, Edge origin `extension://jnakhhjmpmoohbjgfccbccfoifnmbdjd`) and sign in to Muse there. Run MuseDesktop once so it registers the native-messaging host `com.musedesktop.bridge` for both browsers, then reload the extension and keep the browser open. The extension prefers native messaging and falls back to the local bridge at `127.0.0.1:8766`. Edge and Chrome pair separately and can stay connected at the same time. If Settings says not connected, its diagnostics line shows the bridge port, expected origins, and whether any handshake arrived or was rejected. Voice input stays enabled; Muse job replies are text plus full laptop-control actions (open, move, click, double_click, right_click, scroll, press, type, wait, label, box, zoom, line, copy_region, record). ## Architecture

MuseDesktop separates the user interface, task planning, AI connections, and Windows execution. Common commands stay local, an AI connection is used only when a request needs it, and every desktop capability is gated by the permissions you choose in Settings.

```mermaid
flowchart TB
  user["User<br/>voice or keyboard"] --> bar["MuseDesktop bar and tray<br/>Ctrl + Space · Stop / Esc"]
  settings["Settings<br/>capabilities: Off · Ask · Allow"] --> core
  bar --> core["Desktop core<br/>task planning · permissions · action review"]
  core --> local["Local commands and speech<br/>folders · scrolling · labels"]
  core --> screen["Screen understanding<br/>visual context when a task needs it"]
  core --> control["Windows desktop control<br/>apps · windows · tabs · clicking · typing"]
  core --> ai{"AI connection"}
  ai --> ext["Muse bridge extension in Edge/Chrome<br/>native messaging com.musedesktop.bridge · no pairing code"]
  ai --> hosted["Supported account, API key,<br/>or a server you control"]
  ai --> localai["Local AI<br/>where your hardware supports it"]
  ext --> muse["Muse in Edge/Chrome<br/>session and cookies stay in the browser"]
  control --> windows["Windows 10 / 11<br/>applications and folders"]

  classDef primary fill:#1767d6,color:#ffffff,stroke:#0f4c9c,stroke-width:2px
  classDef localLayer fill:#e8f1fc,color:#123a63,stroke:#1767d6
  classDef aiLayer fill:#eef7ee,color:#1d4d2b,stroke:#3d8b57
  classDef guard fill:#fff4e0,color:#5c3d00,stroke:#d9930d
  class bar,core primary
  class local,screen,control,windows localLayer
  class ext,hosted,localai,muse aiLayer
  class settings guard
```

| Layer               | Responsibility                                                                                                                                             |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Interface**       | The compact bar, tray menu, voice and text input, Settings, and Stop controls.                                                                             |
| **Desktop core**    | Interprets each request, decides whether it can run locally, plans the steps, and applies your permission settings before anything executes.               |
| **AI connection**   | Provides model reasoning through the Muse bridge extension (Edge/Chrome, native messaging), a supported account, an API key, your own server, or local AI. |
| **Execution**       | Carries out approved actions on Windows: opening apps and folders, switching windows and tabs, scrolling, clicking, and typing.                            |
| **Safety boundary** | Sensitive actions can require approval, the local bridge accepts only the Muse bridge extension, and a task can be stopped at any time.                    |

A typical request flows through the layers in order: you speak or type in the bar, the core first tries a local command, it asks the selected AI connection only when reasoning or screen context is needed, and the resulting actions run on Windows only within the permissions you have set.

## Muse browser extension

The Muse bridge extension in Edge or Chrome via native messaging (com.musedesktop.bridge), with localhost fallback connects MuseDesktop to Muse automatically through a local bridge at 127.0.0.1:8766. There is no pairing code to enter and no API key is needed. The extension does not read or change browser cookies, and your Muse session stays inside Chrome.

1. Install the Muse bridge extension in Chrome, make sure it is enabled, and sign in to Muse in Edge/Chrome.
2. Open MuseDesktop and go to **Settings → Your AI**.
3. Select the **Muse extension** connection.
4. Keep MuseDesktop and Chrome running. The extension connects and reconnects automatically, and MuseDesktop shows the connection status in Settings.

Only the official, published Muse extension is accepted by the local bridge; other browser origins are rejected. If the status does not show as connected, check that the extension is enabled, MuseDesktop is running, and the **Muse extension** connection is still selected, then reopen **Settings → Your AI**.

To disconnect, choose a different connection in **Settings → Your AI**, or disable or remove the extension in Chrome.

## Privacy and control

MuseDesktop is designed to keep desktop access visible and controllable.

- **Permissions:** review the available capabilities in Settings. Each capability can be set to **Off**, **Ask**, or **Allow**.
- **Sensitive actions:** actions that send, buy, delete, move, run, or record can require your approval before execution.
- **Screen access:** screen content is used when a request needs visual context or when you explicitly start a live session.
- **Local speech:** when local speech recognition is selected, the speech-to-text work runs on your PC. A hosted AI provider may still receive the text or screen information needed to answer.
- **Browser bridge:** the local bridge accepts only the Muse bridge extension. Your Muse session, cookies, and account credentials stay inside Chrome and are not copied to MuseDesktop.
- **Stop at any time:** use **Stop** in the bar or tray. Do not leave an automated task unattended until you understand what it can do.

Read [SECURITY.md](SECURITY.md) and the in-app privacy settings before connecting accounts, sharing a screen, or allowing desktop actions.

## Choose an AI connection

MuseDesktop supports several ways to provide AI:

| Connection          | What it does                                                                                                                                 | What you need                                                                             |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| **Muse extension**  | Connects to Muse through the Muse bridge extension in Edge or Chrome via native messaging (com.musedesktop.bridge), with localhost fallback. | The Muse bridge extension in Edge or Chrome. It connects automatically — no pairing code. |
| **Your account**    | Uses a supported account connection.                                                                                                         | Sign-in to that provider.                                                                 |
| **API key**         | Sends a request to your selected hosted provider.                                                                                            | Your own provider API key.                                                                |
| **Your own server** | Connects to a compatible server you control.                                                                                                 | Server URL and, if required, an API key.                                                  |
| **Local AI**        | Runs supported speech and model components on your PC.                                                                                       | Available disk space and suitable hardware.                                               |

You can change the selected connection later in **Settings → Your AI**. Review the provider's own data-handling and billing terms before using a hosted connection.

## Build from source

### Requirements

- Windows 10 or Windows 11, 64-bit.
- Node.js 24 and npm.
- Git.
- Visual Studio Build Tools with the C++ workload and CMake for building the bundled local inference servers.

### Run the app

```powershell
git clone https://github.com/huzaifa818/musedesktop.git
cd musedesktop
npm ci
npm start
```

### Useful commands

| Command                 | Purpose                                                                 |
| ----------------------- | ----------------------------------------------------------------------- |
| `npm run check`         | Check formatting and run the automated test suite.                      |
| `npm run smoke`         | Launch the desktop app in an isolated test profile.                     |
| `npm run smoke:browser` | Run browser interaction smoke tests.                                    |
| `npm run audit:deps`    | Check the dependency tree, package advisories, and registry signatures. |
| `npm run pack`          | Build and inspect an unpacked Windows app.                              |
| `npm run dist`          | Build the Windows Setup installer and portable ZIP.                     |

The release workflow also creates latest.yml, which is used by the Windows auto-updater, and a SHA256SUMS file for the published downloads.

## Project layout

```text
musedesktop/
├── app/          Electron application and desktop control
├── assets/       Application icons and artwork
├── bin/          Command-line entry points
├── design/       UI prototypes and design references
├── docs/         Product, privacy, and engineering documentation
├── packaging/    Windows helper and native server packaging
├── scripts/      Build, verification, and test scripts
└── test/         Automated regression tests
```

## Contributing

Bug reports and focused fixes are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) and [AGENTS.md](AGENTS.md) before changing code. Add a regression test for each bug fix, run `npm run check`, and include the Windows version and steps you tested.

- [Open an issue](https://github.com/huzaifa818/musedesktop/issues)
- [View pull requests](https://github.com/huzaifa818/musedesktop/pulls)
- [Security reporting](SECURITY.md)

## License

MuseDesktop is an independent open-source project released under the [MIT License](LICENSE).
