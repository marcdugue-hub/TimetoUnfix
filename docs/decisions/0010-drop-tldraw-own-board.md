# 0010 - Drop tldraw, build our own board

**Status**: Accepted (2026-10-19); see the note on the shell in [0017](0017-electron-shell-findings.md) (2026-10-21); the direction (own board) was decided by the owner, and the architecture (section "Architecture direction") was validated by the second spike: verdict **go** in [0011](0011-core-spike-findings.md), accepted by the owner on 2026-10-19. Supersedes [0002](0002-canvas-engine-tldraw.md).

## Context

Decision 0002 adopted tldraw as the canvas engine and accepted its "hobby" license key and watermark (0004). The spike (0008) validated the technical risks, but it ran on `localhost`, where the license check is relaxed. Reading the installed engine (tldraw 5.5.2, `@tldraw/editor/src/lib/license/`) shows what a production build requires:

- The license key is a signed token that carries a list of `hosts`. The engine compares it with the `hostname` of the page (`isDomainValid`).
- Without a key valid for that host in a production build, the state is `unlicensed-production`: the editor is shown for 5 seconds (`LICENSE_TIMEOUT`), then replaced by a blank screen (`LicenseProvider`).
- Development is detected from the URL (`http:`, loopback hosts, `*.localhost` when `NODE_ENV` is not `production`). A packaged desktop app is a production build.
- A "native" license flag exists (the hosts become a regular expression tested on `window.location.href`), but such keys are issued by tldraw; the code says nothing about the terms for a free, non-commercial project.
- For licenses shown with a watermark, the engine sends a request to tldraw's CDN with `window.location.href` (`maybeTrack`). That conflicts with a local-first application without network calls.

The owner does not want to tie the project to a domain for now. A desktop application has no domain of its own, so tldraw cannot be used directly without a license arrangement the project does not have. This was not visible in the spike; only the mechanism is verified here, not tldraw's commercial terms.

The owner still finds tldraw's ergonomics excellent and wants to keep that feel.

## Decision

- **tldraw is dropped.** The project builds its own board (canvas, shapes, interaction, history, export), inspired by tldraw's ergonomics but with its own code and its own license situation (MIT or Apache-2.0, see 0004).
- **Clean-room rule.** The source of tldraw is source-available, not open source. We document **observable behaviors and constants** (thresholds, gestures, states, shortcuts) in `docs/research/tldraw-ergonomics.md`, and turn them into OpenSpec scenarios. No tldraw code and no tldraw internal structure is copied. Libraries under permissive licenses (for example TipTap/ProseMirror for rich text, rbush for spatial indexing) can be used on their own terms. This is a working rule, not legal advice.
- **Rust returns as a possibility** (amends 0001, where it was "a means, not an objective"): the owner wants a core that is testable without a browser, good performance, and the pleasure of building it in Rust.

## Architecture direction (to validate by a second spike)

Option **B**, chosen by the owner for exploration:

```
 +--------------------------- web UI (TypeScript) ---------------------------+
 |  toolbar, menus, i18n    SVG/DOM rendering    rich text (TipTap)           |
 |        |                       ^                     ^                     |
 |        | input events          | scene + overlays    | text measure (host) |
 +--------+-----------------------+---------------------+---------------------+
          v                       |                     |
 +------------------------ core (Rust -> WASM) ----------------------------+
 |  document model, history (marks, diffs), geometry, hit-test,            |
 |  gesture state machines, snapping, Base non-overlap, file format        |
 +--------------------------------------------------------------------------+
          also used natively by the shell (Tauri): headless export, file I/O
```

Why this shape: the core is headless, so gestures can be replayed in `cargo test` in milliseconds; the same core serves a headless export and the later norm-conformance agent (PRD, out of v1); text editing and measurement stay in the browser, where mature tools exist. The alternatives were A (everything in TypeScript, with a DOM-free core designed to be ported later) and C (fully native Rust, no webview; rich text would have to be built). C is rejected for v1 because there is no mature rich-text editing in Rust and the Playwright harness would no longer apply.

**Validation (done, 2026-10-19).** The second spike (`core-spike`) built the slice and measured it: boundary cost about 0.2 ms per event, p95 per move 0.5 ms free and 6.3 ms with the clamp engaged against the 8 ms limit, bit-identical results across native Rust and WASM in Chromium and WebKit, 57 of 57 scenarios without workaround. Option A (core in TypeScript) was not needed as a fallback. Details, frictions and carried risks (rich text first) are in 0011.

## Consequences

- 0002 becomes *Superseded by 0010*. 0001 is amended: Rust is back in play for the core. In 0004, the sentence accepting the tldraw hobby key and watermark no longer applies. In 0003, level 1 (logic) becomes complete because the model is ours.
- The three workarounds of 0008 disappear if we own the interaction loop: wrapped `undo`/`redo`/`bail`, skipping of selection-only steps, Ctrl+Y binding. The Base non-overlap rule becomes part of the gesture instead of an operation-level interpolation.
- Reusable from the spike (our own code, commit `f4af3ae`): the pure footprint, overlap and contact clamp (`geometry.ts`, `world.ts`), and the numbers of 0008 (auto-fit bounds, contact behavior) as requirements.
- To rebuild that tldraw gave for free: connectors bound to shapes, image import and assets, SVG/PNG export, clipboard, snapping, trackpad and pinch input, IME and keyboard text input, accessibility. Order of magnitude (estimate, not a measure): tldraw is about 134 000 lines without tests; our v1 needs a small subset, in the range of 10 000 to 20 000 lines.
- The e2e harness is coupled to `window.__e2e.editor` (`pageToScreen`, `createShapes`, `run`). `seed`, `readShapes` and `toScreen` in `e2e/helpers` must move to a small contract of our own. `gestures.ts` is pure Playwright and stays.
- To update later, in their own changes: PRD §6 and §9, `AGENTS.md`, `openspec/config.yaml` (context mentions tldraw), `package.json`, `src/app/`.
- Sequencing: spike 2 (above) replaces the scaffold step until it gives a verdict.

## Open questions

- Core/UI boundary: which data crosses WASM per frame (scene diff, overlays), how types are shared (generated from Rust), and how text measurement is called back for the post-it auto-fit.
- Rendering: SVG/DOM per shape (like tldraw, crisp text, free export) versus Canvas2D, for the expected diagram size.
- Which parts of the interaction ergonomics to keep as is and which to change for unFIX (see the catalog, section "Decide").

## Note: the shell does not use the core natively (2026-10-21)

The diagram of "Architecture direction" says the core is also "used natively by the shell". With Electron ([0017](0017-electron-shell-findings.md)) that is superseded: the shell loads the same WASM package as the page, in the renderer, and does not link the Rust crates. A headless export (a later change) would load the WASM in Node, in the main process or in a script, not a native binary of the core. The native `cargo test` replay of recorded sessions is unchanged.
