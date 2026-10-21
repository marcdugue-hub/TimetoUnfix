# Design

## Context

The motivation is in `proposal.md`, the behaviors in `specs/desktop-shell`. Current state: one Vite and React page that draws the board; the page reaches its host only through `HostAdapter` (`src/host/`, web implementation `webHost()`); the keyboard is handled by one `keydown` listener of the gateway on `window`, which forwards keys to the core (undo, redo and duplicate are plain `keyDown` inputs with the accelerator modifier; Save and Open are calls of the toolbar buttons' methods); `copy`, `cut` and `paste` are listened on `document` (decision 0016, D4). **There is no undo or redo button**: those two commands exist only as keys. Playwright runs the web build on Chromium only (WebKit left in `drop-webkit`).

Validated by the owner (not reopened here): Electron is the shell; WebKit is abandoned; the web build stays as a dev and test bench with `webHost()` and the hand-over by `postMessage` as live code; Electron gets a smoke test only; fluidity measures stay on web Chromium. Not validated, so recorded below as open questions: the build tool of the `electron/` sources, the Electron version policy.

This is a spike. Its job is a verdict per risk and a seed, not the shell. Shell-dependent parts and the `HostAdapter`: this change adds none; it does not touch `src/host/`. The renderer adapter `src/host/electron.ts` and the narrow preload API for files and windows belong to change 3. The preload of the seed exposes only what the measures need (the platform name and a menu-command channel).

## Goals / Non-Goals

**Goals:**

- A verdict per risk (a) to (g), with a measured number or an observed behavior, written in decision 0017 with a go, go-with-workaround or no-go table.
- A skeleton that survives into change 3 if sound: `electron/`, the `_electron` smoke project, the CI job.
- Keys and menu commands that keep undo and redo first-class, with the cheapest mechanism that works.

**Non-Goals:**

- Native Open and Save, a renderer adapter, windows opened by the shell, locale, `openExternal` through IPC, the full menu, the dev command with hot reload, packaging, signing, auto-update.
- Running the whole Playwright suite in Electron.
- Windows measures (no Windows machine; carried as a risk).

## Decisions

### D1. Layout

- `electron/main.ts`, `electron/preload.ts`, `electron/menu.ts`, `electron/tsconfig.json`; compiled output in a git-ignored `electron/dist/`. The compiled `main` is what `package.json` `main` points to.
- The renderer is the existing build: `npm run build` produces `dist/`; the app serves it. No change in `src/`.
- Smoke tests in `e2e-desktop/*.spec.ts`, Playwright project `electron` in `playwright.config.ts` with `testDir` restricted to that folder; the `chromium` projects keep `testDir: e2e`, so the main suite never starts Electron and the web server is not needed by the `electron` project.
- Layering (checked again in change 3): `electron/` imports nothing from `src/`, `src/` imports nothing from `electron/`. The seed respects it by construction; the preload channel names are duplicated as string constants in a tiny file on each side until change 3 decides how to share them.

### D2. Loading the build: a privileged `app://` protocol

`protocol.registerSchemesAsPrivileged` for `app` (`standard`, `secure`, `supportFetchAPI`, `stream`; not `bypassCSP`), then `protocol.handle('app', ...)` serving files of `dist/` under `app://ttufx/`, with an explicit MIME table (`application/wasm` is what lets the WASM be compiled while streaming), a refusal of any path that resolves outside `dist/` (decoded, normalized), and the CSP as a response header on every document. First CSP to measure: `default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`. Each loosened directive found necessary (TipTap and the SVG patcher may need inline styles) is recorded as a finding with the reason, not added silently.

Before building it, the task first **measures `file://`** (load `dist/index.html`, observe the WASM fetch fail or pass) so that the verdict rests on an observation. If `file://` works, it is not the better choice anyway: it gives an opaque origin and no CSP header, and the finding says so.

*Alternatives considered*: `file://` (see above); a local HTTP server on a random port (rejected: an open port on the machine, and a window that loads from `http://127.0.0.1` is a worse isolation story than a registered scheme); `loadFile` with the WASM inlined as base64 (rejected: 33 % larger, defeats streaming compile, and changes the web build for the shell's sake).

### D3. Menu accelerators and the keyboard (risk b)

What is known from the documentation and to be confirmed by measure: on macOS, a menu item with an accelerator consumes that key combination before the page sees it, so the gateway's `keydown` would never run for it; the `role` commands `undo` and `redo` act on the web contents' native text editing, not on the board history, so they must not be used. Two mechanisms are measured for each of undo, redo, duplicate, save and open, and the cheaper one that passes is kept:

- **M1, display only.** The menu item shows the shortcut but does not register it (`registerAccelerator: false`, an Electron option for exactly this). The key goes to the page and the existing gateway handler runs: no new code path, no risk of running a command twice. Its click (a mouse choice in the menu) must still do the job, which needs M2's channel.
- **M2, registered accelerator plus a command sent to the page.** The menu item's click sends a command name to the focused window through `webContents.send`; the preload relays it to the page; the page runs the same method the toolbar buttons run, and for undo, redo and duplicate sends the same `keyDown` input to the core that the keyboard sends (the core stays the only place that knows what these keys mean). Needs a guard against running a command twice if both paths fire.

Because there is no undo or redo button, "same path as the toolbar buttons" is, for these two commands, "the same input the keyboard produces". If M2 needs a gateway method (`command(name)`), that method is a small, tested addition of change 3; the spike may carry it in the seed as a clearly marked temporary measure to run the scenarios.

Edit menu: `copy`, `cut`, `paste` as native roles (their accelerators then work on macOS and fire the DOM events), no role for undo and redo, no `selectAll` (the board has no such command yet; an Edit item for it would be a promise the page does not keep). What happens in a focused text (TipTap overlay, the avatar name, a text field) is measured too: Cmd+Z must still undo the text, not the board, as in the browser (the gateway already hands the keys to the text while one is open).

Ctrl+Y: one menu item has one accelerator. On Windows and Linux, Ctrl+Y for redo is the keyboard's job (M1) or a hidden second item; measured on macOS only for what exists there (Ctrl+Y is not a macOS convention, and the gateway accepts it).

**Testing the keys.** Playwright's `keyboard.press` in an Electron window goes through the debugging protocol straight to the page, which **skips the native menu**, so a passing `Meta+z` proves nothing about risk (b). The task therefore measures which injection actually exercises the native path: `webContents.sendInputEvent` (probably not either), a call of the menu item's `click` through `electronApp.evaluate` (exercises menu to page, not the OS accelerator), and on this Mac a real key press from the operating system (a scripted keystroke through System Events, which needs the Accessibility permission). What no automatic route can prove goes in 0017 under "To check by the owner on a Mac" with the exact keys, as 0016 did. The spec scenarios "Undo from the keyboard" and "Redo from the keyboard" are tested by the best route found, and the finding says which.

### D4. Isolation (risk d)

`BrowserWindow` with `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`, `webSecurity` left on, no `webviewTag`, no `enableRemoteModule`. `setWindowOpenHandler` returns `deny`; `will-navigate` and `will-redirect` deny any address that is not `app://ttufx/`; `session.setPermissionRequestHandler` denies everything and `setPermissionCheckHandler` returns false. The preload is a sandboxed script: it may use `contextBridge` and `ipcRenderer` only, so it is emitted as one CommonJS file with no imports beyond `electron` (sandboxed preloads cannot load ES modules). It exposes one frozen object (`window.ttufx`) with the platform name and a subscription to menu commands; the subscription returns an unsubscribe function and never hands the page the raw `ipcRenderer` or the event. Channel names are checked in the preload against an allow-list, and again in main for anything received.

### D5. Driving the app from Playwright (risk e)

`_electron.launch({ args: ['electron/dist/main.js'], env })` on the unpackaged app. Native dialogs are stubbed in the main process through `electronApp.evaluate` by replacing `dialog.showOpenDialog` and `showSaveDialog` before the page asks. Since the seed has no Open or Save, a **throwaway probe** (an IPC handler present only in the test launch mode, removed before the seed is kept) calls a dialog so that the stub can be shown to be the thing main uses. The smoke test also checks that the launch is not slowed: the time from `launch` to `ready` is recorded.

### D6. The test hook in the shell (risk f)

The hook stays gated by `?e2e=1` in the page, so `src/` does not change. The main process appends that query to the URL it loads **only if** `process.env.TTUFX_E2E === '1'` **and** `!app.isPackaged`; in a packaged app the variable is ignored. Because `will-navigate` denies other addresses and the page cannot be handed a different URL by the user, a release cannot be turned into a test build by an argument or an address. The smoke tests cover both states (spec "The test hook never exists in a release"); the packaged case is verified for real by change 4's packaged smoke, and until then by the `app.isPackaged` condition being unit-visible in a small pure function tested with Vitest.

### D7. CI on Linux (risk g)

A job `desktop` in `.github/workflows/e2e.yml`, parallel to the Chromium shards, `ubuntu-latest`: set up Node and Rust as the other job does, `npm ci`, `npm run build` (core and page), compile `electron/`, `xvfb-run -a npx playwright test --project=electron`. The first run on the pull request answers feasibility. If Chromium's sandbox refuses to start on the runner (an AppArmor restriction on unprivileged user namespaces on recent Ubuntu images, or `chrome-sandbox` not owned by root with the setuid bit), the order of remedies tried, each recorded: relax the restriction on the runner (a `sysctl`), fix the permissions of `chrome-sandbox`, and only as a last resort the `--no-sandbox` switch **in the CI job only**, never in the app and never as a default. The other jobs (`quality`, the Chromium shards) set `ELECTRON_SKIP_BINARY_DOWNLOAD=1` so that they do not download the binary they never run. macOS and Windows runners are not used here (cost multipliers, decision 0009); they come with change 4 on tags and manual dispatch.

### D8. What is kept

If the verdicts are go: `electron/` (without the probes), `e2e-desktop/`, the `electron` project, the CI job, the scripts, and the `command(name)` path only if it proved necessary and is marked for change 3 to own. If a verdict is no-go or a workaround changes the plan of change 3, the code stays in git history and 0017 says what changes. Stop rule as in `core-spike`: a risk that cannot be made to pass without changing the spec stops the work for the owner.

### D9. Decision records

Decision 0017 holds the decision (Electron; the web build is a bench and not a deliverable; Safari is not supported; one engine on three systems), the go/no-go table, one section per risk with its measure or observation, the values chosen, the carried risks and the owner's checks on a Mac. The amendments are short status notes with a pointer to 0017, not rewrites: 0001 (shell decided), 0003 (level 3 is the `_electron` smoke, WebdriverIO for Tauri no longer applies), 0009 (no WebKit, the `desktop` job, macOS and Windows deferred to packaging), 0010 (the shell does not use the Rust core natively, so the diagram's "also used natively by the shell" is superseded; a headless export would load the WASM in Node). 0008 to 0016 are history and are not edited.

## Risks / Trade-offs

- **Electron's binary weighs on every install** (about 100 MB per OS, a postinstall download). → `ELECTRON_SKIP_BINARY_DOWNLOAD=1` in the jobs that do not run it; recorded in 0017 with the observed size and the `npm ci` time before and after.
- **Playwright's keyboard skips the native menu**, so the strongest test of risk (b) cannot be automated the usual way. → D3 measures the routes available; what is not provable automatically becomes an owner check on a Mac, listed by key. Undo and redo are the only first-class requirement involved, so the menu click path is tested for them in any case.
- **A key handled twice** (menu accelerator and page handler) would undo two gestures. → The scenario "The shortcut is not run twice" is a test, and M1 is preferred because it has one path.
- **Electron moves fast** (a new major about every eight weeks, each with a Chromium update). → The version is pinned exactly; the support policy is an open question below.
- **CSP too loose or too strict.** → Start strict, loosen one directive at a time with a recorded reason; `unsafe-eval` is never accepted, only `wasm-unsafe-eval`.
- **macOS only measured.** The accelerator behavior on Windows and Linux is documented but unmeasured here. → Carried to change 3 and to the owner's checks; Linux CI measures what the debugging protocol can reach.
- **The `command(name)` shim could become a second way to drive the core.** → It must send exactly what the keyboard sends, and is owned by change 3's spec; the spike only proves it is enough.

## Open Questions

- **Build tool for `electron/`.** Options: (1) `tsc` to `electron/dist/` (TypeScript is already a dependency, two small files, no new bundler; the preload must be CommonJS, so the build writes a CommonJS output with its own `package.json` marker); (2) `esbuild` (fast, bundles the preload into one file, one more dependency to pin); (3) `electron-vite` (hot reload for the dev command, a larger tool that also wraps Vite). **Recommendation: (1) for the spike and the seed**, revisit in change 3 when the dev command needs hot reload. Only the build script changes if the owner chooses otherwise. Not blocking.
- **Electron version policy.** Options: pin the latest stable at apply time and bump by hand; pin and track the latest stable with Dependabot or Renovate (a follow-up already noted in change 4). **Recommendation: pin the latest stable at apply time**, write the version and its Chromium in 0017, and leave automation to change 4's follow-up. Not blocking.
- **Whether M1 or M2 wins** is a measure, not a question: it is settled in 0017 and shown to the owner at the checkpoint, because it touches undo and redo.
