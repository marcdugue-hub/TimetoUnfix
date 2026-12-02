# 0017 - The desktop shell is Electron: decision and findings of the spike

**Status**: Accepted pending the owner's checks on a Mac listed under "To check by the owner on a Mac" and the owner's answer on the keyboard mechanism (change `electron-spike`, 2026-10-21). The owner decided before the spike: Electron, no WebKit, the web build stays a bench, Safari is not supported.

**Follow-up (online mode, 0101, 2026-12-02)**: the web build becomes a deliverable, the online product served by the owner's server; Chromium stays the main test target, a smoke suite also runs on Firefox and WebKit (Safari); the desktop shell stays Electron and does not open online documents in this batch.

**Follow-up (packaging, 0019)**: the "Packaged app" risk below is answered: inside an `asar` archive the page, the core and the hook switch work unchanged (`asarUnpack` was not needed) and the packaged smoke proves it on a real macOS package, the AppImage and the Windows unpacked app. The "Unsigned builds" risk is answered by the README (Gatekeeper and SmartScreen steps) and by the ad-hoc signature of the macOS app. Windows is still unproven by a person.

**Follow-up**: the shell was built by change `electron-shell`, see 0018 (host contract, Save in place, windows, IPC checks). Where the two differ, 0018 is current: the preload channel `onMenuCommand` and `platform` of the seed were removed (every menu command has a key), and the menu follows the host locale.

## Context

0001 left the shell open ("Electron or Tauri, chosen after the first spike"). The owner chose Electron and gave up WebKit: Electron ships its own Chromium on the three systems, so there is one engine, and the CI time spent on WebKit goes away (change `drop-webkit`). A few risks decide the design of the shell and are cheap to measure before building it: a custom application menu consumes keys on macOS and undo/redo is a first-class requirement; the board relies on the DOM events `copy`, `cut` and `paste` on `document` (0016, D4); `file://` very probably cannot load the WASM; Playwright's `_electron` sends keys through the debugging protocol, which skips the native menu; Linux CI needs a display and a working Chromium sandbox. This spike answers each with a measure made on one Mac (darwin, Apple silicon), as `core-spike` did for the core.

## Decision

