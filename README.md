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
  <a href="https://github.com/huzaifa818/musedesktop/releases/latest"><strong>Download MuseDesktop</strong></a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#muse-browser-extension">Browser extension</a> ·
  <a href="#privacy-and-control">Privacy and control</a> ·
  <a href="#build-from-source">Build from source</a>
</p>

---

MuseDesktop is an open-source Windows desktop assistant. Bring up its compact bar, describe what you want in plain language, and use a connected AI to understand the screen and plan the next steps. Built-in commands such as opening folders, scrolling, and labelling controls run locally.

## Download

**Supported platform:** Windows 10 and Windows 11, 64-bit.

| Package | Use it when | Download |
| --- | --- | --- |
| **Setup installer** | You want a normal per-user Windows installation, Start menu shortcut, and automatic update support. | [MuseDesktop 1.0.2 Setup (.exe)](https://github.com/huzaifa818/musedesktop/releases/download/v1.0.2/MuseDesktop-1.0.2-win-x64-Setup.exe) |
| **Portable archive** | You want to extract the app and run it without installing it. | [MuseDesktop 1.0.2 Portable (.zip)](https://github.com/huzaifa818/musedesktop/releases/download/v1.0.2/MuseDesktop-1.0.2-win-x64.zip) |

Verify a download against the [SHA-256 checksums](https://github.com/huzaifa818/musedesktop/releases/latest/download/SHA256SUMS). Release files and notes are published on the [GitHub Releases page](https://github.com/huzaifa818/musedesktop/releases).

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
- **AI connections:** use the Muse browser extension, a supported account, an API key, or a compatible server you control.
- **Local processing:** use the bundled speech recognition and local model options where supported by your Windows hardware.
- **Action review:** configure access levels and approve sensitive operations before they run.
- **Stop controls:** interrupt a task from the bar or press **Esc**.

## Muse browser extension

MuseDesktop connects to the **official Muse from Meta Chrome extension** that you already use. It does not bundle a duplicate extension or copy your browser cookies, passwords, or Muse sign-in.

1. Install or update [Muse from Meta in the Chrome Web Store](https://chromewebstore.google.com/detail/muse-from-meta/jnakhhjmpmoohbjgfccbccfoifnmbdjd).
2. Open Muse in Chrome and sign in to your Muse account as usual.
3. In MuseDesktop, open **Settings → Your AI → Muse extension**, then choose **Generate pairing code**.
4. In Chrome, right-click the Muse extension icon and choose **Connect MuseDesktop**. Enter the six-digit code shown in MuseDesktop on the extension's pairing page.
5. Return to MuseDesktop and choose **Check connection**. The status should change to **Extension connected**.

**Why is there a pairing code after signing in?** Signing in authenticates you to Muse. The short-lived code is a separate, one-time local authorization that links the already signed-in Chrome extension to this copy of MuseDesktop on your PC. It is not another Muse login. The code expires after five minutes; after pairing, the app stores a local token and reconnects when both apps are running. Pair again only after disconnecting, clearing the app's local data, or revoking the connection.

The bridge listens only on `127.0.0.1:8766` and accepts requests from the official Muse extension. It does not access or copy browser cookies or passwords. To disconnect, use the extension's connection controls or clear its connection in Chrome.
## Privacy and control

MuseDesktop is designed to keep desktop access visible and controllable.

- **Permissions:** review the available capabilities in Settings. Each capability can be set to **Off**, **Ask**, or **Allow**.
- **Sensitive actions:** actions that send, buy, delete, move, run, or record can require your approval before execution.
- **Screen access:** screen content is used when a request needs visual context or when you explicitly start a live session.
- **Local speech:** when local speech recognition is selected, the speech-to-text work runs on your PC. A hosted AI provider may still receive the text or screen information needed to answer.
- **Browser bridge:** the extension communicates with the local desktop bridge only. Its host permission is limited to http://127.0.0.1:8766/*.
- **Stop at any time:** use **Stop** in the bar or tray. Do not leave an automated task unattended until you understand what it can do.

Read [SECURITY.md](SECURITY.md) and the in-app privacy settings before connecting accounts, sharing a screen, or allowing desktop actions.

## Choose an AI connection

MuseDesktop supports several ways to provide AI:

| Connection | What it does | What you need |
| --- | --- | --- |
| **Muse extension** | Connects through the official Muse from Meta Chrome extension. | Existing Muse sign-in and one-time local pairing. |
| **Your account** | Uses a supported account connection. | Sign-in to that provider. |
| **API key** | Sends a request to your selected hosted provider. | Your own provider API key. |
| **Your own server** | Connects to a compatible server you control. | Server URL and, if required, an API key. |
| **Local AI** | Runs supported speech and model components on your PC. | Available disk space and suitable hardware. |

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

| Command | Purpose |
| --- | --- |
| `npm run check` | Check formatting and run the automated test suite. |
| `npm run smoke` | Launch the desktop app in an isolated test profile. |
| `npm run smoke:browser` | Run browser interaction smoke tests. |
| `npm run audit:deps` | Check the dependency tree, package advisories, and registry signatures. |
| `npm run pack` | Build and inspect an unpacked Windows app. |
| `npm run dist` | Build the Windows Setup installer and portable ZIP. |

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
