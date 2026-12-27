# MuseDesktop

<p align="center">
  <strong>MuseDesktop v1 — your desktop assistant for Muse.</strong><br>
  Control your computer by voice or text: open apps, click, scroll, type and get answers without leaving what you are doing.
</p>

<p align="center">
  <a href="https://github.com/huzaifa818/musedesktop/actions/workflows/ci.yml"><img alt="Build and test" src="https://github.com/huzaifa818/musedesktop/actions/workflows/ci.yml/badge.svg"></a>
  <img alt="Version 1.0.0" src="https://img.shields.io/badge/version-1.0.0-1767d6">
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-1767d6"></a>
  <img alt="Windows, macOS and Linux" src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-1767d6">
</p>

<p align="center">
  <img src="docs/social.png" width="860" alt="MuseDesktop — your computer, by voice">
</p>
<p align="center">
  <a href="https://huzaifa818.github.io/musedesktop/#demo"><img src="docs/demo/musedesktop.gif" width="360" alt="MuseDesktop demo"></a>
</p>

<p align="center">
  </p>

| Shopping | Stargazing |
| --- | --- |
| <a href="https://huzaifa818.github.io/musedesktop/#shopping"><img src="docs/demo/shopping-preview.jpg" width="420" alt="Shopping demo"></a> | [![Stargazing demo](docs/demo/stargazing-preview.jpg)](https://huzaifa818.github.io/musedesktop/#stargazing) |

<p align="center">
  <a href="#download"><strong>Download</strong></a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#features">Features</a> ·
  <a href="#muse-extension">Muse extension</a> ·
  <a href="#permissions-and-privacy">Permissions</a> ·
  <a href="#build-from-source">Build from source</a> ·
  <a href="docs/languages/README.md">74 languages</a>
</p>

---

## Overview

MuseDesktop is a free, open-source desktop assistant. Press a shortcut, speak or type what you want, and MuseDesktop works across your open windows — opening apps, pointing at controls, clicking, scrolling, typing and answering questions in a small bar that stays out of your way.

Version 1 focuses on a fast, dependable Windows experience, with macOS and Linux builds produced from the same codebase. The interface is in English, with Roman Urdu and English voice matching, so natural commands such as “scroll karo” and “open downloads” both work.

You choose how MuseDesktop thinks:

- **Muse extension connection** — connect through the bundled browser extension. No API key needed.
- **Your own account or API key** — use a supported provider with your own credentials.
- **Local AI** — keep speech and screen understanding on your computer where supported.
- **Built-in commands** — common navigation commands run locally, with no account and no model call.

## Features

- **Voice and text control** — speak naturally or type in the bar; both use the same commands.
- **Works across windows** — open apps, switch tabs, click buttons, scroll, zoom, type and label controls on screen.
- **Local commands** — frequent actions such as scrolling, opening folders and labelling run on your computer for speed and privacy.
- **Muse extension** — pair the browser extension in [`extension/`](extension/) once; it connects locally on `localhost:8766` with no API key.
- **Permission controls** — every capability can be set to **Off**, **Ask** or **Allow**. The default is **Allow**, and you can tighten it at any time in Settings.
- **Ask-before safeguards** — actions that send, buy, delete, move or record can ask for your approval first, showing exactly what will happen.
- **Always stoppable** — press **Stop**, or `Esc` during a task, to end what MuseDesktop is doing immediately.
- **Private by design** — local speech recognition where supported, screenshots only when needed, and clear settings for what leaves your computer.
- **74 languages** — read the guide in your language from [`docs/languages/`](docs/languages/README.md).
- **Automatic updates** — MuseDesktop checks this repository for new versions and asks before restarting.

## Download

Download **MuseDesktop 1.0.0** for your system:

| Desktop | Download | Requirements |
| --- | --- | --- |
| **Windows** | [Setup (.exe)](https://github.com/huzaifa818/musedesktop/releases/download/v1.0.0/MuseDesktop-1.0.0-win-x64-Setup.exe) · [Portable (.zip)](https://github.com/huzaifa818/musedesktop/releases/download/v1.0.0/MuseDesktop-1.0.0-win-x64.zip) | Windows 10/11 |
| **macOS** | [Disk image (.dmg)](https://github.com/huzaifa818/musedesktop/releases/download/v1.0.0/MuseDesktop-1.0.0-mac-arm64.dmg) · [Archive (.zip)](https://github.com/huzaifa818/musedesktop/releases/download/v1.0.0/MuseDesktop-1.0.0-mac-arm64.zip) | macOS 13+ (Apple silicon) |
| **Linux** | [AppImage](https://github.com/huzaifa818/musedesktop/releases/download/v1.0.0/MuseDesktop-1.0.0-linux-x64.AppImage) · [Archive (.tar.gz)](https://github.com/huzaifa818/musedesktop/releases/download/v1.0.0/MuseDesktop-1.0.0-linux-x64.tar.gz) | Ubuntu 22.04+ |

> Verify downloads with [SHA256SUMS](https://github.com/huzaifa818/musedesktop/releases/download/v1.0.0/SHA256SUMS).
>
> If a download link is not live yet, the v1.0.0 release is still being published — you can [build from source](#build-from-source) in the meantime.

### Install

**Windows**

1. Download the Setup (.exe) file above.
2. Run the installer and follow the prompts. Keep Smart App Control enabled.
3. Launch **MuseDesktop** from the Start menu and complete the short setup.

Prefer no installer? Download the Portable (.zip), extract it anywhere, and run `MuseDesktop.exe` from the extracted folder.

**macOS**

1. Download the disk image (.dmg).
2. Open it and drag **MuseDesktop** into **Applications**.
3. Launch MuseDesktop and allow the microphone and accessibility permissions setup asks for.

**Linux**

1. Download the AppImage.
2. Make it executable: `chmod +x MuseDesktop-1.0.0-linux-x64.AppImage`
3. Run it: `./MuseDesktop-1.0.0-linux-x64.AppImage`

Keep the AppImage in a folder you can write to so updates work smoothly. Desktop-specific notes are in [`docs/linux.md`](docs/linux.md).

## Quick start

1. Open MuseDesktop and follow setup. It checks your microphone, helps you choose an AI connection, and turns on the permissions you approve.
2. Press **Ctrl + Space** (or choose **Ask MuseDesktop** from the tray/menu bar) to show the bar.
3. Speak, or type a request and press **Enter**.
4. Press **Stop** at any time to end the current task. Press `Esc` during a task to stop, and again to hide the bar.

Try these first — they run locally, with no account or API key:

```text
label Hello
open downloads
scroll down
```

### Usage examples

| Say or type | What happens |
| --- | --- |
| `open calculator` · `open files` · `open browser` | Opens an app |
| `scroll down` · `scroll up 400` | Scrolls under the pointer |
| `click` | Clicks at the pointer |
| `type Hello` | Types into the active app |
| `press primary+a` | Sends Ctrl+A on Windows/Linux, Command+A on macOS |
| `label Look here` | Shows a temporary label on screen |
| `screenshot` | Copies the screen to the clipboard |
| `next tab` · `zoom in` | Browser and window navigation |
| `point to the Search button` | Marks the matching control on screen |
| `show numbers` | Labels controls so you can say `click 2` |

Natural requests work too: “Can you pull up the reviews?”, “Find the cheapest option on this page”, or “Fill in my name and email.” MuseDesktop shows what it is about to do before anything sensitive.

## Muse extension

The bundled browser extension connects MuseDesktop to Muse without an API key.

1. Open MuseDesktop and go to **Settings → Your AI**.
2. Choose the **Muse extension** connection.
3. Load the extension from the [`extension/`](extension/) folder in your browser:
   - Open your browser's extensions page.
   - Turn on **Developer mode**.
   - Choose **Load unpacked** and select the `extension/` folder.
4. Pair once when prompted. The extension talks to MuseDesktop locally on **`localhost:8766`** — the pairing stays on your computer.

After pairing, requests you make in MuseDesktop can use the Muse connection. You can disconnect at any time from Settings, and removing the extension from your browser ends the connection completely.

## Permissions and privacy

MuseDesktop only uses the access you give it. Every capability has three levels:

| Level | Meaning |
| --- | --- |
| **Off** | MuseDesktop cannot use this capability at all. |
| **Ask** | MuseDesktop asks before each use and shows exactly what it will do. |
| **Allow** | MuseDesktop may use it without asking each time. This is the default. |

Change any level at any time in **Settings**. Recommended starting point: keep everyday navigation on **Allow**, and set anything that sends, buys, deletes, moves or records to **Ask**.

What each permission is for:

- **Microphone** — voice commands. On Windows and macOS, speech is turned into text on your computer by default. Check **Settings → Voice** to see who hears you with your chosen AI connection.
- **Screen** — screenshots are taken only when a request needs to see the screen, or during a live conversation you start.
- **Accessibility / automation** — clicking, scrolling and typing in other apps.
- **Files and folders** — opening folders and files you ask for, such as Downloads.

Privacy notes:

- Built-in commands and local speech recognition stay on your computer.
- If you connect a hosted AI, the text, voice clip or screenshot needed for that request goes to that provider — see **Settings → Voice** and [`docs/privacy.md`](docs/privacy.md) for details.
- Close private windows before sharing your screen, and watch each action until you trust a workflow.
- Paying and deleting always need a click or a key press from you.

## Choose your AI

| Connection | How it works | What you need |
| --- | --- | --- |
| **Muse extension** | Connects through the bundled browser extension | The extension in `extension/`; no API key |
| **Keep it on this PC/Mac** | Speech and screen understanding run locally | One download during setup |
| **API key** | Sends text and a screenshot on demand to your provider | A key from a supported provider |
| **Your own server** | Sends requests to an address you control | A compatible server, such as Ollama or LM Studio |

You can change connection later in **Settings → Your AI**. The current connection stays active until the new one works.

## Build from source

Use **Node.js 24** and npm. On Linux, install the desktop tools in [`docs/linux.md`](docs/linux.md) first.

```bash
git clone https://github.com/huzaifa818/musedesktop.git
cd musedesktop
npm ci
npm start
```

Useful commands:

| Command | Purpose |
| --- | --- |
| `npm run check` | Check formatting and run the offline tests |
| `npm run smoke` | Launch an isolated graphical test with synthetic screen data |
| `npm run cli -- "request"` | Run a text request from the command line |
| `npm run pack` | Build and inspect an unpacked app for your OS |
| `npm run dist` | Build installers and archives for your platform |
| `npm run audit:deps` | Check dependencies for known vulnerabilities |

## Project structure

```text
musedesktop/
├── app/          Desktop application code
├── extension/    Muse browser extension (pairs on localhost:8766)
├── assets/       Icons and application artwork
├── bin/          Command-line entry points
├── design/       Design prototype and screen references
├── docs/         Guides, screenshots and language documentation
├── packaging/    Installer and release packaging
├── scripts/      Build, screenshot and verification scripts
└── test/         Offline test suite
```

## Languages

MuseDesktop guides are available in **74 languages**. Start from the [language index](docs/languages/README.md) to read installation, permissions, model setup and usage in your language.

## Contributing

Bug reports, fixes and translations are welcome. Please read [`CONTRIBUTING.md`](CONTRIBUTING.md) before opening a pull request, and run `npm run check` before submitting changes.

- Report a bug: [Issues](https://github.com/huzaifa818/musedesktop/issues)
- Ask a question: [Discussions](https://github.com/huzaifa818/musedesktop/discussions)
- Security reports: see [`SECURITY.md`](SECURITY.md)

## License

MuseDesktop is an independent, open-source project released under the [MIT license](LICENSE). You can use, change and fork the app, desktop drivers, tests and artwork. No MuseDesktop account or paid plan is required.

Copyright © 2026 Muhammad Huzaifa Khan and MuseDesktop contributors.
