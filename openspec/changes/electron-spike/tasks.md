# Tasks

Working rules for this change:

- Work on branch `change/electron-spike` (already created from `main`). Conventional Commits, one commit per task group at least.
- Test first: write the failing test, run it, and see it fail before the implementation. If a test passes immediately, prove it can fail (disable the behavior temporarily) and record "passes without code" in the findings.
- Spec scenarios are Playwright `_electron` tests in `e2e-desktop/desktop-shell.spec.ts`, titled exactly `<Requirement> › <Scenario>`; pure logic gets a Vitest test first.
- **Measures are written down as they are taken** (a draft of the findings, then 0017), each with the command or the observation behind it. A finding is measured or observed, never guessed.
- **Stop rule**: if a risk cannot be made to pass without changing the spec or the plan of change 3, stop and report the failing risk with its evidence to the owner. Do not work around it silently and do not weaken a test.
- Nothing in `src/` changes. If a measure shows that it must, that is a finding for change 3, not an edit here.
- Remove the throwaway probes before keeping the seed. Never commit a file larger than 20 MB.

## 1. Toolchain and skeleton

- [x] 1.1 Add `electron` as an exact-pinned dev dependency (latest stable at apply time), record its version and Chromium version, and verify `npx electron --version` runs and `npm ci` succeeds from a clean `node_modules`; note the download size and the `npm ci` time before and after
- [x] 1.2 Create `electron/` (`main.ts`, `preload.ts`, `menu.ts`, `tsconfig.json`), the git-ignored `electron/dist/`, the `main` entry in `package.json` and scripts (`build:electron`, `test:desktop`); verify `npm run build:electron` produces `main.js` and a CommonJS `preload.js`, and `npm run typecheck` and `npm run lint` still pass
- [x] 1.3 Add the `electron` Playwright project (`testDir: e2e-desktop`, no web server) and verify `npx playwright test --project=electron --list` lists the desktop tests and `--project=chromium --list` lists none of them

## 2. Loading the build (risk c): `app://`, WASM and CSP

- [x] 2.1 Measure `file://`: load `dist/index.html` from a throwaway window and record whether the WASM fetch and the board work (and the origin and CSP limits); verify the observation is written in the findings draft
- [x] 2.2 Write the failing test `The editor runs in a desktop window › The built editor starts with its core` (one window, board drawn, `__e2e.ready`, no console error or failed request) and see it fail
- [x] 2.3 Implement the privileged `app://` scheme, the file handler (MIME table with `application/wasm`, refusal of paths outside `dist/`) and the CSP header, then verify the test passes; verify a Vitest test of the path guard (`..`, encoded `..`, absolute paths, backslashes) passes, written first
- [x] 2.4 Tighten the CSP: remove each directive in turn, note what breaks, and keep the strictest policy that passes; verify `unsafe-eval` is absent and every loosened directive has a reason in the findings
- [x] 2.5 Write the failing tests `A drag works in the window` (real mouse drag moves a seeded shape) and `Nothing is loaded from the network` (every request of the page is `app://`), see them fail, and make them pass

## 3. Isolation (risk d)

- [x] 3.1 Write the failing tests of `The page is isolated from the system` (3 scenarios: no `require`, `process`, `module`; the exposed API is exactly the documented list; navigation and new windows denied, permission request denied) and see them fail
- [x] 3.2 Implement the window options, the navigation, window-open and permission handlers and the preload API (`window.ttufx`: platform, menu-command subscription with unsubscribe, allow-listed channels checked in preload and main) and verify the 3 tests pass
- [x] 3.3 Verify the preload does not hand the page `ipcRenderer` or the IPC event (a test lists the keys of `window.ttufx` and calls its subscription with a non-listed channel)

## 4. Test hook and launch (risks e, f)

- [x] 4.1 Write a Vitest test of the pure function that decides whether the hook is allowed (`TTUFX_E2E` and `isPackaged`) and see it fail; implement it and verify it passes
- [x] 4.2 Write the failing tests `The test hook never exists in a release › A normal start has no hook` and `› The test launch setting gives the hook`, see them fail, and implement the launch setting (the query is added by main only when allowed); verify both pass
- [x] 4.3 Add the throwaway dialog probe (test launch mode only), stub `dialog.showOpenDialog` and `showSaveDialog` through `electronApp.evaluate`, and verify main receives the stubbed answer; record the time from `launch` to `ready`; then remove the probe and verify no trace is left (`grep` finds nothing)

