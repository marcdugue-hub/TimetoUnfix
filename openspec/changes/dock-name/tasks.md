# Tasks

Shorthands: `UNIT` stands for `npx vitest run scripts/name-electron.test.ts`; `DESK` stands for
`npx playwright test -c playwright.desktop.config.ts` (the page and the shell built first:
`npm run build && npm run build:electron`; run `npm run name:electron` only where a task says so,
since it is part of what is under test). The `lsappinfo` and Dock tests run on macOS in a graphical
session; the Dock test also needs `TTUFX_OS_KEYS=1` and the Accessibility permission of the
terminal. Every test is named `<Requirement> › <Scenario>` with the Requirement
`The application is called TimeToUnfix` (desktop-shell) or `The package carries the product name`
(desktop-packaging). No user gesture is added: there is no undo/redo task.

## 1. The naming step makes the TimeToUnfix.app path (desktop-shell, Vitest)

- [x] 1.1 Write the failing test The application is called TimeToUnfix › The naming step gives the development bundle a path named TimeToUnfix in `scripts/name-electron.test.ts` (the temporary repository gets a `node_modules/electron/path.txt` and an `Electron.app` folder holding the plist): after a first `nameElectron` on `darwin`, `TimeToUnfix.app` exists beside `Electron.app`, `readlinkSync` gives the relative `Electron.app`, `Electron.app` is still a directory, `path.txt` reads as before; a second run returns `changed: false` and the link is unchanged. Run `UNIT -t "path named TimeToUnfix"`; expected failure: the assertion that `TimeToUnfix.app` exists (`expected false to be true`). Commit it alone with its `Red:` line
- [x] 1.2 Implement it in `nameElectron` (design D1): create the relative link when the bundle exists and no entry has that name, before the "already named" return; report `changed` when the plist or the link changed. Verify with `UNIT` (all tests, the old ones included) -> passed, commit with its `Green:` line
- [x] 1.3 Write the test The application is called TimeToUnfix › The naming step touches nothing off macOS, extended: on `win32` and `linux`, with a bundle present, no `TimeToUnfix.app` is created. It holds already (the step returns before touching anything off macOS): run `UNIT -t "touches nothing off macOS"`, write down that it passes, commit it alone with `Red: n/a (regression test of behavior that already holds: the step returns before any file step off macOS)`

## 2. The development launch picks the named bundle (desktop-shell, Vitest)

