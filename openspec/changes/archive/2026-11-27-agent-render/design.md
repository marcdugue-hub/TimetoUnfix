# Design

## Context

See proposal.md (Why). What exists and shapes the approach:

- `ttufx` (`crates/board-cli`, change `agent-cli`) parses its arguments by hand (`SPECS`, `parse`), opens a file with `board_io::open_bytes` into an `Editor`, has the exit codes 0 to 3 and one JSON value with `--json`. Its tests run the real binary in a temporary folder (`crates/board-cli/tests/common`).
- The export is built in the page: `BoardGateway.exportFile` (`src/app/board/gateway.ts`) takes a scope (`page`, `selection`, `frame`, `presentation`), reads snapshots (`scopedSource`, `snapshotExport`, `snapshotSlides`, `readPages`) and builds bytes (`buildFromSnapshot`; PDF pages sized by `framePageSize` / `boxPageSize`), then hands them to the host (`saveExport`, `saveExports`, `exportPdf`). The starting choices of the dialog are `initialChoices(board.export_settings(), grid)`.
- The shell (`electron/main.ts`) sets the name, takes the single-instance lock, registers `app://`, serves the page with its CSP, and opens windows whose page pulls its document with `initialFile`. `handlers.ts` prints a PDF in a hidden window on an in-memory session (`printPdf`) and writes files with `writeAtomic`.
- The preload exposes exactly the functions of `HostAdapter` (spec `desktop-shell`, "The page is isolated from the system"), and the page never learns a path (decision 0018).
- The desktop smoke starts Electron with `electron/dist/main.js`; the packaged smoke starts the package named by `TTUFX_APP`; `bin/ttufx` sits in the resources of every package (change `agent-cli`, D11).
- Electron 45: `app.setActivationPolicy('prohibited')` (macOS), `paintWhenInitiallyHidden`, `backgroundThrottling`.

## Goals / Non-Goals

**Goals:**

- One drawing path: the files of a render are built by the code that builds the files of the Export dialog, so they are the same files.
- A render never reaches, focuses or changes a running app, and shows nothing to the user.
- Clear, early errors from `ttufx` for everything the core can check (file, target), without starting the app.

**Non-Goals:**

- A renderer in Rust, or a rendering of text without the page.
- A live channel to a running app (rendering through the running instance), a watch mode, a render of the unsaved state of an open window: a render reads the file on disk.
- Rendering with no display on Linux as a requirement (D10).
- New options beyond the brief (`--grid`, a page range, a time limit option).

## Decisions

### D1. `ttufx render` resolves the target, the app starts only to draw

`render` is an eighth entry of `SPECS` with the valued options `--page`, `--frame`, `--selection-of`, `--format`, `--scale`, `--out`, `--app` and the flags `--presentation`, `--no-background` (the parser gains flags that take no value). Order of a run:

1. Usage (exit 2): exactly one target, `--out` present, `--format` in `png|svg|pdf`, `--scale` in `1|2|3|4`.
2. Read and open the file (`open` of `lib.rs`, exit 3 with `unreadableFile`, `invalidFile`, `fileFormatTooNew`).
3. Resolve the target on the opened `Editor` (exit 1): `--page` a whole number from 1 to the page count is a position, any other value a page name (`unknownPage`, `ambiguousPage` when two pages share the name); `--frame` an id of a frame, else a frame name across all pages in page order (`unknownFrame`, `ambiguousFrame` with the ids); `--selection-of` ids split on commas, trimmed (`unknownElement`, `elementsOnSeveralPages`); `--presentation` needs at least one slide (`noSlide`). A page, or a selection, that holds no element but frames is `nothingToExport`. The messages list what exists (page names, frame names), so that an agent can correct itself.
4. Check the output (exit 3, `unwritableOutput`): its parent folder exists; for a presentation in PNG or SVG, `--out` is a folder or does not exist yet.
5. Find the app (D3, exit 4 `appNotFound`).
6. Start it with one argument `--render=<request>` (D2), wait, map its status (D7).
7. Report: each file written (absolute path; the slide files named by the rule of D8 from the slide count), with `width` and `height` read from the header of a PNG by `ttufx` itself; the page count of a PDF is the slide count or 1. Text: one line per file; JSON: `{"ok":true,"format":…,"files":[{"path":…,"width"?:…,"height"?:…}],"pages"?:n}`.

Alternative: let the app resolve everything. Rejected: the brief wants clear errors and non-zero exits for a missing file and an unknown frame, and the core already knows pages, frames and ids; checking in Rust is fast, testable without Electron (`cargo test`) and starts no process for a mistake. The app still checks the ids it receives (status 66) because a file could change between the two reads.

