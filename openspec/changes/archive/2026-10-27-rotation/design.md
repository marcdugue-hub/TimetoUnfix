# Design

## Context

See `proposal.md` — Why, and `specs/` for the requirements. The state that shapes the approach:

- `board_model::Shape` already carries a `rotation: f64` in radians, always written, that the geometry, the scene and the delta already honour: `rect_polygon`/`ellipse_polygon` turn a `BoxSpec` about its origin, `shape_polygon` feeds the hit test, the rectangle, the lasso and the non-overlap clamps, `Scene` draws every group as `translate(x y) rotate(⁰)` and the selection outline with the same transform. Nothing ever set that field: no gesture, no file, no clipboard; only the tests seeded it, and `editor_resize.rs` refused to offer handles on a shape whose rotation was not 0. The rotation of this change is therefore mostly a rule and a gesture on a mechanism that already exists, not a new transform pipeline.
- The core owns every rule and the page draws what the delta says (decision 0011). A shape's box is `(x, y, w, h)` placed at `(x, y)` and turned about that point by the geometry; the page has no geometry of its own except the conversion camera ↔ screen.
- The eight handles, the text box outline, the brush, the guides and the composition palette are drawn in screen pixels from document coordinates the core gives, or from the `Outline` of the selection; which handle a press hits is decided by the core (`editor_resize.rs`, `HANDLE_HIT`).
- The text of a shape is drawn inside the rotated group (a `foreignObject` in local units) and edited in a DOM overlay positioned in screen pixels with `scale(zoom)` from the camera (`src/app/text/overlay.ts`, decision 0013: the core has no layout).
- The text toolbar, the shape toolbar, the Base toolbar, the avatar toolbar and the composition palette take their anchor from the `Outline` of the selection, computed by the gateway in screen pixels (`gateway.ts`, `*Session` methods); `PostItToolbar` places the bar above the anchor with a gap of 12 screen pixels and a margin of 8.
- The unFIX norm: orientation carries the role of a Crew (V6, `unfix/02-lire-le-schema.md`); a Base is read from its outline, a Forum from its double outline and its rim, a Turf from its band, an avatar from its disc. Turning one of them would contradict the norm. A Post-it and a free text are not unFIX symbols (they are the editor's own note kinds) and are not read from their orientation.

## Goals / Non-Goals

**Goals:**
- One gesture, one handle: turn a Post-it or a free text by any angle about its centre, with Shift steps of 15 degrees, a double-click reset, Escape, and one undo step.
- An optional `angle` field of the shape, in degrees, absent at 0, with the format version unchanged.
- Everything that already reads a shape's box keeps working on a turned shape: handles, resize, click, rectangle, lasso, text, toolbars, guides, magnet, duplicate, copy, paste, save, open.
- The rule that only two kinds turn lives in the table of definitions, and the core enforces it for every other kind.

**Non-Goals:**
- No rotation of a Base, a Turf, a Crew, a Forum or an avatar, and no angle on them in the interface; a value read from a file is kept as written and ignored.
- No rotation of several shapes, of a group or of a selection at once; no rotation of a container with its members.
- No keyboard command, menu entry, numeric field or toolbar button for the angle; the handle is the only way to turn a shape.
- No change to the `.ttufx` manifest, its format version or its README beyond the shape field, no change to the clipboard version, no change to the shell.
- No snapping or guiding of a resize of a turned shape (its edges are no longer the axes of the board).
- No new i18n word and no new pictogram: the handle is a drawing of the page.

## Decisions

### D1: One optional field `angle`, in degrees, written only when it is not 0

`Shape.rotation: f64` (radians, always written) disappears; `Shape` gains:

```rust
/// The angle of the shape in degrees, clockwise on the screen, in [0, 360): absent means 0. Only
/// a kind whose definition says that it rotates carries one; the core normalizes it at every
/// write and writes no field at 0 (`rotation`, design D1).
#[serde(default, skip_serializing_if = "Option::is_none")]
#[cfg_attr(feature = "ts", tsify(optional))]
pub angle: Option<f64>,
```

- **Degrees, clockwise, `[0, 360)`.** The value the user reads in a design tool, and the value a
  `.ttufx` file shows. `0` is written as no field, `360` is `0`, `-30` is `330`, `370` is `10`.
  The normalization is one helper of the core, `rotation::normalized(degrees) -> Option<f64>`,
  applied at every write (the gesture, the reset) and at the read of a file or of a clipboard
  (a value of another range is brought into it once, in memory; the file is written again at the
  next save with the normalized value).
- **Which kinds.** `ShapeDef` gains a `rotatable: bool`, true on the `postIt` and `text` rows and
  false everywhere else. The core reads the property, never the key: the handle is offered only
  for a kind that has it, the gesture refuses to start for another kind, and an `angle` a file
  gives a shape of another kind is kept as written but never read by the geometry — the shape is
  drawn, hit, resized, guided and copied upright, so that no hand-written value is lost and no
  unFIX symbol ever turns (V6, `unfix/02-lire-le-schema.md`).
- **The old field.** A document written before this change holds `"rotation": 0` in every shape,
  because no gesture, no file of this application and no clipboard ever wrote anything else; the
  model has no such field any more, so `serde` ignores the key and the shape opens upright. A
  hand-written non-zero `rotation` is dropped at the next save: no version of the editor ever
  produced one, and reading radians as degrees would be worse than ignoring them. The format
  version stays 1 (additive and optional field, like `fill`, `textFit`, `group`, `iconFill`,
  `font`, `textColor` and `textBox`).

### D2: The angle turns the box about its centre, and `(x, y)` stays the origin of the unrotated box

The drawing of a shape is `translate(x y) rotate(angle)` followed by its figure in local units
`0..w × 0..h`, so the geometry turns the box about `(x, y)`. The brief asks for a rotation about
the **centre**, which is the same figure with another origin: at every change of the angle the core
recomputes `(x, y)` so that the world centre stays where it was.

```
θ = angle · π / 180                       (positive turns clockwise on the screen, y down)
C = (x, y) + R(θ)·(w/2, h/2)              the world centre of the box
x = Cx − (w/2·cosθ − h/2·sinθ)
y = Cy − (w/2·sinθ + h/2·cosθ)
```

`R` is the rotation of `geometry::place`, which is already clockwise on the screen. The centre is
the point three other rules already read — the parent of a shape (`membership::parent_for`), the
scaling of a resize, the placement of a copy — so a rotation never changes a parent, never changes
what contains a shape, and never changes the footprint of a Base (these kinds have none). One
function, `rotation::turned(shape, angle) -> (x, y)`, computes the new origin from the centre and
the size; the pure module is covered by `cargo test`.

### D3: The delta carries the angle and the handle; the page computes the turned corners once

`Outline.rotation: f64` (radians) becomes `Outline.angle: f64` (degrees, 0 for a kind that does not
rotate). `Delta` gains:

```rust
/// The rotation handle of the only selected shape, when its kind rotates: the centre of the
/// handle in document coordinates. Session view data: never a record.
pub rotate: Option<RotateHandle>,

pub struct RotateHandle {
    pub id: ShapeId,
    /// The centre of the drawn handle, in document coordinates (12 screen pixels outside the
    /// bottom-left corner of the shape, in its own frame).
    pub x: f64,
    pub y: f64,
}
```

The core knows the camera, so the 12-screen-pixel offset is computed once, in the core: the page
draws a disc at that point and never decides where the handle is. The page still needs the turned
corners and the bounding box, for the eight handles and for the anchors of every toolbar and of the
composition palette: `src/app/board/rotation.ts` (new, pure, Vitest) holds
`centerOf`, `turnedPoint`, `cornersOf` and `boundsOf` over `{x, y, w, h, angle}` — no rule, only the
trigonometry of D2, and the single place the page agrees with the core.

`scene.ts` draws the shape group with `rotate(angle)`, the outline with the same transform (as it
already did), the eight handle positions from `cornersOf`, and the rotation handle in the handles
layer as a screen-space disc with `data-testid="rotate-handle"`, `data-x`/`data-y` (document
coordinates) and `data-fill` (`#5afa84`), so that a test reads the drawing and never a pixel.

### D4: The handle: a light green disc with a circular arrow, 12 screen pixels outside the bottom-left corner

- **Look.** A disc of radius **7** screen pixels filled `#5afa84`, the green of the Platform Crew in
  the palette table of `unfix/02-lire-le-schema.md` (the UI's own greens are that one and the `#1cc206`
  of the Investment Horizon star; `#5afa84` is the light one and reads on the board `#f2f2f2`, on
  the Post-it `#fff3a0` and on a white Forum), a ring of **2** screen pixels of white `#ffffff`
  around it, and a circular arrow of `#1f1f1f` inside (an SVG arc with an arrow head, radius 4, no
  asset). Drawn in screen pixels: its size does not follow the zoom, like the eight handles.
- **Place.** The centre sits **12** screen pixels from the bottom-left corner of the shape, along
  the outward diagonal of that corner in the shape's own frame: the corner is
  `(x − h·sinθ, y + h·cosθ)`, and the handle is that point plus `12/zoom · R(θ)·(−1, 1)/√2`. It
  follows the corner when the angle changes, and a shape at 90° shows it outside its new
  bottom-left corner.
- **When.** The same conditions as the eight handles (`resizable()`): exactly one selected shape,
  a definition that rotates, no gesture running, no armed tool, no text open. It is drawn with them,
  above the shapes and below the text box outline, and it turns the pointer cursor into `grab`.
- **Hit.** A press within **9** screen pixels of its centre (the drawn disc and its ring) starts the
  rotation; the press is tested **before** the eight handles, so the corner of the shape stays a
  resize and the overlap of the two zones (3 pixels along the diagonal) belongs to the handle. The
  handle takes no part in the hit test of a click on the shape (a press that misses the handle falls
  through to the shape or the board as today).
- **No accessible name and no i18n word.** The handle is a direct manipulation of the selected
  shape, not a control of a toolbar; a keyboard command is out of this change. It carries
  `aria-hidden="true"` so that a screen reader does not announce an unnamed control.

### D5: The gesture: `Gesture::Rotating`, the pointer angle around the centre, one history entry

A new variant of the gesture enum, in a new module `crates/board-core/src/editor_rotate.rs`:

```rust
struct Rotating {
    snapshot: Shape,       // the shape at the press: Escape and the entry start there
    centre: Pt,            // the world centre of the shape at the press, never moves
    press_angle: f64,      // the angle of the pointer around the centre at the press
    angle_at_press: f64,   // the angle the shape had at the press
    press_screen: Pt,
    started: bool,
    /// Shift was held at the press: the angle snaps to steps of 15 degrees.
    snap: bool,
}
```

The editor keeps the time and the point of the last press on the handle (`last_handle_click`),
beside `last_click` of the text edit, to recognize the double click of the reset.

- **Start.** `pointer_down` tests, in this order: the handles of the selected text box, the rotation
  handle of D4, the eight resize handles, then `hit`. A press on the rotation handle never selects,
  moves or resizes anything else and keeps the selection as it is. The press angle is
  `atan2(py − Cy, px − Cx)` in degrees, clockwise on the screen because y is down, which is the
  same sign as the drawn `rotate(angle)`.
- **Move.** Once the pointer has travelled **4** screen pixels (`DRAG_DISTANCE`, as every gesture),
  the angle is `angle_at_press + (pointer_angle_now − press_angle)`, normalized; with Shift read at
  the press the result is snapped to the nearest multiple of **15** degrees instead. The core writes
  the angle and the origin recomputed from the fixed centre (D2) — the size, the text, the parent
  and the paint order are untouched — and nothing else in the document changes.
- **Release.** One `Entry::between(&[snapshot], &doc)` when the shape changed; nothing when the
  press never became a drag. A release under the threshold is a click: it keeps the selection and it
  is the half of a double click.
- **Double click reset.** The second press on the handle within **450 ms** and **4** screen pixels of
  the first sets the angle to 0 (the field disappears), as one entry, and adds no step when the shape
  was already upright. This reuses the timings of the double click of `post-it` for the shape: the
  time and the point of a press are remembered only when it was released as a click, so a drag never
  counts as the first half. The reset runs at the press and the gesture becomes a rotation whose
  snapshot is the shape now upright, so a drag that follows the second click turns it from 0 and a
  release adds nothing.
- **The floating bars hide during the gesture.** `Gesture::Rotating` joins the list `Delta.dragging`
  is computed from, because the text toolbar, the shape toolbar and the composition palette must go
  away while the shape turns, exactly as they do during a drag of the shape (they come back at the
  release, on the box of the new angle).
- **Escape.** The snapshot is restored (`x`, `y`, `angle` and every other field), the gesture becomes
  `Canceled` and the rest of the gesture is ignored; no step and the redo stack is kept.
- **No new input variant.** The gesture uses `PointerDown`/`PointerMove`/`PointerUp`/`KeyDown` with
  the coordinates the user gives, so a recorded session replays with no change to `Input`, and the
  parity fixtures keep their logs.

### D6: A resize of a turned shape is read in the shape's own frame, and keeps the opposite corner in the drawing

`editor_resize.rs` works in the local frame and converts back:

1. handle positions for the hit test: the local `handle_point` turned by `R(θ)` around the centre (D2);
2. the pointer movement `raw` is turned by `R(−θ)` into `delta_local`;
3. `resize::resized(local_start, handle, delta_local, shift, alt, limits)` runs unchanged on the
   local box `(0, 0, w, h)`, so the minimum, the ratio of Shift and the centre of Alt keep their
   arithmetic;
4. the anchor is the point of the local box that `resized` keeps (the opposite corner, or the centre
   with Alt, or the whole opposite edge for an edge handle): `A = O_old + R·p_before` and
   `O_new = A − R·p_after`, where `p_before`/`p_after` are the local anchors of the start box and of
   the new box;
5. the text minimum (`text_min`), the exact height of an auto free text, the non-overlap clamp and
   the guides keep their order; the clamp builds its candidate polygons with the world origin and
   the angle of D2, so what stops the gesture is what is drawn.

The magnet and the alignment guides do not apply to a resize whose angle is not 0 (D7): their
arithmetic is about the axes of the board, and the edges of the shape are no longer those axes. The
minimum, the limits and the clamps still apply. A rotatable kind contains nothing (a Post-it is the
free kind, a free text contains nothing), so the scaling of a subtree never meets a turned
container.

### D7: Guides, magnet, group boxes and toolbar anchors read the bounding box of the turned outline

`guides::bounds(x, y, w, h)` stays for a box that has no shape; a new helper of the core,
`turned_bounds(&Shape) = polygon_bounds(shape_polygon(s))`, gives the axis-aligned box of the turned
outline, and replaces `guides::bounds` in:

- `snapshot_bounds` (the moved set) and `reference_boxes` (the references of a move);
- `resize_refs` (the references of a resize), still excluding the shapes the gesture carries;
- `groups::unit_bounds` (the dashed box of a group and the anchor of the composition palette).

For an upright shape the two agree exactly (the four corners of the box), so nothing changes for
every kind that does not rotate. The magnet already reads `polygon_bounds` of the moved set
(`magnet_on_free_axes`), so a turned shape lands the top-left of its turned bounding box on a dot
with no change. The gateway anchors every toolbar on `boundsOf(outline)` (D3) instead of the raw
`x/y/w/h`: for an angle of 0 the anchor is the same object as today.

**Readings recorded here.** The brief says "the alignment guides and the magnet use the bounding box
of the rotated outline". A move is a translation, so the reading is exact. A resize drags the edges
of the shape's own frame: snapping an edge of a shape turned by 30° onto a vertical line of the board
would have to change the width of the shape in a way the user did not ask for. The simplest reading
that keeps the magnet and the guides honest is therefore: the magnet and the guides read every
*other* shape by its turned bounding box, and they do not move the edges of a resize whose angle is
not 0. The minimum, the limits and the non-overlap clamps are unaffected.

### D8: The text of a turned shape is drawn turned, and edited in a turned overlay

The drawn text needs nothing: it lives in a `foreignObject` inside the group whose transform the
scene already turns. The overlay does:

```ts
// src/app/text/overlay.ts, place()
element.style.transformOrigin = `${box.w / 2 - left}px ${box.h / 2 - top}px`
element.style.transform = `scale(${camera.zoom}) rotate(${box.angle ?? 0}deg)`
```

where `left`/`top` are the offsets of the text area inside the shape (its default area, or its text
box). The origin is the centre of the shape expressed in the coordinates of the element, so the
editor covers exactly the turned area the scene draws, at every zoom. The caret follows the pointer
because the browser hit-tests a transformed element; the fit, the growth, the font and the colour
are the ones of the unrotated editor. The formatting toolbar is the text toolbar of `post-it` and
follows the turned bounding box (D7): its anchor comes from `boundsOf`.

### D9: Hit test, rectangle and lasso already take the turned outline

`shape_polygon(s)` is fed by `shape_polygon`/`kind_polygon` with `BoxSpec::rotation`; from D1 it now
receives the radians of the `angle` for a kind that rotates, and 0 for every other kind. The hit
test of `editor.rs`, the rectangle and the lasso of `editor_brush.rs` and the non-overlap clamps
therefore take the turned outline with no other change. An ellipse is never turned (no kind of the
Base family has an angle). The hit margin of 3 screen pixels is applied to the turned outline as
before.

### D10: File, clipboard, fixtures

- **File.** `angle` is written only when it is not 0 (D1); the format version stays 1; the manifest,
  the README of the archive, the codec and the assets do not change. Two saves of the same document
  stay byte for byte identical, with or without an angle. A file written before this change opens
  with its `rotation` key ignored and every shape upright, and saving it again writes no `rotation`
  and no `angle` — the one byte difference of the first save of a legacy document, documented as
  such (the field left the model).
- **Clipboard.** `board_file::clipboard` serializes the shapes as a whole, so an `angle` travels
  with no format change and its version stays 1. A copy of an older build carries `rotation`, which
  the new build ignores (every shape of every older copy is upright, which is what it drew).
- **Parity fixtures.** No fixture is regenerated. The native replay deserializes the fixture into the
  model, where `rotation` is ignored and `angle` is absent, exactly as it deserializes its expected
  document, so the comparison of `assert_replays` is unchanged. The Chromium replay compares a live
  document read from the page (no `rotation` key any more) with the recorded one: `withDefaults` in
  `e2e/replay-fixtures.spec.ts` gains the mirror of its own rule — a field that *left* the model is
  dropped from the recorded document, with a comment — so that the fixtures stay valid as they are.
- **The two tests that name the field.** `e2e/document-file.spec.ts` (the list of allowed keys of a
  shape) and `crates/board-file/tests/codec.rs` (the round trip of `rotation` and the byte-identical
  document) are rewritten to the new field, with the same intention, and the reason goes in the
  commit message. No other test is weakened.

### D11: The shell

Nothing of this change goes through the `HostAdapter`: the angle is a field of `document.json`, so
it travels in the bytes the host already moves (decision 0012); the handle, the turned outline and
the turned overlay are drawings of the page. No IPC handler, no preload function, no menu item, no
`app://` change, no packaging change, no new dependency.

### D12: The readings of the brief recorded here

- **"12 screen pixels outside the bottom-left corner"** is read as the distance from the corner to
  the centre of the drawn disc (the disc of 7 and its ring of 2 reach 3 pixels from the corner), so
  that the handle is clearly outside the shape at every zoom.
- **"a light green round handle"** is the Platform green `#5afa84` of the unFIX palette table
  (`unfix/02-lire-le-schema.md`), with a white ring and a dark arrow: the UI has no green of its own,
  and taking the palette's light green keeps the editor's colours inside the norm. The colour is
  recorded here because the brief asks for one and no rule says which.
- **Shift is read at the press**, as every modifier of the review of `board-interaction` ("whether
  Shift is held is read at the press"), even though a resize reads its modifiers at every move: the
  brief says "with Shift held at the press".
- **The double click reset is one step of its own**, and adds none when the shape is already upright;
  the 450 ms and 4 pixels are those of the double click of `post-it`.
- **A press on the handle wins over a press on the corner handle**, in the 3 pixels where the two
  zones overlap; the corner stays reachable outside the disc.
- **The rectangle and the lasso already take the turned outline** (D9), so only the click needs a
  scenario in `board-interaction` and the region one scenario in `rotation`.
- **An `angle` on a kind that does not rotate is kept and ignored** (D1): no warning, no refusal, as
  the editor keeps every value it does not draw (`fill` on a kind with no fill, `iconFill` on a kind
  with no pictogram).
- **No new i18n word**: the handle is a drawing with no visible label and no tooltip, and the brief
  names none. A tooltip or a keyboard command, if the owner wants one, is a later change.
- **The angle of a shape is not shown to the user anywhere** (no badge, no inspector): the brief
  asks for the gesture only.

### D13: Risks and trade-offs

- **Two coordinate frames in one gesture.** A rotation moves `(x, y)` as well as the angle, so a
  resize, a clamp and a clamps' polygon must all be built from the turned origin. D2 and D6 keep the
  conversion in two functions of the core, both covered by `cargo test` (a rotation about the centre
  keeps the centre; a resize keeps the world anchor).
- **Two implementations of the same trigonometry**, in Rust (D2) and in the page (D3). The page never
  writes a document field; its module is tested by Vitest and is checked against the drawing in the
  scenarios (a rotated Post-it is drawn turned, its handles sit on the turned corners). A divergence
  would show as a handle off its corner, not as a document change.
- **The old `rotation` key leaves the files.** The first save of a document written before this
  change changes its bytes once (the zero field disappears); two saves after it are identical, and
  the format version is unchanged. The spec says so explicitly.
- **The rotated overlay depends on the browser's transformed hit testing.** Chromium (the only
  engine of the app, decision 0017) maps the pointer through the transform, so the caret follows the
  pointer; the scenario asserts it with a real click on a letter, not with a computed style.
- **A turned shape is not snapped when it is resized** (D7): the user sees the pointer alone, with no
  guide. A later change could snap the turned bounding box of the resize, which is a different
  arithmetic.

## Migration and compatibility

A `.ttufx` file written before this change holds `"rotation": 0` in every shape and no `angle`. It
opens with every shape upright — which is what it drew — and saving it again writes no `rotation`
and no `angle`: the format version stays 1, the manifest does not change, and a document that holds
an angle opens with it in every build of this change. A clipboard text of an older build pastes its
shapes upright, for the same reason. A shape whose kind does not rotate keeps an `angle` read from a
file as written, and draws, hits and resizes upright.

At apply time, the decision record goes to `docs/decisions/0035-rotation.md` with its row in
`docs/decisions/README.md`.