- [x] 2.1 Write the failing test The application is called TimeToUnfix › The development launch starts through the named bundle in `scripts/name-electron.test.ts`: `devExecutable({ root, platform, electronPath })` gives `<root>/node_modules/electron/dist/TimeToUnfix.app/Contents/MacOS/Electron` on `darwin` when that path exists, `electronPath` on `darwin` without it and on `win32` and `linux`; `launchArgs(['--foo', 'x'])` gives `['.', '--foo', 'x']`. Both functions exist only as stubs that throw `not implemented` (declare them with a `Stub:` line in the commit). Run `UNIT -t "starts through the named bundle"`; expected failure: `Error: not implemented` thrown from the stubs, then the equality assertions once they return. Commit the test and the stubs alone with the `Red:` and `Stub:` lines
- [x] 2.2 Implement `devExecutable` and `launchArgs` (design D2). Verify with `UNIT` -> passed, commit with its `Green:` line
- [x] 2.3 Implement the launcher `scripts/start-desktop.ts` (spawns `devExecutable` with `launchArgs(process.argv.slice(2))`, inherits stdio, forwards `SIGINT`/`SIGTERM`, exits with the child's code; no logic of its own beyond the two tested functions) and change `dev:desktop` in `package.json` from `... && electron .` to `... && node scripts/start-desktop.ts`. Verify with `npm run typecheck` and `npm run lint` -> passed, and by hand: `npm run dev:desktop` opens the editor (stop it by its PID); commit as `feat(scripts): …` with a `Green:` line naming `UNIT` and the manual start

## 3. The desktop smoke starts from TimeToUnfix.app (desktop-shell, Playwright)

- [x] 3.1 Write the failing tests The application is called TimeToUnfix › macOS: the development launch starts from a bundle named TimeToUnfix, and › macOS: the Dock names the development launch TimeToUnfix, in `e2e-desktop/product-name.spec.ts`. The first is skipped off macOS and outside a graphical session (`graphicalSession()`, `NO_GRAPHICAL_SESSION_REASON`); it reads `lsappinfo info -only bundlepath <asn>` of the launched PID (`bundle path="<path>"`) and polls until it ends with `/TimeToUnfix.app`. The second is skipped unless `OS_KEYS` (`OS_KEYS_REASON`); it reads the Dock tile labels through System Events before the start, then polls them while the app runs: one more `TimeToUnfix`, no more `Electron`. Run `npm run name:electron` then `TTUFX_OS_KEYS=1 DESK e2e-desktop/product-name.spec.ts -g "starts from a bundle named TimeToUnfix|the Dock names the development launch"`; expected failures: the first poll times out with a received path ending in `/Electron.app`, the second with the `TimeToUnfix` count unchanged. Commit them alone with the `Red:` line
- [x] 3.2 Implement it (design D2): `e2e-desktop/helpers/app.ts` passes `executablePath: devExecutable(...)` to `_electron.launch` and `secondInstance` spawns the same executable. Verify with `TTUFX_OS_KEYS=1 DESK e2e-desktop/product-name.spec.ts` -> all passed (the existing system-name test included), and `DESK e2e-desktop/product-name.spec.ts` without the variable -> the Dock test reported skipped, the others passed; commit with its `Green:` line
- [x] 3.3 Refactor if needed: move the `lsappinfo` readers (name, bundle path) to `e2e-desktop/helpers/os.ts` for reuse by the packaged smoke; tests untouched. Verify with `DESK e2e-desktop/product-name.spec.ts` -> passed, commit as `refactor(e2e-desktop): …` with its `Green:` line

## 4. The packaged app keeps its name (desktop-packaging, Playwright)

- [x] 4.1 Write the test The package carries the product name › macOS: the system names the packaged app TimeToUnfix in `e2e-packaged/packaged.spec.ts`: skipped off macOS and outside a graphical session; for the packaged PID, the bundle path ends with `/TimeToUnfix.app` and the name is `TimeToUnfix`. It holds already (design, Context, last row of the table): build `npm run package -- --dir -c.directories.output=<folder outside iCloud>` and run `TTUFX_APP=<folder>/mac-arm64/TimeToUnfix.app/Contents/MacOS/TimeToUnfix npx playwright test -c playwright.packaged.config.ts e2e-packaged/packaged.spec.ts -g "the system names the packaged app"` -> passed; commit it alone with `Red: n/a (regression test of behavior that already holds: the package is named by electron-builder, design Context)`

## 5. Documentation and decision record

- [x] 5.1 Update `AGENTS.md` (the `dev:desktop`, `test:desktop` and `name:electron` lines: the step also makes `node_modules/electron/dist/TimeToUnfix.app`, the launch goes through it on macOS) and the header comment of `scripts/name-electron.ts`; verify with `npm run lint` -> passed, commit as `docs: …`
- [ ] 5.2 Write `docs/decisions/0085-dock-name.md` (next free number; check `docs/decisions/`): the observation table and the verdict on the hypotheses of design Context, decisions D1 and D2, the manual check for the owner; add its row to `docs/decisions/README.md`; verify with `npm run lint` -> passed, commit as `docs(decisions): …`

## 6. Gate

- [ ] 6.1 Run the gate and verify each command passes: `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core`, `npm run test:unit`, `npm run test:e2e`, `npm run build`, `npm run test:desktop` (the bundle-path test run, not skipped, in the graphical session), `TTUFX_OS_KEYS=1 npm run test:desktop -- e2e-desktop/product-name.spec.ts` (the Dock test run), and the packaged smoke of 4.1
- [ ] 6.2 Write in the final report the manual check for the owner (design, "Manual check for the owner"): Dock tooltip, menu bar, application switcher and Activity Monitor, for `npm run dev:desktop` and for the packaged app
