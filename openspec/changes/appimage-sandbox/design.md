## Context

See the proposal: an AppImage cannot hold a setuid `chrome-sandbox`, and on Ubuntu 23.10 and later Chromium cannot fall back on unprivileged user namespaces either, so an Electron AppImage dies at start unless `--no-sandbox` is given. The switch must be on the command line: the zygote of Chromium starts before the main script of the shell runs, so `app.commandLine.appendSwitch` comes too late.

## Decisions

- **D1 A launcher script, written by the afterPack hook, on Linux only.** The hook renames `TimeToUnfix` to `TimeToUnfix.bin` and writes a POSIX `sh` launcher named `TimeToUnfix` (mode 755). electron-builder's AppRun, the desktop entry of the deb and `ttufx render` (which starts `TimeToUnfix` beside its resources, `crates/board-cli/src/app.rs`) all go through it, so neither the Rust tool nor the shell changes. Alternatives: `linux.executableArgs` would also turn the sandbox off in the deb; `ELECTRON_DISABLE_SANDBOX` must be set before the process starts, which again needs a launcher.
- **D2 An AppImage is recognised by an `AppRun` file beside the launcher** (after `readlink -f`, so the `/usr/bin` link of the deb resolves to `/opt/TimeToUnfix`). Every AppImage holds `AppRun` at its root, mounted (`/tmp/.mount_*`) or extracted (`APPIMAGE_EXTRACT_AND_RUN`, `--appimage-extract`); the deb never does. `$APPDIR` is not used: a `ttufx` started by an agent from the mounted image does not have it.
- **D2b The probe of AppRun.** electron-builder's AppRun adds `--no-sandbox` only when `unshare -Ur true` fails; the launcher does the same, so the sandbox stays on in an AppImage wherever Chromium can use it, and the window and `ttufx render` behave alike. The test puts a stand-in `unshare` first in `PATH`.
- **D3 The arguments are kept as given** (`exec "$bin" --no-sandbox "$@"`), so a document path with spaces and Playwright's own switches pass unchanged.
- **D4 Owner's choice** (2026-12-02): the AppImage runs without the Chromium sandbox where it cannot work; the deb, macOS and Windows keep it. Decision 0100. The probe (D2b) narrows the owner's choice to the systems that need it, which the coordinator reports to the owner.

## Risks / Trade-offs

- [In an AppImage a renderer exploit, for example through an image of a crafted document, is not contained by the Chromium sandbox] → The page loads only `app://` with its CSP and no network; the README advises the deb on Debian and Ubuntu.
- [`process.execPath` becomes `TimeToUnfix.bin`] → Nothing of the shell starts itself again from it.
