# 0056 — The product is called TimeToUnfix

- **Date**: 2026-11-04
- **Status**: Accepted (owner's brief of issue #126)
- **Change**: `app-name` (issue #126)
- **Builds on** 0017 (Electron shell), 0019 (packaging), 0043 (document type and the application
  that outlives its windows)

## Context

The product was called "unFIX board" in the window titles, the menus, the installers and the docs,
a name that also borrows a third party's mark, and on macOS the process that stays in the Dock and
the menu bar was called "Electron" in the development launch. The owner decided on 2026-11-04 that
the product is **TimeToUnfix** (one word, that capitalisation) everywhere. The old records of
`docs/decisions/` and the archived OpenSpec changes keep saying "unFIX board": they are history.

## Decisions

1. **One constant per side.** `APP_TITLE = 'TimeToUnfix'` in `electron/window.ts` (the shell: window
   title, `app.setName`, the menu through `app.name`) and in `src/host/web.ts` (the page). The
   layering rule forbids one shared module; `scripts/old-name.test.ts` keeps the old spelling from
   returning. `index.html` holds the same text in `<title>`.
2. **`app.setName(APP_TITLE)` runs at module load**, before the lock of the single instance, the
   registration of the scheme and the ready event (structural test `electron/main.test.ts`).
   `productName` of `package.json` and `electron-builder.yml` say the same for the packaged build.
3. **Development name on macOS: patch the Electron bundle of `node_modules`.** The Dock label, the
   first menu, the application switcher and Activity Monitor read the `Info.plist` of the bundle
   that was started, which is `Electron.app` for `npm run dev:desktop`. `scripts/name-electron.ts`
   (`npm run name:electron`, run by `dev:desktop` and `test:desktop`) writes `CFBundleName` and
   `CFBundleDisplayName` = `TimeToUnfix`: idempotent, nothing off macOS, tolerates a missing binary
   (tries the download, otherwise one line and exit code 0), plutil fallback for a binary plist,
   touches the bundle so that LaunchServices re-reads it. Nothing outside the git-ignored
   `node_modules` changes. *Rejected*: a named copy of the bundle (250 MB, renamed helpers, stale at
   every Electron upgrade), a shell wrapper (the Dock reads the bundle), a package build at every
   run (too slow), `app.setName` alone (it does not change the bundle labels).
   *Checked on a Mac* (Electron 45): the patched bundle starts without a signature error, so the
   ad-hoc `codesign` fallback was not needed; `lsappinfo` reports `TimeToUnfix` for the running
   application (test `macOS: the system names the development launch TimeToUnfix`); the helper
   processes keep their `Electron Helper` names in the process list (they are children of the named
   application; the packaged app has `TimeToUnfix Helper`).
4. **Packaged names.** `productName: TimeToUnfix`, `artifactName: ${productName}-${version}-${os}-${arch}.${ext}`
   (`TimeToUnfix-0.1.0-mac-arm64.dmg`), `executableName: TimeToUnfix` for Windows and Linux, the
   document type `TimeToUnfix document`, the file filter of the native dialogs. The bundle is
   `TimeToUnfix.app` (`Contents/MacOS/TimeToUnfix`), the Windows executable `TimeToUnfix.exe`, the
   deb folder `/opt/TimeToUnfix`. The deb package name stays `timetounfix` (the npm name). The
   workflows, the packaged smoke helper and the gate of the batch skill follow
   (`scripts/packaging.test.ts`).
5. **Kept**: the npm package name `timetounfix`, the app id `io.github.marcdugue-hub.timetounfix`,
   the `.ttufx` extension, the `app://` protocol, the document format (version 1).
6. **What "stays as it is" means.** `openspec/` (archive, current changes, main specs: the main
   specs change when this change is archived) and `docs/decisions/` are not read by the guard and
   not edited. The word "unFIX" stays where it names the organization model. The accessible name of
   the board was the only dictionary entry holding the old name: English reads `unFIX diagram`,
   French stays `Tableau unFIX`. The product name is not a dictionary key (same in both languages).
7. **User data moves.** `app.setName` and the new `productName` move the user data folder from
   `unFIX board` to `TimeToUnfix` (recent files, single-instance lock). No public release exists
   yet, so there is no migration: an earlier install sees an empty Open Recent list once and may
   delete the old folder by hand.

## Consequences

- A later rename is the same change again, with a guard test to catch what is missed.
- `npm ci` or an Electron upgrade restores the original bundle; the next `dev:desktop` patches it
  again.
- `~/.cache/ttufx-batch/gate-pkg.sh` (outside the repository) names the packaged executable and
  must be updated by hand to `release/mac-arm64/TimeToUnfix.app/Contents/MacOS/TimeToUnfix`.
