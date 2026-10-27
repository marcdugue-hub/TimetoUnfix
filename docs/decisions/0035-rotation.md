# 0035 — A Post-it and a free text turn about their centre, and no unFIX symbol ever does

- **Date**: 2026-10-27
- **Status**: Accepted pending the owner's review of the chosen values (the green of the handle)
- **Change**: `rotation` (issue #72, ninth change of the UI batch 2026-10-26)
- **Builds on** 0011 (the core owns every rule, the page draws the deltas), 0012 (the `.ttufx`
  document and the optional fields that keep the format version 1) and 0013 (the text is edited in a
  DOM overlay, the core has no layout). Supersedes the unused `Shape.rotation` in radians.

## Context

The board drew every shape upright, and the model carried a `rotation: f64` in radians that no
gesture, no file and no clipboard ever set: only the tests seeded it, and the resize refused to
offer handles on a shape whose rotation was not 0. Orientation carries meaning in unFIX (V6,
`unfix/02-lire-le-schema.md`): a Base, a Turf, a Crew, a Forum and an avatar are read from their
shape, their colour and their outline, so they must never turn. The two note kinds of the editor —
the Post-it and the free text — are not unFIX symbols, and the owner asked for a rotation handle on
them (issue #72).

## Decisions

1. **One optional field, `angle`, in degrees, clockwise, in `[0, 360)`.** `Shape.rotation`
   (radians, always written) is gone; `Shape.angle: Option<f64>` is written only when it is not 0,
   and the format version stays 1, as for `fill`, `textFit`, `group`, `iconFill`, `font`,
   `textColor` and `textBox`. The core normalizes the value at every write and once at the read of a
   file or of a clipboard; a value of another kind is kept as written and never drawn, used by the
   hit test, by a resize or by a guided move.
2. **Which kinds turn is a property of the definition.** `ShapeDef.rotatable` is true on the
   `postIt` and `text` rows and false everywhere else. The core reads the property, never the key,
   so a new rotating kind would be a new row; a hand-written angle on a Crew is kept in the document
   and ignored by every rule (V6).
3. **A rotation keeps the centre and rewrites the origin.** A box is drawn as `translate(x y)
   rotate(angle)`, so turning it changes its world centre unless `(x, y)` is recomputed:
   `rotation::turned(shape, angle)` gives the origin that keeps the centre where it was (design
   D2). Nothing else moves: no size, no text, no fill, no font, no parent, no member and no place in
   the paint order.
4. **The handle is a screen-space disc, and the core places it.** A light green disc of radius 7
   screen pixels, white ring of 2, a circular arrow of `#1f1f1f` inside, 12 screen pixels from the
   bottom-left corner of the shape along the outward diagonal of that corner in the shape's own
   frame, so it follows the turned corner and keeps its size at every zoom. The core computes the
   centre in document coordinates (it knows the camera) and the page draws a disc there with
   `data-testid="rotate-handle"` and its coordinates, so a test reads the drawing and never a pixel.
   **The green is `#5afa84`**, the light green of the Platform Crew in the palette of
   `unfix/02-lire-le-schema.md` (V2): the interface has no green of its own, and taking the norm's
   one keeps the editor's colours inside it. The handle carries no accessible name, no tooltip and
   no i18n word: it is a direct manipulation of the selected shape, and a keyboard command is out of
   this change.
5. **The gesture is one `Gesture::Rotating`.** A press within 9 screen pixels of the handle, tested
   before the eight resize handles (the corner of the shape stays a resize outside the disc), starts
   a rotation of the only selected note; the handle is captive on a circle centred on the shape, so
   the angle added is the angle the pointer travelled around the centre. Free angle; **Shift held at
   the press** snaps the result to the nearest multiple of 15 degrees for the whole gesture; a
   **double click within 450 ms and 4 screen pixels** resets the angle to 0 as one entry; **Escape**
   restores the shape and adds no step and keeps the redo stack; the release records **one** entry
   when the angle changed. No input variant is added, so a recorded session replays unchanged.
6. **A resize is read in the frame of the shape.** The pointer movement is turned back by the angle,
   `resize::resized` runs on the local box `(0, 0, w, h)`, and the origin is put back so that the
   anchor the resize keeps (the opposite corner, the opposite edge, or the centre with Alt) stays at
   the same world point. The minimum, the text minimum, the exact height of an auto free text and
   the non-overlap clamps keep their arithmetic in that frame. The magnet and the guides do not
   apply to a resize whose angle is not 0: the edges of a turned shape are not the axes of the
   board, and snapping them onto a vertical line would change a size the user did not ask for.
7. **Everything that reads a box reads the turned bounding box.** The hit test, the rectangle and
   the lasso already took the turned outline through `shape_polygon`; `guides::bounds` becomes
   `turned_bounds` for the moved set, the references of a move and of a resize, and a group's box;
   the magnet already reads the polygons of the moved set. The gateway anchors every toolbar and
   the composition palette on `boundsOf(outline)`, and the page computes the turned corners, the
   centre and the bounding box in one pure module, `src/app/board/rotation.ts` (Vitest), which
   `scene.ts` and `gateway.ts` share. For an angle of 0 every one of them gives the box it gave
   before.
8. **The text overlay is turned with the shape.** The editor element starts at the turned position
   of the top-left corner of the text area and is scaled then turned about that corner, which is
   exactly what the scene does with the drawn `foreignObject`; at 0 degrees it is the placement of
   an upright text. The browser hit-tests a transformed element, so the caret follows the pointer.
   The formatting toolbar is anchored on the bounding box of the turned outline, at the 12 pixels
   every toolbar keeps from the box it faces.
9. **The old `rotation` field leaves the files.** Every file written before this change holds
   `"rotation": 0` in every shape, because no gesture ever set it. `serde` ignores the key, the
   shape opens upright and the first save drops it; two saves after that are byte for byte
   identical. A clipboard text of an older build pastes upright for the same reason, and the
   clipboard version stays 1 because a shape travels whole. No parity fixture is regenerated: the
   native replay deserializes the old key away, and the Chromium replay drops it from the recorded
   document with a comment.
10. **Nothing of this change goes through the shell.** The angle travels in the bytes the host
    already moves (decision 0012); the handle, the turned outline and the turned overlay are
    drawings of the page. No IPC handler, no preload function, no menu item, no `app://` change.

## Readings recorded

- **"12 screen pixels outside the bottom-left corner"** is the distance from the corner to the
  centre of the drawn disc; the disc and its ring reach 3 pixels from the corner.
- **"A light green round handle"** is `#5afa84` (decision 4), with a white ring and a dark arrow.
- **The double click reset is one step of its own**, and adds none when the shape is already
  upright. The first press of a double click is remembered only when it was released as a click, so
  a drag never counts as its first half.
- **A press on the handle wins over the corner handle** where the two zones overlap (3 pixels along
  the diagonal); the corner stays reachable outside the disc.
- **The angle is shown nowhere else**: no badge, no inspector, no toolbar button and no keyboard
  command.

## Alternatives and trade-offs

- **A `rotation` in radians, kept.** Rejected: the brief asks for degrees and an absent field at 0,
  and no consumer ever used the radians.
- **A per-shape boolean `rotatable`.** Rejected: the property belongs to the kind, and the table of
  definitions is where the core reads every other property of a shape.
- **Turning through the SVG group only (changing the angle without touching the origin).** Rejected:
  the centre would move, and the brief asks for a rotation about the centre; the arithmetic is one
  function of the core, covered by `cargo test`.
- **Snapping the edges of a turned shape on a resize.** Rejected for now (design D7): it is a
  different arithmetic (the bounding box of the resize, not its edges) and a later change.
- **A numeric angle field in a toolbar.** Out of the brief: the handle is the only way to turn a
  shape.

## Consequences

- `crates/board-model`: `Shape.angle` replaces `Shape.rotation`; `ShapeDef.rotatable`.
- `crates/board-core`: a new `rotation.rs` (normalization, radians of a shape, centre, turned
  origin, pointer angle, 15-degree steps, the handle and its hit test) with `cargo test`; a
  `Gesture::Rotating` in `editor_rotate.rs`; the resize in the frame of the shape; `turned_bounds`
  wherever a box was read; `Delta.rotate` and `Outline.angle`.
- `crates/board-file`: no format change; a copy of an older build reads upright.
- `src/app`: `board/rotation.ts` and its Vitest; the scene draws the turned group, the turned
  handles and the rotation handle; the gateway anchors the bars on the bounding box; the overlay and
  the formatting toolbar follow the angle.
- Tests: a new `e2e/rotation.spec.ts` (18 scenarios) and the scenarios added to `post-it`,
  `free-text`, `shape-resize`, `board-interaction`, `alignment-guides`, `grid-snap`,
  `document-file`, `undo-redo`, `clipboard` and `rich-text`; `cargo test` for the pure module, the
  gesture, the definitions, the codec and the clipboard.