The frame, page and element ids are those of the document (`describe --json`), so an agent can pass what `describe` printed.

### D2. The request: one base64 argument, resolved ids, absolute paths

`ttufx` passes `--render=<base64 of a JSON object>` (standard alphabet, `board_io::encode_base64`): `{"version":1,"file":<absolute path>,"out":<absolute path>,"target":{"page":<id>}|{"frame":<id>}|{"selection":[<id>…]}|{"presentation":true},"format":"png"|"svg"|"pdf","scale"?:1|2|3|4,"background"?:false}`. One token with `=` survives Chromium's switch parsing and every shell quoting (spawned with an argument vector, no shell); base64 keeps paths with spaces, quotes and non-ASCII letters intact; `fileFromArgs` already skips arguments that start with `-`, so the request can never be taken for a document. `scale` and `background` are absent when the run does not set them, so the page applies the dialog's starting values (D6). The shell parses the request with a pure function (`electron/render.ts`, `parseRenderRequest`): base64, JSON, version 1, absolute paths, known format, scale 1 to 4, exactly one target kind, ids as non-empty strings (at most 10 000 ids); anything else is status 64 before any window.

Alternative: write the request to a temporary file. Rejected: a file outside `--out`, and one more thing to clean.

### D3. Finding the app

A pure Rust function `app_command(flag, env, exe, exists) -> Option<AppCommand>` (`crates/board-cli/src/app.rs`, unit tests inline):

1. `--app <path>`, else `TTUFX_APP` (non-empty), else the app beside the binary: from the folder of `std::env::current_exe()` (`…/bin`), up two levels to `R`; when `R` ends with `Contents/Resources`, the app is `R/../MacOS/TimeToUnfix`; otherwise `R/../TimeToUnfix.exe` on Windows and `R/../TimeToUnfix` elsewhere. Concretely: `TimeToUnfix.app/Contents/Resources/bin/ttufx` → `TimeToUnfix.app/Contents/MacOS/TimeToUnfix`; `…\TimeToUnfix\resources\bin\ttufx.exe` → `…\TimeToUnfix\TimeToUnfix.exe`; `/opt/TimeToUnfix/resources/bin/ttufx` → `/opt/TimeToUnfix/TimeToUnfix` (and the same inside a mounted or extracted AppImage).
2. A value that is a folder holding `electron/dist/main.js` (a checkout, the development launch) starts the Electron of that checkout: `node_modules/electron/dist/` joined with the content of `node_modules/electron/path.txt` (what `require('electron')` answers), with `electron/dist/main.js` as its first argument. A value that is a file is started as it is. A `.app` folder is accepted and means its `Contents/MacOS/TimeToUnfix`.
3. A named value (`--app`, `TTUFX_APP`) that does not exist is `appNotFound` (it does not fall through to the next source: a typo must not silently render with another build). The message says: `pass --app <path to the TimeToUnfix executable or to a checkout>, or set TTUFX_APP`.

In development: `npm run build && npm run build:electron`, then `TTUFX_APP=<repository root> ttufx render …` (the README says so).

### D4. The render mode of the shell: its own short-lived instance

`electron/main.ts` reads `process.argv` first; when an argument starts with `--render=`, it runs `runRender(request)` (`electron/render-main.ts`) and none of the normal start: no `requestSingleInstanceLock`, no `open-file`/`second-instance` listeners, no menu (`Menu.setApplicationMenu(null)`), no recent files, no `fileFromArgs`. Before anything reads a path it calls `app.setName(APP_TITLE)` and `app.setPath('userData', <mkdtemp(os.tmpdir()/ttufx-render-)>)` (and `sessionData` to the same folder), so the running app's profile, its lock and its recent files are never touched; on macOS `app.setActivationPolicy('prohibited')` before ready (no Dock icon, no menu bar). It registers the `app://` scheme and the same handler and CSP as the normal start (the page is the same page), denies permissions, locks navigation as `lockDown` does, and adds `session.webRequest.onBeforeRequest` that cancels every address that is not `app://ttufx/…`, `blob:` or `data:` (pure `renderAllows(url)`, unit-tested).

The window (pure `renderWindowOptions()`, unit-tested): `show: false`, `skipTaskbar: true`, `focusable: false`, `paintWhenInitiallyHidden: true`, `webPreferences.backgroundThrottling: false`, the same preload, `contextIsolation`, `sandbox`, no `nodeIntegration`, 1280 by 800 (the camera does not change an export). It is never shown. The shell reads the document (size limit `MAX_FILE_BYTES`; status 65 when it cannot be read), prepares it for the window with `windows.prepare(contents, {name, bytes})` **without a path** (the window holds no file, so nothing of the at-most-one-window rule or the recent files is involved), keeps the job for that `WebContents`, and loads `startUrl(false)`: the test hook is never on in a render.

