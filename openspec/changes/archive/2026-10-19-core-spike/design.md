# Design

## Context

Decision 0010 drops tldraw and proposes architecture B; the motivation is in `proposal.md`, the behaviors in `specs/`. Current state of the repository: a Vite and React page that mounts tldraw (`src/app/`), a Playwright harness with `chromium` and `webkit` projects, Biome, Vitest, and CI (decision 0009). The test helpers `seed`, `readShapes` and `toScreen` read `window.__e2e.editor`, which is a tldraw `Editor`. The Rust toolchain on the owner's machine is Homebrew's `cargo` and `rustc` 1.98 without `rustup`; the `wasm32-unknown-unknown` target and the `wasm-bindgen` CLI are not present.

This is a spike. Its job is a verdict on option B, not a final architecture. What survives is the harness (including the new hook contract, the Rust workspace skeleton and the build pipeline) and the findings record `docs/decisions/0011`.

Shell-dependent parts and the HostAdapter (decision 0001): the spike builds no `HostAdapter`. It has no file access and no native menu. The non-overlap switch is an in-page control. Text measurement is a service of the webview that the core calls back, not a shell service, so it does not go through the `HostAdapter` either.

## Goals / Non-Goals

**Goals:**

- A verdict per risk (C1 to C5, and the informational C6), backed by passing end-to-end tests and measured numbers, not opinion.
- A hook contract and test helpers that no longer depend on any engine, adopted unchanged by the scaffold change.
- A boundary design (events in, scene delta out) measured on real gestures, with the cost of each lever recorded.

**Non-Goals:**

- Final shapes and visuals; resize, rotate, creation, paste, duplicate; rich text and auto-fit (only the callback cost is measured); file format.
- Choosing Electron or Tauri.
- Optimizing beyond the thresholds. If a threshold is met, the simplest code stays.

## Decisions

### D1. Layout and toolchain

A Cargo workspace in `crates/`:

- `board-core`: pure Rust, no web dependency, `serde` for data. Document model, history, geometry, hit tests, the gesture state machine, camera. Tested with `cargo test`.
- `board-wasm`: a `cdylib` that exposes the core through `wasm-bindgen` and nothing else.

On the web side: `src/app/` is rewritten as a thin shell (input forwarding, SVG patcher, recorder, in-page switch, e2e hook). The generated package goes to a git-ignored folder. `tldraw` is removed from `package.json` and from the page.

Toolchain: a stable Rust pinned in `rust-toolchain.toml`, the `wasm32-unknown-unknown` target, and the `wasm-bindgen` CLI at the same version as the crate. `rustup` is the usual way to get the target; installing it, the target and the CLI changes the owner's machine, so the first task asks for the owner's approval and stops if refused. Commands added to `AGENTS.md`: `cargo test`, `cargo fmt --check`, `cargo clippy -- -D warnings`, and a build script for the WASM package.

*Alternatives considered*: a single crate with a `wasm` feature (rejected: native tests would carry the binding dependency); `wasm-pack` or a Vite WASM plugin (rejected for the spike: one more tool between us and the numbers; the `wasm-bindgen` CLI with `--target web` and a plain `init()` is enough).

### D2. Boundary: events in, scene delta out

The page forwards each raw event, unchanged, to the core: kind (pointer down, move, up; wheel; key down, up), screen coordinates, buttons, modifiers, key, wheel deltas, and the event timestamp. The core owns the camera, hit testing, selection, and every decision. Each call returns a **delta**: the shapes whose drawn state changed (id, kind, position, size, order), removed ids, the selection outline, the camera, the cursor kind, and whether undo and redo are available. The page applies the delta to the SVG and does nothing else.

First implementation: structured values through `serde` and `wasm-bindgen`, typed on the TypeScript side by types **generated from the Rust definitions** (candidate `tsify`; fallback `ts-rs`). No type is written twice by hand. Levers held in reserve, applied only if the C1 threshold is missed: typed arrays for events, a flat buffer for shape transforms, batching one call per animation frame. Each lever applied is recorded with the gain it gave.

Every pointer move is forwarded when it happens; the spike does not batch, because the clamp depends on the path and we want the cost per event.

