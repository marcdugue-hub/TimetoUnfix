## Why

The Package workflow of 2026-12-02 (run 46953692275) failed on Linux: `ttufx render` started the app of the AppImage, and Chromium stopped at once with `FATAL:setuid_sandbox_host.cc ... The SUID sandbox helper binary was found, but is not configured correctly`. An AppImage cannot carry the setuid `chrome-sandbox` helper, and Ubuntu 23.10 and later restrict the user namespaces Chromium falls back on. The graphical app is safe: electron-builder's AppRun already adds `--no-sandbox` when `unshare -Ur true` fails. `ttufx render` starts the Electron binary directly, not through AppRun, so it gets no such switch. The deb is not concerned: its install script makes the helper setuid root.

## What Changes

- On Linux the packaged executable `TimeToUnfix` becomes a small launcher script; the Electron binary is renamed `TimeToUnfix.bin`. The launcher starts the binary with `--no-sandbox` when it runs from an AppImage (an `AppRun` file beside it, the root of every AppImage, mounted or extracted) on a system that refuses unprivileged user namespaces, with the same probe as electron-builder's AppRun; otherwise the Chromium sandbox stays on (always in the deb).
- `ttufx render` starts the app through that launcher (it already starts `TimeToUnfix` beside its resources), so the render works from an AppImage too.
- Owner's choice (2026-12-02): the AppImage runs without the Chromium sandbox where it cannot work, the usual practice of Electron AppImages (and what AppRun already does for the window); a crafted document would be less isolated from the system there. The deb, macOS and Windows keep the sandbox.

## Capabilities

### New Capabilities

### Modified Capabilities

- `desktop-packaging`: a requirement for the start of an AppImage where the Chromium sandbox helper cannot work.

## Impact

`scripts/after-pack.cjs` (the afterPack hook writes the launcher on Linux), its Vitest, the README (Linux install), decision 0100. No change to the page, the shell code, the core or the command-line tool.
