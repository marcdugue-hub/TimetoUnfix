# 0100 - The AppImage runs without the Chromium sandbox where it cannot work

**Status**: Accepted (owner, 2026-12-02)

## Context

The Package workflow of 2026-12-02 failed on Linux: `ttufx render` started the Electron binary of the AppImage, and Chromium stopped with `The SUID sandbox helper binary was found, but is not configured correctly`. An AppImage cannot carry the setuid `chrome-sandbox` helper, and Ubuntu 23.10 and later refuse the unprivileged user namespaces Chromium falls back on. electron-builder's AppRun already adds `--no-sandbox` for the window in that case (it probes `unshare -Ur true`), but `ttufx render` starts the binary directly.

## Decision

- On Linux the afterPack hook renames the Electron binary `TimeToUnfix.bin` and writes a `sh` launcher `TimeToUnfix` (change `appimage-sandbox`). From an AppImage (an `AppRun` file beside the launcher) on a system where `unshare -Ur true` fails, it adds `--no-sandbox`; otherwise the arguments pass unchanged and the sandbox stays on.
- The owner chose to run the AppImage without the sandbox; the probe narrows that to the systems where the sandbox cannot work, as AppRun does.
- The deb, macOS and Windows keep the Chromium sandbox.

## Consequences

- In an AppImage on such a system, a renderer exploit (for example an image of a crafted document) is not contained by the Chromium sandbox. The page loads only `app://`, under its CSP and with no network. The README advises the deb on Debian and Ubuntu.
- `process.execPath` is `TimeToUnfix.bin` on Linux; the shell never starts itself again from it.
