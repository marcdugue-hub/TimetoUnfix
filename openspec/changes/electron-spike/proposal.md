# Proposal

## Why

The owner chose Electron as the desktop shell and abandoned WebKit (one Chromium engine on the three systems). Change 3 (`electron-shell`) builds the shell for real, but a few risks decide its design and are cheap to measure now and costly to discover halfway: on macOS a custom application menu consumes Cmd+key accelerators before the page, and undo/redo is a first-class requirement; the board relies on the DOM events `copy`, `cut` and `paste` on `document` (decision 0016, D4); `file://` very probably cannot load the `.wasm`; the Playwright `_electron` driver sends keys through the debugger, which skips the native menu; and Linux CI needs a display and a working Chromium sandbox. Like `core-spike`, this change answers each risk with a measure on this Mac and a go, go-with-workaround or no-go verdict, before the shell is built on top.

## What Changes

- Add a minimal Electron skeleton under `electron/` (main process, preload, application menu) that opens the Vite build in one window through a privileged `app://` protocol, with a strict CSP, `contextIsolation`, `sandbox`, no `nodeIntegration` and a narrow preload API. Kept as the seed of change 3 if the verdicts are go.
- Add a Playwright `_electron` smoke project in its own folder (`e2e-desktop/`), run on the unpackaged app, with native dialogs stubbed through `electronApp.evaluate`. The main suite (`e2e/`, Chromium on the web build) is untouched and never picks it up.
- Measure, on this Mac, risks (a) to (f) of the brief and record them in the findings; risk (g), Linux CI with xvfb and the Chromium sandbox, is settled by the CI run of the pull request (a Linux job `desktop` is added to the e2e workflow).
- Write **decision 0017** (Electron shell; the web build is a test and dev bench, not a deliverable; Safari unsupported; findings per risk, with the go/no-go table), and amend 0001 (shell decided), 0003 (level 3 is the Playwright `_electron` smoke), 0009 (no WebKit, desktop job), 0010 (the shell does not use the Rust core natively; a headless export would load the WASM in Node), the decisions index, `AGENTS.md`, `openspec/config.yaml` and `docs/open-questions.md`.

No product behavior ships beyond the seed: no native Open and Save, no `src/host/electron.ts`, no packaging, no auto-update (changes 3 and 4).

## Capabilities

### New Capabilities

- `desktop-shell`: what the desktop window must keep true so that the editor behaves as it does in the browser: the built editor starts with its core, the Edit commands and the keyboard shortcuts (undo, redo, duplicate, save, open, copy, cut, paste) still reach the board through the application menu, the page cannot reach the system, and the test hook never exists in a release.

### Modified Capabilities

None. The existing specs already say "the desktop shell gives a real window" (`document-file`) and stay as they are; change 3 modifies them when it adds native Open and Save.

## Impact

- **New code**: `electron/` (main, preload, menu, own `tsconfig`), `e2e-desktop/` (smoke tests), a `electron` Playwright project, a Linux `desktop` job in `.github/workflows/e2e.yml`, scripts in `package.json`. Throwaway probes (a dialog probe, a `file://` check) are removed before the seed is kept.
- **Dependencies**: `electron` as a dev dependency, pinned exactly like the others. Its install downloads the binary (about 100 MB per OS), so the jobs that do not need it set `ELECTRON_SKIP_BINARY_DOWNLOAD=1`.
- **Docs**: new `docs/decisions/0017`; status notes and amendments in 0001, 0003, 0009, 0010 and the index; `AGENTS.md`, `openspec/config.yaml`, `docs/open-questions.md`.
- **Untouched**: the Rust crates, `src/` (the page is loaded as built; if a measure shows that a page change is needed, that is a finding and a task of change 3), the main Playwright suite, archived changes, decisions 0008 to 0016 (history).
- **Follow-ups**: `electron-shell` (change 3), `desktop-packaging` (change 4).
