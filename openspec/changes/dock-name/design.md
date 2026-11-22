# Design

## Context

See proposal.md (Why). The change `app-name` (decision of its design D3) patched `CFBundleName`
and `CFBundleDisplayName` of `node_modules/electron/dist/Electron.app/Contents/Info.plist` and set
`app.setName('TimeToUnfix')`. The owner still sees "Electron" in the Dock tooltip.

### What was observed (2026-11-22, macOS 27.2, Electron 45.0.0, arm64)

The investigation ran during the propose step, in a graphical session, on copies or on the
bundle of this worktree; every process started for it was stopped by its PID. The Dock labels
were read with `osascript -e 'tell application "System Events" to tell process "Dock" to get name
of every UI element of list 1'` (this works from the terminal when it holds the Accessibility
permission), the system names with `NSRunningApplication` (JXA), `lsappinfo` and System Events.
"Probe" is a two-line Electron app (`app.whenReady`) in a scratch folder; "main" is
`electron/dist/main.js` of this worktree with its own `--user-data-dir`.

| Launch | Dock label | Menu bar (first menu) | `localizedName` (switcher) | LaunchServices name |
| --- | --- | --- | --- | --- |
| Patched `node_modules/.../Electron.app`, probe | **Electron** | — | TimeToUnfix | TimeToUnfix |
| Patched `node_modules/.../Electron.app`, main (today's dev launch) | **Electron** | TimeToUnfix | TimeToUnfix | TimeToUnfix |
| Owner's running dev instance (main checkout, started 2026-11-19) | **Electron** | — | TimeToUnfix | TimeToUnfix |
| APFS clone renamed `TimeToUnfix.app` (executable still `Electron`), probe | TimeToUnfix | — | TimeToUnfix | TimeToUnfix |
| Clone `Electron.app` + `LSHasLocalizedDisplayName` + `InfoPlist.strings` (en, en_GB, fr) + `lsregister -f`, probe | **Electron** | — | TimeToUnfix | TimeToUnfix |
| Clone renamed `TimeToUnfix.app`, started through a symlink `Electron.app -> TimeToUnfix.app` | **Electron** | — | TimeToUnfix | TimeToUnfix |
| Symlink `TimeToUnfix.app -> node_modules/.../Electron.app`, started through the symlink, probe | TimeToUnfix | — | TimeToUnfix | TimeToUnfix |
| Same symlink, main | TimeToUnfix | TimeToUnfix | TimeToUnfix | TimeToUnfix |
| Packaged `release/mac-arm64/TimeToUnfix.app` (`npm run package -- --dir`), main | TimeToUnfix | TimeToUnfix | TimeToUnfix | TimeToUnfix |

Other facts:

- The LaunchServices database (`lsregister -dump`) already holds `name: TimeToUnfix` and
  `displayName: TimeToUnfix` for both `Electron.app` bundles of the machine (this worktree and the
  main checkout). The process name System Events reports (`name`) is `Electron` in every dev case
  (it comes from the executable, `CFBundleExecutable`), `TimeToUnfix` for the package.
- `Electron.app/Contents/Resources` holds only `en.lproj`, `en_GB.lproj` and `fr.lproj`, all empty:
  no `InfoPlist.strings` overrides the plist.
- The packaged app has `CFBundleName`, `CFBundleDisplayName` and `CFBundleExecutable` =
  `TimeToUnfix` and the identifier `io.github.marcdugue-hub.timetounfix`. It is already right.

### Verdict on the hypotheses of the brief

1. Launch Services cache: **not the cause**. The database already has the right name, and a
   forced `lsregister -f` did not change the Dock label.
2. `CFBundleExecutable`: **not the cause** of the Dock label. A bundle named `TimeToUnfix.app` whose
   executable is still `Electron` gets the right label. (It does drive the process name System
   Events reports, which no acceptance item names.)
3. Localized `InfoPlist.strings`: **not the cause**, none exists; adding one with
   `LSHasLocalizedDisplayName` did not change the label either.
4. Found instead: the Dock labels a running application by the **last path component of the
   bundle it was started through** (`Electron.app` -> "Electron"), symlinks not resolved. The
   existing test "macOS: the system names the development launch TimeToUnfix" reads the
   LaunchServices name, which is right, so it passes while the Dock is wrong.

## Goals / Non-Goals

**Goals:**

- The Dock, the menu bar and the application switcher say TimeToUnfix for `npm run dev:desktop`
  and `npm run test:desktop` on macOS; the packaged app keeps saying it.
- Automated checks for what a shell can read: the link the naming step makes, the executable the
  launch picks, the bundle path the system registers, and the Dock labels when the OS-level checks
  are enabled.
- Windows and Linux unchanged.

**Non-Goals:**

- The process name System Events reports for the dev launch (`Electron`, from the executable):
  renaming the executable inside `node_modules` would break Electron's helpers lookup and its own
  install check; not part of the acceptance.
- Any change to the packaging configuration (`electron-builder.yml`): the package is right.
- Any change to the shell code (`electron/`), the page or the HostAdapter.

## Decisions

### D1. A relative symlink `TimeToUnfix.app -> Electron.app` beside the bundle

The naming step (`scripts/name-electron.ts`, `nameElectron`) also creates, on macOS only,
`node_modules/electron/dist/TimeToUnfix.app` as a relative symbolic link to `Electron.app`. It is
idempotent: an entry that already has that name is left as it is (the step never deletes or
replaces something there, so it cannot destroy a folder made by hand; a wrong entry is a
developer's own doing and can be removed by hand). It is created whenever the bundle exists,
including when the plist was already named (the early "already named" return must not skip it).
Off macOS, or with no binary, nothing is created. The result reports a change when the plist or
the link changed.

Alternatives considered:

- Rename `Electron.app` to `TimeToUnfix.app` and rewrite `node_modules/electron/path.txt`:
  Electron's `install.js` compares `path.txt` with its own expected path, so `npm run package`
  (`prepackage`) and any later install would treat Electron as not installed and extract it again;
  and a symlink back from `Electron.app` gives the label "Electron" again (table, row 6).
- A renamed APFS clone (`cp -c`) of the bundle: works (row 4) but is a second copy to keep in sync
  with every Electron upgrade, and APFS clones do not exist on every disk format.
- `lsregister -f`, `InfoPlist.strings`, renaming the executable: do not change the Dock label
  (table and verdict).

### D2. The launch goes through the link on macOS

A pure function exported by `scripts/name-electron.ts`, `devExecutable({ root, platform,
electronPath })`, returns `<root>/node_modules/electron/dist/TimeToUnfix.app/Contents/MacOS/Electron`
on macOS when that path exists, and `electronPath` (what `require('electron')` gives) otherwise and
on Windows and Linux.

- `npm run dev:desktop` replaces its final `electron .` by `node scripts/start-desktop.ts`, a small
  launcher that spawns `devExecutable(...)` with `['.', ...process.argv.slice(2)]`, inherits the
  standard streams, forwards `SIGINT` and `SIGTERM` to the child and exits with its code (what the
  `electron` CLI does). A launcher script rather than a shell substitution, because `npm run` uses
  `cmd.exe` on Windows. Its argument building is a pure function (`launchArgs`) tested by Vitest.
- The desktop smoke: `e2e-desktop/helpers/app.ts` passes `executablePath: devExecutable(...)` to
  `_electron.launch`, and `secondInstance` spawns the same executable, so that both instances come
  from the same bundle path. On Linux and Windows the value is the one used today.
- Nothing changes in `electron/`; the HostAdapter and the preload are not involved (this is
  development tooling, the page never sees it).

### D3. Tests

- Vitest, `scripts/name-electron.test.ts`: the link (made, relative, leads to `Electron.app`,
  `Electron.app` still a folder, `path.txt` unchanged, second run reports no change), nothing off
  macOS (extended existing scenario), and `devExecutable` / `launchArgs`. The temporary repository
  of these tests gets a `path.txt` and an `Electron.app` folder.
- Desktop smoke, `e2e-desktop/product-name.spec.ts`:
  - "macOS: the development launch starts from a bundle named TimeToUnfix": `lsappinfo info -only
    bundlepath <asn>` of the launched PID, whose output holds `bundle path="<path>"`; polled until
    it ends with `/TimeToUnfix.app`; skipped off macOS and outside a graphical session (the existing
    `graphicalSession()` and its reason).
  - "macOS: the Dock names the development launch TimeToUnfix": skipped unless `OS_KEYS`
    (`TTUFX_OS_KEYS=1`, its existing reason). Reads the Dock tile labels (the System Events command
    above) before the launch and polls them while the app runs: one more `TimeToUnfix`, no more
    `Electron`. Counting relative to the state before the start keeps the test independent of the
    owner's own running instances.
  - The existing system-name test stays as it is (its wording is corrected in the spec only).
- Packaged smoke, `e2e-packaged/packaged.spec.ts`: "macOS: the system names the packaged app
  TimeToUnfix" reads the bundle path and the name with `lsappinfo` for the packaged PID (skipped off
  macOS and outside a graphical session). The `lsappinfo` reading helpers move to a shared module
  (`e2e-desktop/helpers/os.ts`, which the packaged smoke already imports from for dialogs and PDF).
  This scenario and the extended "touches nothing off macOS" one hold already today: they cannot be
  seen failing; they are committed alone as tests with a `Red: n/a` line saying so (tasks).

### D4. Choices made without the owner (nobody can answer during the run)

- The link rather than a clone or a rename (D1), as the smallest change that keeps
  `npm run dev:desktop`, `npm run test:desktop` and `npm run package` working on the three systems.
- No `lsregister` call: it does not change the label (observed), and adding it would only add a
  macOS-only side effect to test.
- The Dock label is checked automatically only with `TTUFX_OS_KEYS=1` (it needs the Accessibility
  permission, like the other OS-level specs); without it, the bundle-path test covers the cause.
- Activity Monitor is not checked automatically (no scriptable reading); it stays a manual check.

### D5. Choices made during apply

- The launch helper of the desktop smoke (`e2e-desktop/helpers/app.ts`) is changed in the
  implementation commit of task 3.2: it is the implementation of "the desktop smoke starts Electron
  through that path", although `tdd-check.sh` classifies every `e2e-desktop/` file as a test file
  (that commit changes no test).
- Task 3.3 (moving the `lsappinfo` readers to `e2e-desktop/helpers/os.ts`) is done in the test
  commit of task 4.1, which needs them: a `refactor` commit may not touch test files, and every
  `e2e-desktop/` file is one.
- The naming step also reports a change when only the link was made on a plist already named (a
  second Vitest case of "The naming step gives the development bundle a path named TimeToUnfix").
- `dev:desktop` keeps the single-instance behavior of the shell: when another development instance
  runs on the default user data folder (for example the owner's instance started from another
  checkout), the new launch hands its arguments to it and quits at once; the manual start of task
  2.3 was therefore made with its own `--user-data-dir`.
- Starting an app bundle from the agent's sandboxed shell prints a harmless
  `sandbox_extension_issue_file_to_process failed` line for `TimeToUnfix.app`; the GUI checks ran
  outside that sandbox.

## Risks / Trade-offs

- [The Dock rule is observed, not documented by Apple] -> the bundle-path test and the Dock test
  (OS keys) would show a regression on a future macOS.
- [An entry named `TimeToUnfix.app` made by hand in `node_modules/electron/dist`] -> left
  untouched; the launch goes through it, and if it is not a working bundle the launch fails
  visibly and the entry can be removed by hand.
- [`npm ci` or an Electron upgrade removes the link] -> `dev:desktop` and `test:desktop` run the
  naming step first; until then `devExecutable` falls back to Electron's own path, so the launch
  never breaks (the Dock then says "Electron" and the bundle-path test fails, as it should).
- [Playwright's `executablePath` with a path through a symlink] -> observed working with the real
  `main.js` (table, row 8); the desktop smoke runs it on every macOS gate.
- [The Dock test counts tiles while other apps may start] -> a new unrelated "Electron" tile during
  the few seconds of the poll would fail it; acceptable for an opt-in OS-level spec.

## Migration Plan

None for users: development tooling only. A developer gets the link at the next
`npm run dev:desktop` or `npm run test:desktop` (or `npm run name:electron`). Rollback: revert the
change; the stale link in `node_modules` is harmless.

## Manual check for the owner

After the change, on macOS: `npm run dev:desktop`, then look at the Dock tooltip, the menu bar,
the application switcher (Cmd+Tab) and Activity Monitor; and the packaged app
(`npm run package -- --dir -c.directories.output=<folder outside iCloud>`, open
`<folder>/mac-arm64/TimeToUnfix.app`): the same four places. An instance started before the change
keeps its old Dock label until it quits.
