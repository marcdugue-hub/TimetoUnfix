# 0008 - tldraw spike findings

**Status**: Superseded by [0010](0010-drop-tldraw-own-board.md) (2026-10-19). Kept as a historical record and as the performance baseline that [0011](0011-core-spike-findings.md) and the `board-core` spec compare against. Was: Proposed (2026-10-11), never accepted (change `tldraw-spike`, task 8.5).

## Context

Decision 0002 adopted tldraw without comparison and named four risks to verify before building on it: containment and layers, post-it, undo, rendering on WebKit. The spike (`openspec/changes/tldraw-spike`) answered them with 50 end-to-end scenarios, 4 harness tests and 20 unit tests, run on Playwright `chromium` and `webkit`. The spike shapes are throw-away; the harness stays.

Engine and tools, pinned: tldraw 5.5.2, React 19.3.0, Vite 8.3.4, TypeScript 7.0.2, Vitest 5.0.3, Playwright 1.64.0 (WebKit 27.2), Biome 2.5.15.

## Verdicts

| Risk | Verdict | In one line |
|---|---|---|
| R1 Containment and layers | **Go with workaround** | membership, non-clipping and resize-carrying come from the engine; layering by type and the Base non-overlap rule are custom |
| R2 Post-it | **Go** | the engine's rich text label and editor are enough; only the auto-fit is custom |
| R3 Undo and redo | **Go with workaround** | gestures group natively; two overrides (Ctrl+Y, selection-only steps) |
| R4 WebKit | **Go**, with a limit | no scenario differs on Playwright's WebKit; it is not the shell's webview |

## R1. Containment and layers

19 scenarios, 19 pass on both engines.

- **Membership by drop.** The Base extends `BaseFrameLikeShapeUtil`; the engine re-parents the dragged shapes to the Base under the pointer. 4 of 4 pass without custom code. Nesting a Base in a Base is refused (`canReceiveNewChildrenOfType`): a later shape change.
- **Not clipped.** `getClipPath` returns nothing and `shouldClipChild` is false. An overhanging part is visible and selectable.
- **Members follow Base resize.** `canResizeChildren` is true; a member's `onResize` returns nothing when its parent is in the selection, so the engine repositions it by its scaled center and its size does not change. Alone, a member resizes as a box.
- **Layering by type.** Rank Forum, Turf, Crew, post-it from `unfix/02-lire-le-schema.md` §4.1, applied by store side effects at creation and at re-parenting only (`getIndexBetween`). Arrange commands are never undone because the rank is not re-applied.
- **Non-overlap.** Footprint is the Base outline and its members, as polygons (ellipse in 96 segments, under 0.1 px of error at 300 px). Mechanism, validated by the owner at checkpoint R1: **operation-level interpolation**. An operation-complete store handler collects the before state of every shape changed in an atomic store operation; if the result overlaps, it bisects the interpolation between before and after with one fraction for everything changed, and writes it back inside the same operation. Result: exact contact (0.25 micro-pixel short), rigid selection, no override of the select tool, same undo step. New content that overlaps (paste, duplicate, creation) is moved along the line away from the overlapped Bases.
- **Why not a select tool override.** Translating exposes a protected hook, but Resizing keeps its update, snapshot and change tracker private, and paste and nudge would be left out.

Costs and limits:

- `undo`, `redo`, `bail` and `bailToMark` are wrapped on the instance to keep corrections out of a history replay (the engine does not expose replay state publicly).
- Fixtures and imports must bypass the rule (`withoutNonOverlap`).
- Path dependent: each move is clamped against the previous accepted state, so there is no sliding along an edge (as specified), and the shape follows the pointer again when it retreats.
- A member dragged out of Base A across Base B stays at contact until it is re-parented to B (at drop with instant input, or by the drag timer for a human). Not specified.
- Page bounds of an ellipse come from engine polygon vertices and can be 0.8 px smaller than the true ellipse: derive footprints from position and size.

## R2. Post-it

9 scenarios, 9 pass on both engines, 144 runs without failure.

