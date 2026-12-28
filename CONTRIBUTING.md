# Contributing

Thanks for helping improve MuseDesktop.

## Supported platform

MuseDesktop 1.0.2 is a Windows-only desktop release. Supported systems are Windows 10 and Windows 11 (64-bit). The installer, portable archive, auto-updater, CI, and release pipeline target Windows.

Older platform notes retained in benchmark or security history documents refer to previous versions. Do not add new macOS or Linux release targets.

## Development requirements

- Windows 10 or Windows 11, 64-bit.
- Node.js 24 and npm.
- Git.
- Visual Studio Build Tools with the C++ workload and CMake when rebuilding native local-inference components.

## Set up the repository

Run these commands in PowerShell:

```powershell
git clone https://github.com/huzaifa818/musedesktop.git
cd musedesktop
npm ci
npm start
```

The desktop bar opens with **Ctrl + Space**. The local commands `open downloads`, `open calculator`, `scroll down`, and `label Hello` are useful first checks.

## Checks before opening a pull request

Run the checks relevant to your change:

```powershell
node scripts/check-lockfile.js
npm run audit:deps
npm run check
npm run smoke
npm run smoke:browser
npm run bench:desktop
npm run bench:desktop:window
npm run bench:scroll
```

For changes to bundled speech or local-model code, also run:

```powershell
npm run test:whisper -- dist/win-unpacked/resources/whisper
npm run test:llama -- dist/win-unpacked/resources/llama
```

For a complete packaging check:

```powershell
npm run pack
npm run dist
```

The CI workflow runs the formatting, automated regression, dependency, smoke, desktop-interaction and unpacked-package checks on Windows. The Windows ARM workflow separately checks native ARM64 builds.

## Code and security expectations

- Add a regression test for every bug fix.
- Keep desktop access visible and user-controlled.
- Do not bypass an approval gate or silently broaden a permission.
- Keep the browser bridge on loopback and do not add cookie access.
- Do not log pairing codes, bridge tokens, API keys, passwords or private screen contents.
- Validate untrusted input at the boundary where it enters the application.
- Preserve a clear Stop path for active desktop work.
- Keep package dependencies pinned and review new install hooks before accepting them.

## Build and release

The supported v1.0.2 artifacts are:

- `MuseDesktop-1.0.2-win-x64-Setup.exe`: per-user Windows installer.
- `MuseDesktop-1.0.2-win-x64.zip`: portable Windows archive.
- `latest.yml`: Windows auto-update metadata.
- `SHA256SUMS`: checksums for the release files.

The release workflow runs on a matching `vMAJOR.MINOR.PATCH` tag and verifies that the tag matches `package.json`. It builds the Windows installer and ZIP, checks `latest.yml`, creates SHA-256 checksums, and publishes the files together. Do not publish a tag until the main-branch Windows CI checks are green.

The official build currently disables automatic certificate discovery. The downloads may therefore be unsigned and Windows SmartScreen may show a warning. Never instruct users to disable Windows security. Publish checksums and explain how to verify them.

## Pull requests

Use a focused branch and a descriptive commit message. In the pull request, include:

1. The bug or user problem being addressed.
2. The files and behavior changed.
3. The regression test added.
4. The commands and Windows version used to verify the change.
5. Any remaining limitation.

Keep the patch as small as practical and do not include generated installers, local credentials, personal screenshots, or model files.

## Reporting a security issue

Do not publish a working exploit, private token, account data, or sensitive screenshot in a public issue. Follow the private reporting guidance in [SECURITY.md](SECURITY.md).

## License

By contributing, you agree that your contributions are provided under the project's [MIT License](LICENSE).
