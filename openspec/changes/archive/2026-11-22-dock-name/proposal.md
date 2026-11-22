# Proposal

## Why

On macOS the Dock labels the development launch of the app "Electron" instead of "TimeToUnfix"
(issue #168), although the change `app-name` patched the bundle name in `node_modules` and the
menu bar already says TimeToUnfix. The investigation of this change (design, Context) found the
cause: the Dock labels a running application by the file name of the bundle it was started from,
and the development launch starts from `node_modules/electron/dist/Electron.app`. The existing
system-name test reads the LaunchServices name, which is already right, so it passes while the
Dock is wrong.

## What Changes

- The naming step (`npm run name:electron`) also gives the development bundle a path whose last
  component is `TimeToUnfix.app` (on macOS only, idempotent, tolerant of a missing binary), leaving
  Electron's own files (`Electron.app`, `path.txt`) as they are.
- The development launch (`npm run dev:desktop`) and the desktop smoke (`npm run test:desktop`)
  start Electron through that path on macOS; on Windows and Linux they start Electron exactly as
  today.
- New end-to-end checks: the running development app is registered from a bundle named
  `TimeToUnfix.app`, and, when the OS-level checks are enabled (`TTUFX_OS_KEYS=1`), the Dock shows
  a `TimeToUnfix` tile for it. The packaged smoke checks the same bundle name for the packaged app,
  which was observed to be right already (no change to the packaging configuration).
- The wording of the existing requirement is corrected: the LaunchServices name drives the menu
  bar and the application switcher, the bundle file name drives the Dock.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `desktop-shell`: requirement "The application is called TimeToUnfix" — the development launch
  starts from a bundle path named `TimeToUnfix.app`; new scenarios for that path, for the Dock
  label and for the naming step creating the path.
- `desktop-packaging`: requirement "The package carries the product name" — a new scenario checks
  that the running packaged app on macOS is registered from `TimeToUnfix.app` under the name
  `TimeToUnfix`.

## Impact

- `scripts/name-electron.ts` and its test; a small launcher script for `dev:desktop`;
  `package.json` (`dev:desktop`).
- `e2e-desktop/helpers/app.ts` (the executable Playwright starts), `e2e-desktop/product-name.spec.ts`,
  `e2e-packaged/packaged.spec.ts`.
- `AGENTS.md` (command description), a decision record.
- No change to the page, the shell code (`electron/`), the HostAdapter, the document format or the
  packaging configuration. Windows and Linux behave as before.