*Alternative considered*: the UI hit-tests and sends semantic events (shape clicked, shape dragged). Rejected: it moves ergonomics (thresholds, hit margins, modifiers) back into TypeScript and breaks headless replay.

### D3. Document model and determinism

Records live in an ordered map keyed by string id (no hash map iteration anywhere): shapes (`Base` ellipse, `CrewBar` rectangle; id, parent, position, size, rotation, order) and one document record holding the non-overlap setting. Selection, camera and the gesture in progress are session state, outside the document: that makes "selection, camera and settings are not undo steps" a consequence of the model instead of a rule to enforce.

Determinism rules, because the same events must give the same document in native Rust, in WASM, and in two browsers:

- Only `f64` and no fused operations; sine, cosine and square root go through the `libm` crate on every target, never the platform's math library (native and WASM libms may differ in the last bit).
- The core never reads a clock or a random source; timestamps are input data.
- Ids come from the seeded document or from a counter in the document.

The parity test (native versus browser) compares bit-for-bit, not within a tolerance. If it cannot, that is a C2 finding.

### D4. Gesture state machine and the constants

A small hierarchical machine in the core: idle; pointing a shape or the canvas (threshold not yet passed); translating; canceled (ignores input until the pointer is released). Constants in one module, each with the spec requirement it implements: drag distance 4 screen px, hit margin 3 screen px, zoom bounds 5 % and 800 %. The values come from the behaviors cataloged in `docs/research/tldraw-ergonomics.md` and are ours to change.

A **hit rule** decision, not a deferrable question: a Base is hit by its outline only, as in the first spike, so its empty interior is a way to reach members and the canvas. If the owner prefers that a press inside a Base drags it, the requirement `Selecting shapes` and one scenario change.

### D5. Non-overlap inside the gesture

The rule belongs to the translating state, not to the store. At each move the target offset is the full displacement from the press point. If the footprints at the target do not overlap, it is accepted. Otherwise the core bisects between the last accepted offset and the target for the largest fraction with no overlap, and accepts that. This gives exact contact, one offset for the whole moving set (the rigid body), and no sliding, because each move is clamped from the previous accepted state. Obstacles are the footprints (outline polygon plus member polygons) of Bases outside the moving set; a pair that already overlaps at the start of the gesture does not constrain that gesture; a swept-bounds prefilter skips pairs that cannot meet. With the setting off, the clamp is skipped.

The pure geometry of the first spike (footprint, convex overlap with penetration depth, bisection clamp; commit `f4af3ae`, `src/spike/geometry.ts` and `world.ts`) is the reference to port. It is our own code, independent of tldraw. Footprints are derived from position and size, not from engine polygons (0008).

Because the rule lives in the gesture, undo and redo apply recorded diffs directly: the three workarounds of 0008 (wrapped `undo`, `redo`, `bail`; skipped selection steps; Ctrl+Y) have nothing to patch.

### D6. History

Each completed gesture produces one entry: for every changed record, the state before and after. Undo applies the "before" states, redo the "after" states, neither runs the rule. Escape restores the snapshot taken at the start of the gesture and records nothing. A new entry clears the redo stack. Seeding a document resets the history.

### D7. Rendering

One `<svg>` with a camera group. A Base is an `<ellipse>` with no fill, a Crew bar a `<rect>`; nothing is clipped. A keyed patcher creates, updates or removes elements from the delta; React draws only the surrounding page. The painting order is the order given by the core. Each element carries `data-shape-id` and a test id. The pointer is captured on press, `touch-action` is disabled, and the wheel listener is not passive so that Ctrl plus wheel does not zoom the browser page. Pinch on Safari (gesture events, not wheel events) is out of the spike and is a known gap.

*Alternative considered*: Canvas2D. Rejected for the spike: SVG keeps text and export for free later, and the first spike's baseline was DOM-based.

### D8. Recorder, replay and the parity fixtures

