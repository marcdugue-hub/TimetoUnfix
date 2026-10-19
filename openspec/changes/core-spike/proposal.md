# Proposal

## Why

Decision 0010 drops tldraw and proposes architecture B: a headless core in Rust compiled to WASM, with the web UI in TypeScript rendering SVG. The product bets on it (a core testable without a browser, performance, and a base for headless export), but it is unproven. The risks that decide it are the cost of the WASM boundary on every pointer event, determinism of a replayed gesture, the friction of two languages and generated types, and whether the gesture and undo behavior we want falls naturally out of a core we own. A failure found after the unFIX shapes exist costs the engine; found now it costs a few days. The spike answers with working code and measures before anything else is built.

## What Changes

- Add a Rust workspace with a pure core crate (no web dependency, tested with `cargo test`) and a thin WASM binding crate.
- Add a minimal web page that forwards raw pointer, wheel and keyboard input to the core and renders the scene it returns as SVG, with a camera (pan, zoom).
- Implement one vertical slice, through real gestures and with the test first:
  - **Interaction**: selection, the pointing-then-dragging rule, moving a Base with its members, Escape to cancel, camera.
  - **Base non-overlap**: stop at contact, footprint with overhanging members, rigid selection, and the per-document switch.
  - **Undo/redo**: one gesture is one step, selection and settings are not steps, cancel leaves nothing, Ctrl+Y.
  - **Core and boundary**: a recorded gesture replays identically in `cargo test` and in the browser, and interaction stays fluid at the baseline size of the first spike.
- Replace the tldraw-coupled test hook with a contract of our own (`window.__e2e`: seed, read, screen coordinates, event log) and adapt `e2e/helpers` to it. The Playwright gesture helpers are kept. tldraw leaves the page and the dependency list.
- Measure and record: boundary round trip, a synchronous host callback from WASM to JavaScript (the shape of text measurement), WASM size, edit-to-browser loop time, and the same baseline as 0008 for comparison.
- Produce a findings record, `docs/decisions/0011`, with a go, go-with-workaround or no-go verdict per risk. A failed risk stops the work for a joint discussion, with fallback to option A (core in TypeScript) as the candidate, not an automatic one. The spike code is discarded by default; the harness is kept (see design).

Not in this change: the final unFIX shapes, resize and rotate gestures, creation tools, paste and duplicate, rich text and post-it auto-fit (only a callback micro-benchmark), connectors, images, file open/save, export, internationalization, the desktop shell, edge scrolling, snapping, and touch.

## Capabilities

### New Capabilities

- `board-core`: the headless core and its boundary with the UI: deterministic replay of a recorded gesture, a UI limited to forwarding input and drawing the scene, and fluidity at the baseline size.
- `board-interaction`: selection, pointing before dragging, moving a Base with its members, canceling a gesture, camera pan and zoom.
- `base-non-overlap`: the default rule that two Bases never overlap (footprint, stop at contact, rigid selection) and its per-document switch.
- `undo-redo`: one gesture is one undoable step, with the exceptions and shortcuts our editor defines.

### Modified Capabilities

None: the project has no main spec yet (the first spike was archived without syncing its specs).

## Impact

- **New code and tooling**: a Rust workspace (`crates/`), a WASM build step, `cargo` commands in `AGENTS.md`, a Rust job in CI (decision 0009), and a replacement of `src/app/` and of the tldraw-based parts of `e2e/helpers`.
- **Toolchain**: Rust is installed through Homebrew without `rustup`; the WASM target and the binding generator are not yet present. Installing them is a step the owner must approve (first task).
- **Dependencies**: Rust crates (serde and a WASM binding with type generation, versions pinned at the start of the spike); `tldraw` is removed from `package.json`.
- **Docs**: new `docs/decisions/0011`; update of `docs/decisions/README.md`; updates of `docs/open-questions.md` and of decision 0010 (status, validation result).
- **Inputs**: `docs/decisions/0010-drop-tldraw-own-board.md`, `docs/research/tldraw-ergonomics.md`, `docs/decisions/0008-tldraw-spike-findings.md` (baseline numbers and the reusable pure geometry at commit `f4af3ae`), `unfix/17-regles-implicites.md` (B1 to B3), `unfix/02-lire-le-schema.md` (L3).
- **Follow-ups**: a `scaffold` change on the validated architecture, then foundations and the unFIX shapes.
