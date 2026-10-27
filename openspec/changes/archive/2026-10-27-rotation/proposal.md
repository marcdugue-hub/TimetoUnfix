# Proposal

## Why

The board only draws shapes upright. A Post-it pinned at an angle and a free text written along a slant are ordinary annotations of a diagram, and today the user can only move, resize and restyle them. Rotating them freely is what the owner asked for (issue #72), with one boundary that comes from the model itself: orientation carries meaning in unFIX (V6, `unfix/02-lire-le-schema.md`), so a Base, a Turf, a Crew, a Forum or an avatar must never turn. The change gives the two note kinds a rotation handle and an angle in the document, and leaves every unFIX symbol upright.

## What Changes

- **A new shape field, `angle`** (degrees, clockwise, normalized to `[0, 360)`, absent meaning 0, written only when it is not 0). The format version stays 1. Only the Post-it and the free text accept it, and that is a property of the kind in the table of definitions: the core refuses the gesture and ignores the angle of every other kind, which keeps such a value as written without drawing it.
- **A rotation handle**, shown when exactly one Post-it or free text is selected and its text is not open for editing: a light green round handle with a circular arrow inside, 12 screen pixels outside the bottom-left corner of the shape in its own frame, so that it follows the corner; drawn in screen pixels, its size does not follow the zoom.
- **The gesture**: the handle is captive on a circle centred on the centre of the shape, and dragging it turns the shape about that centre by the angle the pointer travels around it. The angle is free; Shift held at the press snaps it to steps of 15 degrees; a double click on the handle resets it to 0; Escape gives back the angle and the position from the press; one gesture is one undo step. The centre never moves, the size never changes, the paint order and the parent are untouched.
- **The consequences on everything that already reads a shape's box**, because a rotated shape is no longer its axis-aligned box: the eight resize handles turn with the shape and resize in its own axes with the opposite corner fixed; a click, a rectangle and a lasso take the turned outline; the text of a Post-it and of a free text is drawn turned, and edited in a turned overlay whose caret follows the pointer; the text toolbar and the composition palette are placed above the axis-aligned bounding box of the turned outline; the alignment guides and the magnet read a shape by that bounding box; the duplicate, the copy and the paste, the save and the open keep the angle; the containment of a copy or of a moved shape is unchanged, because a rotation never moves the centre.
- **A shape whose angle is not 0 is not snapped nor guided when it is resized**: its edges are no longer the axes of the board. The minimum size, the limits and the non-overlap clamps still apply, in the shape's own frame.
- **Out of this change:** rotating several shapes at once, a keyboard command or a menu entry for the angle, rotating a Base, a Turf, a Crew, a Forum or an avatar (the norm forbids it, V6), rotating a group as a unit, and any change to the `.ttufx` manifest, to the clipboard version or to the shell.

## Capabilities

### New Capabilities

- `rotation`: which kinds turn and which never do, the rotation handle and its look, the gesture that turns a shape about its centre (free angle, Shift steps of 15 degrees, double click reset, Escape, one undo step), the drawing and the region selection of a turned outline, and the `angle` field of the shape as the core uses it.

### Modified Capabilities

- `post-it`: the text toolbar of a rotated Post-it is placed above the axis-aligned bounding box of its turned outline.
- `free-text`: the text toolbar of a rotated free text is placed the same way.
- `shape-resize`: the eight handles turn with the shape and sit on the corners and edge middles of its own frame; a drag of a handle is read in that frame, keeps the opposite corner fixed and does not snap when the angle is not 0.
- `board-interaction`: a click hits a shape on its turned outline, so a point of its bounding box outside that outline selects nothing.
- `alignment-guides`: a move reads every shape by the axis-aligned bounding box of its turned outline.
- `grid-snap`: the magnet lands the top-left corner of that bounding box on the grid, and does not snap the edges of a rotated shape being resized.
- `document-file`: the `angle` of a shape travels in `.ttufx`, written only when it is not 0, and the `rotation` field that every file written before this change holds is read as upright and never written again.
- `undo-redo`: a rotation is one undo step, Escape adds none and keeps the redo stack, redo restores the exact angle and position.
- `clipboard`: a duplicate, a copy and a paste keep the angle.
- `rich-text`: the text of a rotated shape is edited in a turned overlay and its formatting toolbar follows the turned outline.

## Impact

- `crates/board-model/src/lib.rs`: `Shape.rotation` (radians, always written, never set by any gesture) becomes `Shape.angle` (`Option<f64>`, degrees, written only when not 0); `crates/board-model/src/definitions.rs`: a `rotatable` property on `ShapeDef`, true only for `postIt` and `text`.
- `crates/board-core`: a new `rotation.rs` (the pure arithmetic: radians, the centre kept fixed, the pointer angle, the 15-degree steps, the normalization) with `cargo test`; a `Gesture::Rotating` in `editor.rs` with its press, move, release, double-click reset and Escape; the handle hit test and the `Delta.rotate` view; `editor_resize.rs` reads the drag in the shape's own frame and turns the handle positions; `geometry`/`guides`/`groups` read a shape by the bounding box of its turned outline; `resize.rs` states its rotation-free contract no more.
- `crates/board-wasm/src/lib.rs`, `src/app/board/gateway.ts`: the delta carries the angle in every `Outline` and the rotation handle; the page computes the turned corners, the centre and the bounding box in one pure `src/app/board/rotation.ts` (Vitest), used by `scene.ts` for the handles and by the gateway for every toolbar anchor. Nothing shell-dependent: no `HostAdapter` function, no IPC handler, no menu item, no `app://` change, no packaging change.
- `src/app/text/overlay.ts`: the editor element is turned about the centre of the shape; `src/app/PostItToolbar.tsx` and its siblings keep deciding no rule, their anchor being the turned bounding box.
- `crates/board-file`: no format change (`clipboard.rs` serializes the shape as a whole, so the angle travels; its version stays 1); the tests that name the old field are rewritten.
- Tests: a new `e2e/rotation.spec.ts`; `e2e/post-it.spec.ts`, `e2e/free-text.spec.ts`, `e2e/shape-resize.spec.ts`, `e2e/board-interaction.spec.ts`, `e2e/alignment-guides.spec.ts`, `e2e/grid-snap.spec.ts`, `e2e/document-file.spec.ts`, `e2e/undo-redo.spec.ts`, `e2e/clipboard.spec.ts` and `e2e/rich-text.spec.ts` extended; `cargo test` for the new pure module and the definition table; the two existing tests that name the removed `rotation` field (`e2e/document-file.spec.ts`, `crates/board-file/tests/codec.rs`) rewritten with the same intent. No parity fixture is regenerated: the native replay compares shapes and the Chromium replay normalizes the one key that left the model.
- A decision record in `docs/decisions/` (next free number, 0035) at apply time.
