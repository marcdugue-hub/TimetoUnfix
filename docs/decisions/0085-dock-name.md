# 0085 — Dock name: the development launch starts from a bundle path named TimeToUnfix.app

- **Date**: 2026-11-22
- **Status**: Accepted pending the owner's review (owner's decisions of 2026-11-22, issue #168)
- **Change**: `dock-name` (issue #168, UI batch 2026-11-22)
- **Builds on** the desktop shell (0017) and the naming of the development launch (0056, change
  `app-name`).

## Context

On macOS the Dock labeled the development launch "Electron" although `app-name` had patched
`CFBundleName` and `CFBundleDisplayName` of `node_modules/electron/dist/Electron.app` and the menu
bar already said TimeToUnfix. The existing test read the LaunchServices name, which was right, so
it passed while the Dock was wrong.

## Observation (macOS 27.2, Electron 45.0.0, arm64)

Dock labels read through System Events (`tell process "Dock" to get name of every UI element of
list 1`), system names through `NSRunningApplication`, `lsappinfo` and System Events. "Probe" is a
two-line Electron app; "main" is `electron/dist/main.js`.

| Launch | Dock label | Menu bar | Switcher (`localizedName`) | LaunchServices name |
| --- | --- | --- | --- | --- |
| Patched `node_modules/.../Electron.app`, probe | **Electron** | — | TimeToUnfix | TimeToUnfix |
| Patched `node_modules/.../Electron.app`, main (the old dev launch) | **Electron** | TimeToUnfix | TimeToUnfix | TimeToUnfix |
| APFS clone renamed `TimeToUnfix.app` (executable still `Electron`), probe | TimeToUnfix | — | TimeToUnfix | TimeToUnfix |
| Clone `Electron.app` + `LSHasLocalizedDisplayName` + `InfoPlist.strings` + `lsregister -f`, probe | **Electron** | — | TimeToUnfix | TimeToUnfix |
| Clone `TimeToUnfix.app`, started through a symlink `Electron.app -> TimeToUnfix.app` | **Electron** | — | TimeToUnfix | TimeToUnfix |
| Symlink `TimeToUnfix.app -> Electron.app`, started through the symlink, main | TimeToUnfix | TimeToUnfix | TimeToUnfix | TimeToUnfix |
| Packaged `TimeToUnfix.app` (`npm run package -- --dir`), main | TimeToUnfix | TimeToUnfix | TimeToUnfix | TimeToUnfix |

Verdict on the hypotheses of the issue:

1. Launch Services cache: not the cause (the database already held `TimeToUnfix`; `lsregister -f`
   changed nothing).
2. `CFBundleExecutable`: not the cause of the Dock label (a `TimeToUnfix.app` whose executable is
   `Electron` is labeled right); it only drives the process name System Events reports.
3. Localized `InfoPlist.strings`: none exists (`en.lproj`, `en_GB.lproj`, `fr.lproj` are empty), and
   adding one did not change the label.
4. Found: the Dock labels a running application by the **last path component of the bundle it was
   started through** (symlinks not resolved). The packaged app is already right.

## Decisions

1. **A relative link `node_modules/electron/dist/TimeToUnfix.app -> Electron.app`**, made by the
   naming step (`scripts/name-electron.ts`, `nameElectron`) on macOS only, whenever the bundle
   exists (also when the plist is already named), never replacing an entry of that name. Electron's
   own files (`Electron.app`, `path.txt`) are untouched, so its install check and `npm run package`
   keep working. Rejected: renaming the bundle and rewriting `path.txt` (Electron's `install.js`
   would extract it again), a renamed APFS clone (a second copy to keep in sync), `lsregister`,
   `InfoPlist.strings`, renaming the executable (none changes the Dock label).
2. **The launch goes through the link on macOS.** `devExecutable({ root, platform, electronPath })`
   gives `.../TimeToUnfix.app/Contents/MacOS/Electron` on macOS when it exists, the executable of
   the Electron package otherwise and on Windows and Linux. `npm run dev:desktop` ends with
   `node scripts/start-desktop.ts` (spawns it with `launchArgs`, `['.', ...args]`, inherits stdio,
   forwards `SIGINT`/`SIGTERM`, exits with the child's code; a script rather than a shell
   substitution because `npm run` uses `cmd.exe` on Windows). The desktop smoke passes the same
   executable to `_electron.launch` and to its second instance.
3. **Tests.** Vitest (`scripts/name-electron.test.ts`): the link, nothing off macOS, `devExecutable`
   and `launchArgs`. Desktop smoke (`e2e-desktop/product-name.spec.ts`): the bundle path `lsappinfo`
   reports ends with `/TimeToUnfix.app` (graphical session only), and with `TTUFX_OS_KEYS=1` the
   Dock holds one more `TimeToUnfix` tile and no more `Electron` tiles than before the start.
   Packaged smoke: the packaged app is registered from `TimeToUnfix.app` under the name
   `TimeToUnfix`. The `lsappinfo` readers live in `e2e-desktop/helpers/os.ts`.

## Consequences

- No change to `electron/`, the page, the HostAdapter, the document format or
  `electron-builder.yml`. Windows and Linux start Electron as before.
- `npm ci` or an Electron upgrade removes the link; `dev:desktop` and `test:desktop` run the naming
  step first, and until then the launch falls back to Electron's own path (the Dock then says
  "Electron" and the bundle-path test fails, as it should).
- The process name System Events reports for the dev launch stays `Electron` (from the executable),
  and the helper processes keep their "Electron Helper" names.
- `dev:desktop` keeps the single-instance behavior: with another development instance already
  running on the default user data folder (for example one started from another checkout), the new
  launch hands its arguments to that instance and quits.

## Manual check for the owner

On macOS, `npm run dev:desktop`, then look at the Dock tooltip, the menu bar, the application
switcher (Cmd+Tab) and Activity Monitor; then the packaged app (`npm run package -- --dir
-c.directories.output=<folder outside iCloud>`, open `<folder>/mac-arm64/TimeToUnfix.app`): the same
four places. An instance started before the change keeps its old Dock label until it quits.