- The desktop shell is **Electron**, one Chromium engine on macOS, Windows and Linux. Version policy (owner): the latest stable at the time of the change, **pinned exactly**, bumped by hand; Dependabot or Renovate is a follow-up of `desktop-packaging`.
- The **web build stays as a test and development bench, not a deliverable**: `npm run dev`, `?e2e=1`, `webHost()`, the hand-over by `postMessage` and the blocked-window fallback stay live code. **Safari is not supported.** The main Playwright suite stays on the web build in Chromium (the shell's own engine); the fluidity measures stay on web Chromium only.
- The shell gets a **smoke test only**, Playwright `_electron` on the unpackaged app (`e2e-desktop/`), not the whole suite.
- `electron/` is built with **`tsc` alone** (owner): no bundler, the preload is CommonJS.
- The page is loaded from a privileged **`app://ttufx/` protocol** under a strict CSP; `file://` is a no-go (verdict c).
- A menu command does what the keyboard does: menu items show their accelerator without registering it (**M1**), and a click presses the same key in the focused page (verdict b).

## Values chosen and measured

| | Value |
|---|---|
| Electron | 45.0.0 (the `latest` dist-tag on 2026-10-21), pinned exactly in `package.json` |
| Inside it | Chromium 156.0.8078.48, Node 24.22.0, V8 15.6 |
| Playwright | 1.64.0 (the existing pin), `_electron.launch` works with Electron 45 |
| TypeScript | 7.0.2: `moduleResolution: node10` is gone, so `electron/tsconfig.json` uses `NodeNext` with an `electron/package.json` that says `"type": "commonjs"` (the root package is an ES module package) |
| Install | `npm ci` 1.9 s with Electron against 1.6 s without (cached registry). **The package has no install script**: `npm ci` downloads nothing, the first launch downloads the binary (a 128 MB zip, 258 MB unpacked, `~/Library/Caches/electron` on a Mac). So the jobs that do not run Electron need no `ELECTRON_SKIP_BINARY_DOWNLOAD`, and the `desktop` job caches `~/.cache/electron`. |
| Start | from `electron.launch` to `window.__e2e.ready`: 1194, 940 and 898 ms (warm, this Mac); the 18 desktop tests take about 22 s with one app start each |
| Window | 1280 by 800 content size |
| CSP | `default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'` |

## Verdict per risk

| Risk | Verdict | Evidence |
|---|---|---|
| (a) `copy`, `cut`, `paste` reach `document` under a custom menu | **Go** | Roles in the Edit menu; real Cmd+C, X, V and real menu clicks give `beforecopy` + `copy`, `cut`, `paste` on `document` with `clipboardData`, even with no DOM selection |
| (b) Menu accelerators against the gateway's `keydown` | **Go** with M1 | Real OS keys: the page gets every Cmd key first; with M1 each key runs once; menu clicks press the same key |
| (c) Loading the Vite build and the WASM | **Go** with `app://`; `file://` **no-go** | `file://` loads nothing; `app://` runs with the strict CSP |
| (d) Isolation | **Go** | 5 desktop tests (no Node, frozen API, no IPC leak, no navigation, no permission) |
| (e) Playwright `_electron`, native dialogs | **Go** with three limits | Stub through `electronApp.evaluate` reaches main; limits below |
| (f) The `?e2e=1` hook | **Go** | Added by main only for an unpackaged test launch; a Vitest test covers the packaged case |
| (g) Linux CI, xvfb, sandbox | **Go**, no workaround | First run of the `desktop` job on `ubuntu-24.04` (image 20261012.334.1): Electron started under `xvfb-run -a` without `--no-sandbox`, a `sysctl` or a `chrome-sandbox` fix; 22 of 23 tests passed on that run and the failing one was a test defect, fixed; the second run was green, 74 s for the job (below) |

### (a) The Edit commands and the clipboard events

The Edit menu has `cut`, `copy` and `paste` as native roles and no `undo` or `redo` role (those act on the page's text, never on the board history). Measured on this Mac with a real `Cmd+C`, `Cmd+X`, `Cmd+V` (System Events) and with real clicks on the menu bar items (System Events): the page receives `beforecopy` and `copy` (or `cut`, `paste`) on `document` and the event carries `clipboardData`; the page's own copy wrote the fragment there and the paste read the system clipboard text. They fire **with no selection in the DOM** (the board's selection is not a DOM selection): `webContents.copy()`, which the role runs, dispatches the event on `BODY` all the same. With nothing selected on the board, Copy fires the event, the page cancels it and the clipboard keeps its text (tested).

Comparison with `Menu.setApplicationMenu(null)`: on macOS Electron then keeps its default menu, which has the same Edit roles, so the result is identical and "no menu at all" cannot be measured on a Mac; with that default menu `Cmd+Z` reaches the native Undo role (the page's text only), which is why the custom menu has no Undo role.

### (b) Accelerators and undo/redo

What was measured, on this Mac, with real keystrokes sent through the operating system:

- **The page receives the key first.** For every shortcut (`Cmd+C`, `X`, `V`, `Z`, `Shift+Z`, `D`, `S`, `O`, and `Ctrl+Y`) the gateway's `keydown` runs once. A menu accelerator that is registered fires only if the page did not cancel the key; the gateway cancels `z`, `y`, `d`, `s` and `o`, so a registered accelerator would not run twice either on the board.
- **M1** (accelerator shown, not registered, `registerAccelerator: false`) and **M2** (registered) both passed all five native specs, including undo in an open text. M1 is kept: a command has one path from the keyboard (the page), nothing depends on the order "page first, menu second", and Cmd+Z in an open text stays the text editor's. M2 passes only because the click re-injects the key; it buys nothing.
- **A menu click presses the key.** `Undo`, `Redo`, `Duplicate`, `Save` and `Open` items do `webContents.sendInputEvent` with the key the keyboard would give (`electron/keys.ts`, one pure function tested per platform, Control and `Ctrl+Y` for redo off macOS). The event is trusted, reaches the focused element and the gateway, so the effect is the keyboard's: one undoable step, with the same effect on the selection, and in an open text the text's undo (checked with the real menu bar: Edit > Undo in an open text undoes the text and leaves the board history untouched). **No page change was needed.** The channel `window.ttufx.onMenuCommand` stays in the seed for commands that have no key (the `electron-shell` change decides; see "Consequences").
- **What each route proves.** Playwright's `keyboard.press` goes through the debugging protocol straight to the page and skips the native menu: it proves the page's handler, nothing about the menu. `webContents.sendInputEvent` is the same (and is the mechanism of the menu click). A programmatic `menuItem.click()` runs custom items, and is **a no-op for the Cut, Copy and Paste roles on macOS** (the native selector is not run), so the Edit tests call `webContents.copy()`, `cut()`, `paste()` there. Only a key or a click sent through the operating system exercises the native path: `native-keys.spec.ts` does it, opt-in (`TTUFX_OS_KEYS=1`, macOS, the terminal needs the Accessibility permission, the app is put in front first and the spec stops if it loses the focus).
- **Side effect found.** In the web host, `Cmd+S` clicks a download link and `Cmd+O` clicks a file input: in Electron the first opens a native save panel and the second a native open panel, which blocks the keys that follow. The tests spy these two calls; `electron-shell` replaces them with host dialogs.
- **System Events cannot find** the item labelled `Open...` (error -1728, probably the ellipsis); `getMenuItemById` finds it. Not a product problem; use the Unicode ellipsis in the shell.

Undo/redo impact (5.7): the commands that now have a menu entry are Undo, Redo, Duplicate, Cut, Copy, Paste, Save and Open. Each does what its key does. Cut and Duplicate are one undoable step by the same test as in the browser (`history` `{undo: 1}` then restored), Copy, Save and Open leave no step, Undo and Redo move the history by one. No new gesture and no new input was added; the page was not changed.

### (c) Loading the build and the WASM

`file://` (a throwaway window on `dist/index.html`): a blank page and no error, because the Vite build uses absolute `/assets/...` addresses that resolve to `file:///assets/`; with the addresses made relative by hand the page runs and draws, then fails with `TypeError: Failed to fetch` because the WASM address is absolute too and Chromium cannot `fetch` a `file:` address; the origin is opaque and no CSP header is possible. **No-go.** The privileged scheme `app` (`standard`, `secure`, `supportFetchAPI`, `stream`; not `bypassCSP`) serves `dist/` under `app://ttufx/` through `protocol.handle`: an explicit MIME table (`application/wasm`), a path guard that decodes the path and refuses `..`, encoded `..`, empty segments, backslashes, colons and null bytes (Vitest, 5 tests), and the CSP on every response. A desktop test checks that every request of the page is for `app://ttufx/` and that the WASM is one of them.

CSP, found by removing one directive at a time with a probe that opens a text, toggles bold and opens the avatar grid, and collecting `securitypolicyviolation`: `wasm-unsafe-eval` is needed (the core does not compile without it) and `unsafe-eval` is never allowed (a Vitest test); `connect-src 'self'` is needed (the page fetches its WASM); `style-src 'unsafe-inline'` is needed, both for style elements (the page's own and its text editor) and for style attributes (many); everything else, including `img-src` beyond `'self'`, fonts and `data:` or `blob:`, was not needed and is denied by `default-src 'none'`. Removing `'unsafe-inline'` would need a page change (hashes or no inline style): a follow-up, not a finding against the shell.

### (d) Isolation

`contextIsolation`, `sandbox`, no `nodeIntegration`, `webSecurity` on. Navigation, redirect and `window.open` are denied; every permission is denied: **without the handler Electron grants everything** (the notification, geolocation and camera permissions all read `granted` in the test before the handler was installed). The preload exposes one frozen object `window.ttufx` with `platform` and `onMenuCommand(callback)`, which returns its own unsubscribe; the callback receives one plain string and only from the listed commands and the listed channel; the event and `ipcRenderer` never reach the page. Tests: no `require`, `process`, `module`, `global` or `ipcRenderer`; the exact key list; a listed command, an unlisted command, an object and a message on another channel (only the first arrives, as `'undo'`); the window stays on `app://` after an attempt to navigate or open; every permission reads `denied`.

### (e) Playwright `_electron`

`_electron.launch` works on the unpackaged app with Electron 45 and Playwright 1.64. Native dialogs are stubbed by assigning `dialog.showOpenDialog` and `showSaveDialog` on the `electron` module from `electronApp.evaluate`; a throwaway probe in main (removed, `grep` finds nothing) received the stubbed answers, because compiled main reads `electron_1.dialog.x` at call time. Three limits: (1) the keyboard and the menu, see (b); (2) **a `main` that throws at load makes `launch` hang until the test timeout** and prints nothing: debug with `DEBUG=pw:browser`; (3) after a denied navigation (`location.href = 'https://...'`) a `locator` assertion waits forever for a navigation that main cancelled, so the test reads the page with `page.evaluate`. Playwright's `webServer` is global, so the desktop project has its own config file `playwright.desktop.config.ts` (no web server) instead of a project of the main config; `npx playwright test --project=chromium` never lists the desktop tests (checked).

### (f) The test hook

The page's hook stays behind `?e2e=1`, so `src/` did not change. Main appends the query only when `TTUFX_E2E` is `1` **and** the app is not packaged (`hookAllowed`, tested in Vitest); in a packaged app the variable is ignored. The page cannot be sent to another address (verdict d). Two desktop tests: a normal start has no `window.__e2e` and no query; the test launch has it. The packaged case is covered by the pure function until `desktop-packaging` runs a packaged smoke.

### (g) Linux CI

The `desktop` job (ubuntu-latest, which was `ubuntu-24.04`, image version 20261012.334.1 on 2026-10-21) runs `npm ci`, the Rust setup, `npm run build`, then `xvfb-run -a npm run test:desktop`. **Electron started without any of the remedies of the design** (the `sysctl` for unprivileged user namespaces, a fix of the permissions of `chrome-sandbox`, `--no-sandbox` in the job only): none was needed, so none is in the workflow and the app never carries `--no-sandbox`. The binary was downloaded at the first launch (about 8 s for the first test, the cache was empty), `npm ci` took 4 s, the build 15 s, the whole test step 26 s and the job 75 s. On Linux the Edit roles are clicked with the real `item.click()` (the macOS limit of (b) does not apply) and the copy and paste events reach the page under `xvfb`. One test failed on that first run, and it was a defect of the test and not of the shell: it asked for a camera stream, which fails with `NotFoundError` on a runner that has no camera before the permission is even looked at; it now reads the permission state (`Notification.requestPermission`, `navigator.permissions.query` for geolocation and camera), which gives `granted` without the handler and `denied` with it, on a Mac with a camera and on a runner without one (checked both ways locally). With that fix the second run of the job was green in 74 s (the Electron cache was still empty on a changed lock hash; the Chromium shards took 8.5 minutes each and the fluidity job 2 minutes, the same jobs as before the change). Not measured: other images (a self-hosted runner or a distribution with `kernel.apparmor_restrict_unprivileged_userns=1`), where the sandbox may refuse to start: the remedies of the design are the order to try, and `--no-sandbox` only in CI.

## Carried risks

- **Windows** was not measured (no machine). Accelerator handling, `Ctrl+Y`, the native roles and the path guard (backslashes, drive letters are refused by unit tests) are expected to work and unproven; the first packaged build on a Windows runner (`desktop-packaging`) and the owner's checks tell.
- **Linux, real keys**: `xvfb` and the debugging protocol cannot press a real accelerator; only the page's handler is proven there.
- **Packaged app**: `PAGE_ROOT` is computed from `__dirname`, `app.isPackaged` is read by the hook switch, and an `asar` archive changes both: `desktop-packaging` re-measures.
- **Electron cadence**: a new major about every eight weeks, each with a Chromium update. Pinned and bumped by hand.
- **The `unsafe-inline` for styles** (verdict c) widens the CSP for style only.
- **First launch downloads 128 MB** (cached afterwards); a developer behind a proxy or without network cannot run the desktop smoke.
- **Unsigned builds** (`desktop-packaging`): macOS Gatekeeper and Windows SmartScreen warnings.

## Consequences

- `electron/` (main, preload, menu, CSP, path guard, key table, hook switch), `e2e-desktop/` (windows, isolation, hook, Edit menu, undo menu, opt-in native keys), the config `playwright.desktop.config.ts`, the scripts `build:electron` and `test:desktop` and the CI job `desktop` are kept as the seed of `electron-shell`. `typecheck` also checks `electron/`; Vitest also runs `electron/*.test.ts`.
- `electron-shell` decides between the two ways to carry a menu command to the page, with the spike's evidence: (1) keep the key injection of the seed (no page change, the effect is the keyboard's by construction, text-edit aware, but it couples the menu to the page's key bindings); (2) a command channel to a `gateway.command(name)` (explicit and independent of key bindings, a small tested gateway method, and the menu must then decide what Undo means while a text is open). Recommendation: keep (1) for undo, redo, duplicate, save and open, and use the channel for commands that have no key. The preload channel is already there and tested.
- Menu labels must come from the host locale (the seed menu is English only).
- The decisions 0001, 0003, 0009 and 0010 carry a status note that points here.

## To check by the owner on a Mac

An automatic route cannot press the keys of a person. Run `npm run build && npm run build:electron && npx electron .` (or `npm run test:desktop` for the smoke) and check:

1. With the real keyboard, on a few shapes: Cmd+Z, Cmd+Shift+Z (and Ctrl+Y), Cmd+D, Cmd+C, Cmd+X, Cmd+V, Cmd+S, Cmd+O. Each acts once. (Cmd+S and Cmd+O show the system save and open panels until `electron-shell`: expected.)
2. The Edit menu of the menu bar: Undo, Redo, Cut, Copy, Paste, Duplicate; File: Open, Save.
3. Open a text in a post-it, type, then Cmd+Z: the text goes back one step and the board does not move.
4. Copy a shape, paste it in another application, and the other way round.
5. A two-finger drag and a pinch on the trackpad over the board (wheel events with Control), and Control + drag for the lasso (no context menu): these were not exercised in Electron.
6. Dead keys and an input method in a text (accents, Japanese or Chinese composition).
7. Quit with Cmd+Q, close the window with Cmd+W, and reopen.
8. Optional, automatic: `TTUFX_OS_KEYS=1 npm run test:desktop` presses real keys and menu items (the terminal needs the Accessibility permission in System Settings; keep the app in front while it runs).

The owner's answer is recorded here before the change is archived: *(to fill in at 7.5)*.