The page records every forwarded event with its timestamp. `window.__e2e` exposes the log and a `replay(log)` that feeds the same events to a fresh core. A parity fixture is a JSON file with the starting document, the event log and the expected final document and history state. Fixtures are produced by a flagged run of the Playwright test (`UPDATE_FIXTURES=1`), committed, and used twice: the Playwright test replays the log in a fresh page and compares with the expected state; a `cargo test` with the same title does the same natively. Both read the same file, which is what proves parity.

### D9. The e2e hook contract

`window.__e2e` is defined by us and has no engine type: `ready`; `seed(document)` (replaces the document, bypasses the rule, resets history); `readDocument()`; `readHistory()` (undo and redo counts); `toScreen(point)`; `eventLog()`, `clearLog()`, `replay(log)`; `perf` (start, stop, with per-event times). `e2e/helpers` rebuilds `openEditor`, `seed`, `readShapes`, `toScreen` on it. The Playwright gesture helpers (`drag`, undo, redo) stay; the tldraw-specific ones (resize by handle, rich text) are deleted because nothing uses them.

### D10. Measures

- **Fluidity (C1).** The page times each forwarded event from handler entry to the end of the patch; the test takes the 95th percentile over 120 moves, and the frame interval from animation frame timestamps during the drag against an idle page. Document of 10 Bases and 200 shapes, one Base with 19 members, free drag and engaged clamp, on both engines. Thresholds are the ones in `specs/board-core`; they are proposed by this change and the owner confirms them at the checkpoint.
- **Host callback (C6, informational).** A test-only WASM export calls a synchronous JavaScript function N times: empty callback, a callback passing a string and returning two numbers, and a callback that measures a hidden DOM element. The result sizes the cost of a post-it auto-fit (about 7 calls per fit in 0008) and of 400 words.
- **Size and loop (C3).** WASM size with and without `wasm-opt`, cold build time, and the time from a one-line Rust edit to the updated page.

### D11. Fate of the spike code

Default, as in the first spike: the findings are written, then the spike core logic and board code are removed from the tree (they stay in git history), and the harness stays: hook contract, helpers, Playwright, Vite and Biome configuration, the Rust workspace skeleton with its build pipeline and CI job. If the verdict is go and the owner prefers to keep the spike core as the seed of the scaffold change, that is a decision for the checkpoint, not for the code.

**Resolved at the checkpoint (2026-10-19)**: the owner chose to keep the spike code as the seed of the scaffold. See decision 0011.

## Risks / Trade-offs

- **Toolchain mismatch** (Homebrew Rust without `rustup`, no WASM target, CLI version coupled to the crate). → First task checks and asks the owner before installing; pin the toolchain and the CLI; CI installs the same.
- **Native versus WASM float differences** break bit-exact parity. → `libm` for transcendental functions, no hash iteration, no clock; if parity still fails, C2 records where and by how much.
- **Boundary cost dominates** at 200 shapes. → Measure first with the plain design; apply the held levers one at a time and record each gain. Compare with the first spike's TypeScript clamp numbers (free 0.5 ms, engaged 7.2 ms mean, 15 ms p95) rather than assuming Rust is faster.
- **Type generation friction** (two sources of truth in practice). → Count hand-written duplicated types; zero is the target; record the tool's limits.
- **Playwright's WebKit is not the Tauri webview** (0008, R4). → Same as before: a signal, not the answer; the packaged-app smoke test remains for the shell choice. WASM support in WKWebView and WebKitGTK is a separate item to check at shell time.
- **Scope creep toward a real editor.** → The Non-Goals list; the tasks stop at the verdict.
- **Rich text is not tested.** The riskiest part of B on the text side (TipTap in a DOM overlay positioned from core coordinates) is outside this spike. → Recorded in the findings as a risk carried to the scaffold, with the C6 numbers as the only evidence.
- **Safari pinch zoom** uses gesture events, not wheel events. → Known gap, not covered.

## Open Questions

- Contact tolerance: is touching without overlap acceptable, and with what margin? (Already in `docs/open-questions.md`; the spike keeps exact contact.)
- At the verdict: keep the spike core as the seed of the scaffold, or discard it (D11).
- Is a batched call per animation frame acceptable for the real editor, given the path-dependent clamp? Answered by the spike only if the lever is needed.