A time limit of 120 seconds from ready ends the run with status 70. At the end (success or failure) the shell destroys the window, removes the temporary profile (`rm -r`, best effort: on Windows Chromium may still hold a file, which then stays in the system temporary folder) and calls `app.exit(status)`.

Why its own instance rather than being served by the running app (the brief lets the design choose): Electron offers no reply channel from the running instance to the second launch (`second-instance` carries data one way), so serving it would need a named pipe or socket of our own, a protocol, and a running app that may hold a modal dialog or be quitting. Its own instance costs a Chromium start (about one second) but is isolated by construction: it cannot focus, change or slow a window the user works in, and it works the same whether the app is open or not. The cost is a second Chromium profile for the life of the run, in the system temporary folder, removed at exit.

### D5. Two functions of the host adapter, the shell writes

`HostAdapter` gains (`src/host/index.ts`, the shell repeats the types in `electron/ipc.ts`, as for `HostCommand`):

- `renderJob(): Promise<RenderJob | null>`: the job of a render window, `null` elsewhere (the web host answers `null` without a call). `RenderJob = { target: {type:'page', pageId} | {type:'frame', frameId} | {type:'selection', ids} | {type:'presentation'}; format: 'png'|'svg'|'pdf'; scale?: 1|2|3|4; background?: boolean }`. No path, no file name: the page builds no name (D8).
- `finishRender(result: RenderResult): Promise<void>`: `{ ok: true, files: {bytes}[] }` for PNG and SVG (one file, or one per slide in order), `{ ok: true, pdf: PdfPage[] }`, or `{ ok: false, code: 'invalidFile' | 'unknownTarget' | 'tooLarge' | 'nothingToExport' | 'failed' }`. The web host does nothing.

The handler of `finishRender` refuses a sender that is not its own page or not a render window (the job registry knows the render `WebContents`), and a result that breaks the limits of the export functions (at most 1 000 files or pages, 512 MiB in all, PDF sizes as `parsePdfExport` checks them). It then writes: one file at `out` with `writeAtomic` (exact path, no extension added: the agent named it); slides into the folder `out` (created with `mkdir`, recursive only below an existing parent) as `slide-NN.<ext>`, NN zero-padded to two digits or to the width of the count (pure `slideNames(count, ext)`); or the PDF printed by the existing `printPdf` and written at `out`. A write that fails is status 69; then the shell exits.

These are the only shell-dependent parts and they go through the HostAdapter and the preload (rule of the project config). The preload's list of functions grows by two, and its test changes with the same intention (it still checks exactly the functions of the adapter, frozen).

Alternative: run the existing `saveExport` / `saveExports` / `exportPdf` handlers and answer their dialogs with `out` in a render window. Rejected: three handlers with a mode branch, the presentation in PNG has no export function, and the page would still need a job and a way to report a refusal. Alternative: a second preload for render windows. Rejected: two preloads to keep isolated, and the spec says the preload exposes the adapter.

### D6. The page: a runner and one builder shared with the dialog

`src/app/BoardPage.tsx`, after the document of `initialFile` is loaded, asks `host.renderJob()`; with a job it calls `runRender(gateway, job, host)` (`src/app/render/run.ts`, types only from `core-pkg`, layering unchanged) and shows nothing else. The runner:

1. Waits until the drawing is settled: `document.fonts.ready`, then two animation frames (the hidden window paints, D4), so the texts that no page measured are laid out (`agent-commands`, "A text that no page measured is laid out by the page") and the pictures are decoded. The identity tests of `export` (byte-identical SVG) are the check that the wait is enough; if they show a difference, the wait is tied to the gateway's own report that no text is pending, not to a longer delay.
2. Computes the choices: `initialChoices(recorded, grid)` exactly as `exportInfo` does, then the job's `scale` and `background` over them, and the job's format (a PDF is built from SVG choices, as `exportPdf` does).
3. Calls `gateway.buildRender(job, choices)` and hands the result to `host.finishRender`.

`buildRender` is the export builder factored out of `exportFile` and `exportPdf`, so the dialog and the render share it: `buildScope(scope, choices) → bytes[] | PdfPage[]`. A page target enters that page with the normal `switchPage` (as `readPages` does) and uses the Whole drawing scope; a frame target enters the frame's page and uses the Frame scope; a selection target enters the page of the ids and uses the Selection scope given explicit ids (`scopedSource` gains `{type:'selection', ids?}`: with ids it does not read the live selection, so the render selects nothing); the presentation uses `snapshotSlides`, generalized from `'svg'` to the format (for PNG files) — the dialog keeps calling it with `'svg'`. A PNG over the limits gives `tooLarge` (the `TooLargeError` of `buildFromSnapshot`), an empty scope `nothingToExport`, an id that is not there `unknownTarget`, a document refused by the open `invalidFile`. Nothing is recorded (`exportWritten` is not called) and nothing is saved.

