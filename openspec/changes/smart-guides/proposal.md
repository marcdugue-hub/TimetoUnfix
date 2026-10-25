# Proposal

## Why

Placing two shapes on the same line is today a matter of the eye: nothing tells the user that a Crew bar is one unit away from the left edge of the Base beside it, and the dot grid only offers multiples of 20. Smart guides give that reference the way PowerPoint does: while a shape is moved or resized it snaps to the alignments of its neighbours, and a magenta line shows the alignment it took. The guides are a document setting that is on by default, so the board is easier to line up without any setup, and one switch turns them off. Issue #50.

## What Changes

- **Alignment guides during a move.** The bounding box of the moved set — the selection with its units, a Base with its members, a group as one box — offers six lines: left, center, right and top, middle, bottom. Every other shape, taken alone, and the parent Base of the moved shapes offer the same six lines over their axis-aligned box. On each axis independently, the smallest distance between a moved line and a reference line of the same orientation, when within 6 screen pixels, moves the whole set so that the lines coincide; then every pair of lines that coincide draws a magenta guide. A move can therefore snap on one axis, on the other, or on both.
- **Alignment guides during a resize.** Only the dragged edge snaps, to the left, center or right lines (a vertical edge) or the top, middle or bottom lines (a horizontal edge) of the other shapes, and the opposite edges stay where they are. In addition a resize snaps the new width, and the new height, to the width or the height of another shape within the same threshold, and draws a small dimension marker on both shapes; when an edge alignment and a size match compete on one axis the smaller distance wins, and a tie goes to the edge. Alt and Shift keep their meaning: only the dragged edge snaps and no size match is attempted.
- **A stateless computation in the core.** The pure geometry lives in a new module of `crates/board-core`, unit-tested with `cargo test`: the core returns the list of guides with every delta of a move or a resize gesture, and the page only draws them. The threshold is 6 screen pixels converted with the camera zoom, so it is 3 document units at 200 %, and it is recomputed from the pointer at every move.
- **Drawing.** A guide is a line of one screen pixel, in magenta `#ff2d95`, spanning the two shapes plus a margin of 8 screen pixels, drawn above the shapes and below the selection outline, never hit by the pointer. A size match is a line with two end ticks along the edge of each of the two shapes, in the same colour. Several guides are drawn together. The guides exist only while the gesture runs: they disappear on release and on Escape.
- **One document setting, `guides`, on by default.** It is written in `document.json` and read back, so a file written before it opens with the guides on and the format version stays 1. Its switch joins the toolbar next to the grid switches, with its own on/off icons, accessible name and tooltip in French and English, `aria-checked`, the test id `guides-toggle`, no undo step and no effect on any shape. No modifier key suspends the guides: Alt already starts a rectangle selection.
- **Priority with the rules that already own a gesture.** A guide wins over the grid magnet on the axis where it applies; on the other axis the magnet still applies. The Base non-overlap clamp and the minimum sizes apply after the snap and win over it, and the guides drawn are those of the final position: a Base stopped at contact draws no guide for the alignment the contact took away.
- **One gesture stays one undo step.** A move or a resize that snapped to a guide records one entry, and undo restores the position or the size from before the gesture. The switch is not an undo step.

## Capabilities

### New Capabilities

- `alignment-guides`: the guides setting and its switch, the alignment of a moved set on the six lines of the other shapes, the edge alignment and the size matching of a resize, the threshold of 6 screen pixels, the priority of the grid and of the Base rules over the guides, and the drawing of the guides and of the size markers.

### Modified Capabilities

- `board-interaction`: a move with the guides on shifts the moved set onto the alignment lines of the other shapes, on each axis independently, and cancels nothing of the existing movement rules.
- `shape-resize`: the dragged edge snaps to the alignment lines of the other shapes and the new width or height snaps to the size of another shape, with the Alt and Shift exceptions, the minimum size winning over both.
- `document-file`: the `guides` setting travels in `document.json`, on by default; a file that does not hold it opens with the guides on.
- `grid-snap`: the magnet of the grid yields to a guide on the axis the guide applies to, and applies on the other axis.
- `base-non-overlap`: the Base clamp wins over a guide for a move and for a resize, and no guide is drawn for an alignment the clamp took away.
- `icon-toolbar`: the guides switch is a seventh switch of the toolbar, after the snap switch, with its own name, icons and tooltip.
- `undo-redo`: a move or a resize that snapped to a guide is one undo step, and undo and redo restore the recorded positions and sizes.

## Impact

- `crates/board-model/src/lib.rs`: `Settings.guides`, a boolean written in `document.json` and defaulting to true.
- `crates/board-core/src/`: a new pure module for the alignment arithmetic and the guides data, unit-tested with `cargo test`; the move gesture in `editor.rs` and the resize gesture in `editor_resize.rs` read the setting and the camera zoom; `Input::SetGuides`; `Delta.guides`.
- `src/app/board/scene.ts`: one guides layer above the shapes and below the selection outline, in screen-pixel strokes, with the size markers.
- `src/app/board/gateway.ts`, `src/app/BoardPage.tsx`, `src/app/Toolbar.tsx`: the session field, the setter and the switch.
- `src/app/icons/`, `assets/pictos/` and its README: the on/off pictograms of the switch, with an open licence.
- `src/i18n/en.ts`, `src/i18n/fr.ts`: the name of the switch.
- Tests: a new `e2e/alignment-guides.spec.ts`, extensions of `e2e/board-interaction.spec.ts`, `e2e/shape-resize.spec.ts`, `e2e/document-file.spec.ts`, `e2e/grid-snap.spec.ts`, `e2e/base-non-overlap.spec.ts`, `e2e/icon-toolbar.spec.ts` and `e2e/undo-redo.spec.ts`, a Rust test of the guides data and of the gestures, and a model and codec test of the setting.
- Existing tests: the guides are on by default, so a test that drags a shape to within 6 screen pixels of an alignment and asserts an exact position may now snap. Those tests keep their intention by seeding the document with `guides: false`; no assertion is loosened. Parity fixtures are regenerated only for the recorded gestures a guide legitimately changes, and the diff is explained in the commit.
- No change to the `HostAdapter`, the Electron shell or the file format version (1). The guides are an editor aid: `unfix/` states no alignment rule (`unfix/02-lire-le-schema.md`, "Not established"), and the guides add none — they only help the user place shapes where the model already allows them.
