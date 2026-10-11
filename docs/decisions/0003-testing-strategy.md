# 0003 - Testing strategy

**Status**: Accepted (2026-10-11)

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