- Custom `ShapeUtil` (`w`, `h`, `richText`) drawn and edited with the engine's `RichTextLabel`. Bold and italic work with Cmd or Ctrl+B and I, and the contextual toolbar.
- **Auto-fit is derived, not stored**: bisection on whole pixels over `editor.textMeasure.measureHtml` (the engine's hidden measuring element), computed in render, so no second pass and no flicker. Exposed as `data-fontsize`.
- **Tuned constants**: font size 8 to 72 px, padding 12, line height 1.3, minimum box 60 x 60.
- **Cost**: 400 words fit in less than a frame pair on both engines.
- **Below the minimum**: text is clipped (`overflow: hidden`). Open question: clip, scroll or grow the note.

Facts about the engine's editor that cost test time and will matter for real shapes:

- Key events sent back to back are partly applied late or dropped (about 1 run in 4 on the built-in note for 16 `ArrowLeft`); one animation frame between presses removes it.
- Typing within about 100 ms of entering edit mode can be overwritten by the engine's start-up select-all timer (post-it lost the first character in 2 of 16; built-in note 0 of 16).
- A text `<input>` taking focus makes canvas shortcuts ignore the next key press: the settings option is a `button role="switch"`.

## R3. Undo and redo

15 scenarios, 15 pass on both engines, 150 runs without failure.

- Passing without custom code: move, resize, create, delete, multi-selection move, paste, layer command, redo with Cmd or Ctrl+Shift+Z, new gesture clears redo, undo inside text edit, one undo after an edit session.
- **Override 1, Ctrl+Y.** The engine binds redo to `cmd+shift+z,ctrl+shift+z`. `overrides.actions` adds `ctrl+y`.
- **Override 2, selection-only steps.** The engine records a selection change as an undo step. After "move, double-click a post-it, type, leave" undo 2 only restored the old selection and the move needed undo 3. `undo` and `redo` now keep stepping while the replayed entry changed no document record (detected with `store.extractingChanges`). Consequence: selection can no longer be restored by undo, which is the usual behavior of diagram editors.
- Mutation checks: a stopping point on every shape change makes 11 of the 15 fail; without the skipping wrapper exactly one fails.
- The document setting is written with `updateDocumentSettings`, which ignores history: `Undo does not revert the setting` passes, and fails if the write is recorded.

## R4. WebKit

- Whole suite passes on `chromium` and `webkit`; font sizes of the probe texts are identical on this host (27, 14, 34, 64, 72 px).
- Only test-side accommodations (key pacing, editor start-up wait, `Home` and `End` on macOS, a wait between copy and paste).
- Playwright's WebKit is neither WKWebView (macOS shell) nor WebKitGTK (Linux shell): the packaged-app smoke test of decision 0003 remains the real answer for the shell choice.

## Baseline measure (information only)

10 Bases, 200 shapes, dragging one Base with its 19 members.

| Per move operation (store, rendering excluded) | Chromium | WebKit |
|---|---|---|
| Rule off | 0.0 ms | 0.0 ms |
| Rule on, free movement (mean, p95) | 0.5, 0.8 ms | 0.5, 1 ms |
| Rule on, clamp engaged (mean, p95, max) | 7.2, 15, 18 ms | 5.4, 11, 20 ms |

Frame interval stays at the display refresh (16.7 ms) in all three situations. Engaged clamping peaks at about one frame. A swept-box prefilter that skips pairs which cannot meet took the free case from 14 to 21 ms down to 0.5 ms.

## Where the spike code is

The spike shapes, the scenario tests (50 end-to-end, 20 unit) and the baseline measure were removed from the tree once this record was written, as decided by the owner. They are in git history at commit `f4af3ae` (branch `change/tldraw-spike`): `src/spike/` (`geometry.ts` and `world.ts` hold the pure footprint, overlap and contact clamp; `nonOverlap.ts`, `layering.ts`, `replay.ts`, `postit.tsx`, `shapes.tsx`) and `e2e/*.spec.ts`. They are a reference, not code to import.

What stays: `src/app/` (editor page with the `?e2e=1` hook), `e2e/helpers`, `e2e/harness.spec.ts`, `e2e/helpers.spec.ts`, and the Vite, Playwright and Biome configuration.

## Consequences

- The `scaffold` change reuses the harness as is: `e2e/helpers`, the Playwright projects, the Vite and Biome configuration, the e2e hook of `src/app/`.
- Real shapes can adopt the same mechanisms: frame-like Base, rank at creation and re-parenting, operation-level non-overlap with its replay guard, derived auto-fit, the two undo overrides.
- To confirm with the owner: selection-only undo steps skipped; Ctrl+Y bound; clamp mechanism; below-minimum behavior of the post-it; contact tolerance.
- The shell choice (Electron or Tauri) still needs the packaged-app smoke test; R4 only removes the obvious failures.