## 5. Menu, clipboard and keyboard (risks a, b)

- [x] 5.1 Write the failing tests of `The Edit commands reach the board` (3 scenarios: Copy then Paste, Cut as one undoable step, Copy with nothing selected leaves the clipboard) driven by clicking the menu items through `electronApp.evaluate`, and see them fail
- [x] 5.2 Build the application menu with the Edit roles `copy`, `cut`, `paste` (no `undo` or `redo` role) and the macOS app menu, and verify the 3 tests pass; record whether `copy`, `cut` and `paste` reach `document` with `clipboardData`, with a custom menu and with `Menu.setApplicationMenu(null)` for comparison
- [x] 5.3 Measure which injection exercises the native accelerator path on this Mac: `page.keyboard.press`, `webContents.sendInputEvent`, a menu item `click`, and an OS-level key press (System Events, Accessibility permission); record for each whether the menu consumed it and whether the gateway's `keydown` ran
- [x] 5.4 Write the failing tests of `Undo and redo work from the menu and the keyboard` (5 scenarios: undo and redo from the keyboard by the best route of 5.3, from the menu, not run twice, Duplicate, Save and Open) and see them fail
- [x] 5.5 Implement M1 (accelerators displayed, not registered) for undo, redo, duplicate, save and open with menu clicks sent to the page by the preload channel; verify the 5 tests pass and record, key by key (Cmd+Z, Cmd+Shift+Z, Ctrl+Y, Cmd+D, Cmd+S, Cmd+O), whether the key reached the page; if one does not, try M2 for it and record why M1 failed
- [x] 5.6 Verify undo and redo are not an undo of text: with a text open in a shape, Cmd+Z undoes the text edit and not the board (same as the browser); record the result
- [x] 5.7 Undo/redo impact: list in the findings every command that now has a menu entry and confirm each is one undoable step by the same test as in the browser; confirm no new gesture was added

## 6. Linux CI (risk g)

- [x] 6.1 Add the `desktop` job to `.github/workflows/e2e.yml` (Node, Rust, `npm ci`, `npm run build`, `build:electron`, `xvfb-run -a npx playwright test --project=electron`, trace upload on failure) and `ELECTRON_SKIP_BINARY_DOWNLOAD=1` in `ci.yml` and in the Chromium job; verify the YAML is valid (`actionlint` if available) and that a docs-only change still runs none of them
- [ ] 6.2 Push the branch (apply step), run the job, and record in the findings whether Electron starts on the runner without `--no-sandbox`; if not, apply the remedies of design D7 in order and record which one worked; verify the job is green and note its duration

## 7. Findings and decisions

- [x] 7.1 Write `docs/decisions/0017-electron-shell-findings.md`: the decision, the go/no-go table for (a) to (g), one section per risk with its measure, the values chosen (CSP, versions), the carried risks (Windows, packaged build, real keys) and "To check by the owner on a Mac"; verify every verdict cites a measure or an observation
- [x] 7.2 Add status notes with a pointer to 0017 in decisions 0001, 0003, 0009 and 0010, and the row of 0017 in `docs/decisions/README.md`; verify 0008 to 0016 are untouched (`git diff` on those files is empty)
- [x] 7.3 Update `AGENTS.md` (the shell line, the commands `build:electron` and `test:desktop`, the `e2e-desktop/` folder, the `electron/` layer), `openspec/config.yaml` context and `docs/open-questions.md` (shell answered; open questions raised by the findings); verify the commands listed in `AGENTS.md` run
- [x] 7.4 Decide the seed's fate with the findings: keep `electron/`, `e2e-desktop/`, the project and the job as the seed of change 3 (probes removed), or discard; verify `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run build`, `npm run test:unit`, `npm run test:core`, `npx playwright test --project=chromium` and `npm run test:desktop` all pass
- [ ] 7.5 Owner checkpoint: show the verdict table and the keyboard findings (M1 or M2), and the list of owner checks on a Mac; record the owner's answer in 0017 before the change is archived. Open the pull request in the apply step and wait for green CI
