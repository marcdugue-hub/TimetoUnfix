# 0003 - Testing strategy

**Status**: Accepted (2026-10-11); amended (2026-10-21), level 3 is decided: see "Amendment: level 3 is the Electron smoke"

## Context

The project follows SDD (OpenSpec) and TDD, with systematic end-to-end tests. Undo/redo must be reliable and is a headline requirement.

## Decision

Three levels:

1. **Logic** (Vitest, no UI): document operations, containment, z-order, undo grouping where the model is ours.
2. **UI** (Playwright on the web build): real keyboard and mouse events, drag, resize, Cmd/Ctrl+Z, visual snapshots.
3. **Packaged app smoke test**: with the chosen shell's tool, to catch host issues such as native menu accelerators.

Rules:

- One spec scenario maps to one e2e test; title is `<Requirement> › <Scenario>`.
- The test is written first and must be seen failing.
- Undo/redo e2e coverage: one gesture is one step; text editing undo versus canvas undo; multi-selection, paste, delete, image import and z-order are single steps; redo with Cmd+Shift+Z and Ctrl+Y; history is kept for the session and is not saved in the file.

## Consequences

- Playwright covers the UI layer and does not dictate the shell (see 0001).
- With tldraw, parts of level 1 are partial because tldraw owns the store and history.

## Amendment: level 3 is the Electron smoke (2026-10-21)

The shell is Electron ([0017](0017-electron-shell-findings.md)), so level 3 uses Playwright's `_electron`, not a second tool: `e2e-desktop/`, run on the unpackaged app by `npm run test:desktop` (and under `xvfb-run` on Linux CI), with native dialogs stubbed through `electronApp.evaluate`. It is a smoke test, not the whole suite: the main suite (levels 1 and 2) stays on the web build in Chromium, which is the same engine as the shell's. Two limits are measured and written down in 0017: Playwright's keyboard goes through the debugging protocol and skips the native menu, and a programmatic click on the Cut, Copy and Paste items does nothing on macOS. Real operating-system keys and menu clicks are therefore checked by an opt-in macOS spec (`TTUFX_OS_KEYS=1`) and by the owner's list in 0017. The packaged-app smoke comes with `desktop-packaging`.