Refactoring `exportFile` to call `buildScope` is its own Refactor task, behind the existing export e2e tests and the desktop PDF tests, before the render uses it.

### D7. Exit statuses of the render mode and their mapping

Statuses (pure `renderStatus(cause)` in `electron/render.ts`, and `map_status(code)` in `crates/board-cli/src/render.rs`, both tested):

| Cause | App status | `ttufx` exit | `ttufx` code |
|---|---|---|---|
| written | 0 | 0 | — |
| malformed request | 64 | 4 | `appFailed` |
| document unreadable or refused | 65 | 3 | `invalidFile` |
| target not in the document | 66 | 1 | `unknownTarget` |
| PNG too large | 67 | 1 | `tooLarge` |
| nothing to export | 68 | 1 | `nothingToExport` |
| output not writable | 69 | 3 | `unwritableOutput` |
| failed, time limit | 70 | 4 | `appFailed` |
| any other status, a signal, no start | — | 4 | `appFailed` |

The numbers are above the usual 0 to 2 of an Electron crash and below 128 (signals). Communicating by status alone avoids reading the standard output of a GUI process on Windows. `ttufx` discards the app's output streams, except that, with `appFailed`, the last lines of the app's standard error go into the message (Chromium's warnings otherwise flood the terminal of an agent). `ttufx` waits at most 180 seconds for the app, then kills the process it started and reports `appFailed`.

### D8. Output names and overwrite

The single output is written at `--out` exactly (no extension added): the agent chose the path, and adding `.png` would write somewhere it did not name. An existing file is replaced (an agent renders, looks, changes, renders again); this differs from `ttufx new`, which never overwrites, because a render output is derived data and the document is never written by `render`. The slides are `slide-01.<ext>` … in the order of the sequence; a file of another name in the folder is left as it is. The names of the Export dialog (title, frame name) are not used: they depend on the title of the document, which an agent should not have to predict.

### D9. Defaults and the brief's "--scale 1|2|3"

The brief writes `--scale 1|2|3` and also "same choices as the Export dialog: scale", whose values are x1, x2 and x4. Reading chosen: accept 1, 2, 3 and 4, so that the brief's command works as written and the dialog's x4 is reachable. A scale of 3 is a PNG of three times the box, through the same rasterizer (`pixelSize` and `rasterize` take any scale). Recorded as a doubt for the owner. The format defaults to PNG (the brief: "produces a PNG (or SVG, PDF)"), not to the format the document records: an agent that omits `--format` gets a picture it can look at. `--scale` has no effect for SVG and PDF, as the dialog hides it there, and is not an error. The Grid follows the dialog's starting value (the recorded choice, else the grid setting); no option changes it (none in the brief).

### D10. Linux displays, and what was tested

The render window is a normal hidden Chromium window: on Linux it needs a display, so CI runs the desktop suite and the packaged smoke under `xvfb-run -a` as today. During apply, the render is also tried with no `DISPLAY` and with `--ozone-platform=headless` (Electron's Chromium carries the headless Ozone platform); the decision record writes what was tested and what happened. If it works, `ttufx` adds that switch on Linux when `DISPLAY` and `WAYLAND_DISPLAY` are both unset; if not, `appFailed` on Linux with no display says to run under `xvfb-run -a`. Neither outcome changes a spec scenario. Offscreen rendering (`webPreferences.offscreen`) is not used: it changes how the page paints and would make the render differ from the dialog it must equal.

### D11. Tests

- `crates/board-cli/tests/render.rs`: usage, target resolution, missing file, output checks, `appNotFound` (all with `--app nowhere` or no app, so they run everywhere). With a stand-in app on Unix (`#[cfg(unix)]`, a shell script written by the test that records its arguments into a file and exits with a status the test chooses, and writes a PNG at the `out` of the request when asked): `--app` over `TTUFX_APP`, the request's content (resolved ids, absolute paths, absent scale and background), the status mapping. The request is decoded in the test with `board_io::decode_base64`.
- Inline Rust unit tests: `app_command` (the three package layouts, the checkout, precedence), `map_status` and `slide_names` (the report of `ttufx` lists the slide files by the same rule as the shell's `slideNames`, from the slide count it resolved; the e2e scenario of the PNG slides checks that both agree on real files).
- Vitest `electron/render.test.ts`: `parseRenderRequest`, `renderWindowOptions`, `renderActivation`, `renderAllows`, `renderStatus`, `slideNames`; `electron/ipc.test.ts`: `parseRenderResult`; `src/host/web.test.ts`: `renderJob` is `null`; `electron/preload.test.ts`: the list of functions.
- `e2e-desktop/render.spec.ts` (Playwright `_electron` for the dialog side, and `execFile` of `target/debug/ttufx` with `--app <repository root>` for the render side; a helper `e2e-desktop/helpers/cli.ts` builds the binary with `bash scripts/cargo.sh build -p board-cli` once, and writes fixture files with `ttufx new` and `ttufx apply`, so no binary fixture is committed): the identity scenarios of `export`, the outputs of `agent-cli`, the running-app scenario, the temporary profile, the PNG too large. Run in CI by the desktop job (Linux, `xvfb-run -a`, Rust set up).
- `e2e-packaged/cli.spec.ts`: the packaged render, with `TTUFX_APP` removed from the environment of `ttufx` (the smoke uses it to find the package).
- The config rule "verifiable end to end through the UI with real user gestures": the interface of `render` is the terminal; its scenarios run the real binary and the real app. The scenarios on window options, the request filter and the statuses are checked on the pure functions the shell runs, as the existing shell scenarios on the CSP and the menu template are.

### D12. Shell and HostAdapter (project rule)

Through the HostAdapter and the preload: `renderJob` and `finishRender` (D5). In the shell only, never seen by the page: the request, the paths of the document and of the output, the temporary profile, the window, the request filter, the writes, the print of the PDF and the exit status. `ttufx` reaches the file system itself, as a shell (change `agent-cli`, D13).

## Risks / Trade-offs

- [A hidden window may not run animation frames on some systems, and the runner would wait forever] → `paintWhenInitiallyHidden: true` and `backgroundThrottling: false`; the 120 s limit turns a hang into status 70; the desktop tests on Linux (xvfb) and the local macOS run catch it.
- [macOS may flash a Dock icon before `setActivationPolicy` takes effect] → it is called before ready, the first thing after the request is read; the packaged app is started by path, not by LaunchServices, so no activation is requested. A visible flash, if seen during apply, goes to the decision record.
- [A second Chromium beside a running app costs memory and about a second] → accepted for isolation (D4).
- [The SVG of the dialog and of the render differ because the open window was visible and the render window is hidden (layout timing)] → the byte-identical scenarios detect it; D6 ties the wait to the gateway if needed.
- [The temporary profile is left on Windows when a file is still locked at exit] → best effort; it is in the system temporary folder, prefixed `ttufx-render-`; the scenario that checks its removal runs on Linux and macOS.
- [Gatekeeper or SmartScreen quarantine on an unsigned app started by `ttufx`] → the same as starting the app by hand; the README's install notes apply.
- [A file changes between the check of `ttufx` and the read of the app] → the app re-checks the ids (status 66, `unknownTarget`).

## Migration Plan

Additive: a new subcommand, a new launch switch, two new adapter functions. A build without the change ignores `--render=` (it is a switch) and opens a normal window; `ttufx render` with such an app would then wait for the time limit and report `appFailed` — `ttufx` and the app ship together in a package, so this happens only with a mismatched `--app`. Rollback: revert the change.

## Choices made during apply

- The temporary profile: Chromium writes into its profile while it shuts down, after the last code of the shell, so the profile the shell removes before `app.exit` came back. `ttufx` starts the app with a temporary folder of its own (`TMPDIR`, `TEMP`, `TMP`), in which the shell makes its profile, and removes that folder after the app ended (decision 0096, point 5).
- The identity fixture of the Post-it in Lora is written with the `.ttufx` helpers of the tests, because the command language sets no font; the other fixtures use `ttufx new` and `ttufx apply`.
- The scale of the job came with the presentation in PNG (its scenario renders at `--scale 1`), the Background with group 8.8.
- The scenarios "The recorded choices are the defaults", "A render replaces its output and touches nothing else", "Desktop: a PNG too large is reported", "A render beside an open window" and "Desktop: a render does not reach the running instance" held as soon as their groups' earlier implementation existed; they were committed as guards, named so on their `Red:` lines.

## Open Questions

- Whether the owner wants the scale 3 kept (D9) or the dialog's set (1, 2, 4) only. Answering changes one list.
- Whether rendering with no display works on Linux with the headless Ozone platform (D10): answered during apply: it does (decision 0096), and `ttufx` adds the switch.
