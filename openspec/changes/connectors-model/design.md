# Design

## Context

- See `proposal.md` for the owner's decisions (issue #143) and the scope; the requirements are in `specs/connectors/spec.md` and the deltas beside it.
- **Table of definitions** (`crates/board-model/src/definitions.rs`): one `ShapeDef` per kind, read through its `role` (`contains`, `contained`, `hit: HitArea`, `peer`, `footprint`), `primitive`, `style` (with `shadow`), `text`, `resize`, `rotatable`, `legend_heading`, `layer` / `legacy_layer` and optional parts, never through its key. 49 rows today; the free kinds share `FREE_LAYER` (100).
- **Shape** (`crates/board-model/src/lib.rs`): a flat struct of optional fields, each `skip_serializing_if` absent and read tolerantly (`stroke`, `stroke_width`, `dash` exist since `shapes-core` / `shape-style`). The same struct is the file (`board-file`, through `FileDocument`), the clipboard fragment and the delta sent to the page (Tsify).
- **Editor** (`crates/board-core/src/editor.rs`): `handle(input)` runs the gesture state machine (`Gesture::Translating`, `Resizing`, `Rotating`, `Duplicating`, `Brushing`, …), marks changed shapes in `dirty`, records history entries of `Op::Create / Delete / Modify / Reorder / Groups / Page*`, and `take_delta` builds the delta from `dirty`. `take_delta` already **settles derived data** after every call (`settle_legend`: the legend's rows and size are derived, never a history operation). Open and seed run `normalize_page` (groups, angles, markers, stacking, parents).
- **Hit and regions**: `Editor::hit` walks the paint order front to back, using `kind_polygon` / `shape_polygon` (and `rotation::hit` for turned shapes); `brush.rs` (`touches_surface`) decides what a rectangle or a lasso takes.
- **Copies**: `editor_copy.rs` builds a `Fragment` with ids local to the copy and pastes it with new ids (parents and groups remapped); `editor_pages.rs` duplicates a page with new ids.
- **Page**: `src/app/board/figure.ts` draws a kind from its primitive (shared by the board, the tiles, the legend and the export), `scene.ts` places one SVG group per shape, the selection layer draws outlines and handles; the export copies the board's groups (`export`).

## Goals / Non-Goals

**Goals:**

- One new kind, one row, a few new data parts; every generic rule (free stack, groups, clipboard, pages, file, export, legend, shadow, rotation) reaches the connector through data it already reads, plus the new data `HitArea::Line`, `Primitive::Connector`, `Family::Connector`, `connectable`.
- A pure, deterministic routing module, unit-tested on many placements, independent of the editor.
- Following as **derived data** settled after every input, so that every gesture, undo, redo, open and seed keeps the routes right with one mechanism.

**Non-Goals:**

- No gesture to draw a connector, no detaching of an end, no hover anchors, no end handle that does anything of its own (`connectors-draw`).
- No arrowheads, no colors or widths chosen in the UI, no curve (`connector-style`); no label (`connector-label`).
- No avoidance of other shapes by the elbow route; no snapping of an end to a grid or a guide.
- No new `HostAdapter`, IPC, preload or menu entry (D16).

## Decisions

### D1. A connector is a shape of a new kind

A connector is a `Shape` of the kind `connector` in the shapes of its page, so that it **is** a free element of the paint order (`stacking-order`) and is grouped, selected, copied, saved, exported and deleted by the generic code. Its row: `key: "connector"`, `name_key: "kind.connector"`, `family: Family::Connector` (new; no palette group names it), `in_palette: false`, `legacy: false`, `role: LINE` (a new constant: `contains: false`, `contained: false`, `hit: HitArea::Line`, `peer: false`, `footprint: false`), `primitive: Primitive::Connector` (new), `layer: FREE_LAYER`, `legacy_layer: 100`, `default_size: 0 × 0` (never created by a tool), `style: { fill: None, stroke: "#000000", stroke_width: 2.0, dash: None, shadow: false, … }`, `text: None`, `resize: None`, `rotatable: false`, `legend_heading: None`, every other optional part `None`, `connectable: false`.

Alternative: a separate list of connectors on the page (rejected: the brief makes it a kind of the free stack; a second list would need its own order, groups, clipboard, export and file paths).

### D2. The `connectable` flag and `HitArea::Line`

`ShapeDef.connectable: bool`, true on the rows of the brief (four Bases, four Turf types and the old Turf, seven Crews, ten Forums, four free shapes, image, Post-it, free text, card), false elsewhere. `HitArea::Line` says "hit on the line of the route" and is read by the hit test, the regions and the stacking overlap. The Base marker is a **mode** of a Base, not a kind: an existing attachment stays (spec `connectors`, "A connector stays attached to a Base drawn as a marker"), and whether a marker is offered as a target is decided by the gesture of `connectors-draw`.

### D3. The data of a connector

```rust
pub struct Connector {
    pub from: End,
    pub to: End,
    #[serde(default, deserialize_with = "route")]   // missing or unknown word → Elbow
    pub route: Route,                                // "elbow" | "straight", always written
    #[serde(default)]
    pub points: Vec<[f64; 2]>,                       // the route as last computed
}
pub struct End {
    pub x: f64, pub y: f64,                          // where the end lies, always written
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub shape: Option<ShapeId>,                      // attached: the shape
    #[serde(default, skip_serializing_if = "Option::is_none", deserialize_with = "anchor")]
    pub anchor: Option<Anchor>,                      // "top" | "right" | "bottom" | "left"; unknown → None
}
// on Shape:
#[serde(default, skip_serializing_if = "Option::is_none", deserialize_with = "connector")]
pub connector: Option<Connector>,
```

An end is attached when it holds both `shape` and `anchor`; anything else is free at `(x, y)`. The point of an attached end is kept up to date by D6, so that it is "its last position" whenever the attachment is lost (copy, file). The shape's box (`x, y, w, h`) is the bounding box of `points` (a horizontal connector has `h = 0`; every generic rule that divides by a size must already guard 0, and the tests of D12 cover it). The connector's look reads the existing `stroke`, `stroke_width`, `dash` fields with the defaults of its row. A `connector` field that cannot be read on a shape of the kind `connector` is replaced, at normalisation, by two free ends at the corners of the box (spec `document-file`). The format version does not change (optional field). `points` is written in the file (it is the model as it is) but never trusted on reading (D6 recomputes it).

Alternative: not storing the points (rejected: the page, the export and the clipboard all read the shape; derived points kept in the shape cost nothing and avoid a second channel in the delta).

### D4. Anchors and directions (`crates/board-core/src/connectors.rs`, pure)

`anchor_point(primitive, box, angle, anchor) -> Pt` and `anchor_direction(angle, anchor) -> Dir`:

- Local point (box at origin, size `w × h`): top `(w/2, 0)`, right `(w, h/2)`, bottom `(w/2, h)`, left `(0, h/2)`; for `Primitive::Triangle`: top `(w/2, 0)` (apex), bottom `(w/2, h)`, left `(w/4, h/2)`, right `(3w/4, h/2)` (middles of the slanted sides). Every other primitive (ellipse, diamond, rectangles, images, cards) uses the box middles, which lie on their outlines.
- Turned: rotate the local point about the box centre by the angle, clockwise, as `rotation.rs` turns corners.
- Outward direction: up, right, down, left turned by the angle; the routing axis is the horizontal or vertical one nearest to it, the horizontal one on a tie (45°).

### D5. The routing function (`connectors.rs`, pure, deterministic)

`route(start: EndGeom, end: EndGeom, kind: Route) -> Vec<Pt>` where `EndGeom = { point, dir: Option<Dir>, outline: Option<Poly> }` (dir and outline only for an attached end; the outline is the turned box). `Straight` returns `[P1, P2]`. `Elbow`:

1. Stubs: `Q = P + m · dir` with `m = 20` document units for an attached end; `Q = P` for a free end.
2. Candidates from `Q1` to `Q2`, in this fixed order: (1) Z through `cx = (Q1.x + Q2.x) / 2`: `Q1, (cx, Q1.y), (cx, Q2.y), Q2`; (2) Z through `cy = (Q1.y + Q2.y) / 2`; (3) L through `(Q2.x, Q1.y)`; (4) L through `(Q1.x, Q2.y)`; (5–8) around the union box `U` of both outlines and both points: through `x = U.left − m`, `x = U.right + m` (`Q1, (x, Q1.y), (x, Q2.y), Q2`), then `y = U.top − m`, `y = U.bottom + m`.
3. Each candidate becomes `P1, Q1, …, Q2, P2`, simplified (zero-length segments dropped, collinear points merged).
4. Ranking key, smallest first: (number of segments that cross the inside of the source or target outline + number of 180° reversals, number of segments, total length, candidate index). Crossing means a segment shares a point with the strict interior of the convex outline (touching the outline is allowed). The first candidate of the ranking is the route.

This gives the Z, L, U and S of the spec scenarios (each worked out in the scenario values) and degrades gracefully: when the outlines overlap no candidate is clean, the ranking still picks one deterministically, orthogonal and leaving each anchor along its direction (the stubs). The function has no state, no clock and no random source; it is called by the core only. Floating point: all arithmetic is `+ − × /` on `f64`, the same natively and in WASM (the parity tests check it bit for bit).

Alternatives: a visibility-graph A* router (rejected: the brief asks for no avoidance of other shapes and a simple, testable rule); rules by side pair (rejected: 16 pairs × positions × rotation is a long, brittle table; the candidate ranking covers them with one rule and the property test of the spec).

### D6. Following as derived data, settled after every input

`Editor::settle_connectors()` runs in `take_delta` (beside `settle_legend`, before it) after every call: gesture inputs, undo, redo, open, seed, page switch. For every connector of the current page that is `dirty` itself or has an attached end on a `dirty` shape (or on every connector after a reset), it recomputes the attached end points (D4), the route (D5), `points` and the box, and marks the connector dirty for the delta if anything changed. It is **not** a history operation, exactly like the legend: the history holds the shapes and the ends; the route always follows from them. Hence: a drag, a resize, a turn, an arrow key, a composition command, a container carried, a member scaled, a text that grows its shape, an undo and a redo all update the connectors in the same delta (the "live" of the brief), and one undo gives back the shape and therefore its route (spec "Moving an element and its connector is one undo step"). Settling does not mark the document modified (as the legend). Cost: one pass over the connectors of the page and one route per affected connector per move.

Alternative: recording each re-route as `Op::Modify` in the gesture's entry (rejected: every gesture path, undo and redo would need its own code, and the route is a pure function of recorded data).

### D7. Moving a connector

A connector in the moving set of a translation (drag, arrow keys, Alt-drag copies, paste placement, duplicate offset, group move) is translated like any shape — all its end points and route points by the offset; the settle of D6 then puts every attached end back on its anchor and recomputes the route. So free ends move and attached ends stay, with no special case in the translation code beyond translating the `connector` field with the box (`translate_shape`). A connector attached at both ends to shapes that do not move ends exactly as it was; the move's recording compares the moved shapes after the settle with the snapshot and records no entry when nothing changed (spec "A connector attached at both ends does not move alone"; a test guards it). The magnet snaps the moving set by its box as today. The guides (`guides.rs`) skip shapes whose role hits on a line as **targets**.

### D8. Hit test, regions, select all

- Click: for `HitArea::Line`, `distance_to_polyline(p, points) <= max(4 / zoom, stroke_width / 2)` in document units, in the paint-order walk of `Editor::hit`, so a connector in front wins on its band and loses elsewhere.
- Rectangle and lasso (`brush.rs`): for `HitArea::Line`, taken when both `points.first()` and `points.last()` are inside the region (rectangle inclusive; lasso by the existing point-in-loop test); the other rules (groups, Shift, live) are unchanged.
- Select all takes every shape of the page, connectors included (no change).

### D9. Deletion cascade

`delete_selection` (and the cut, and every path that deletes shapes) computes the set of removed shapes (selection, descendants at every depth) and adds every connector of the page with an end attached to one of them; all are removed in one entry (`Op::Delete` each, in paint order), so undo gives them back together and redo removes them again. A connector selected with its shapes is in the set once.

### D10. Copies: clipboard, duplicate, Alt-drag, page duplicate

- Building a fragment (`editor_copy.rs`): a connector is copied only when it is in the copied set (selected, or in a selected group); its ends attached to a copied shape keep `shape` as the local id of the copy, the others drop `shape` / `anchor` and keep their point (free at "their last position").
- Pasting / inserting copies: every `End.shape` is mapped through the same id map as `parent`; an end whose shape is not in the map, or whose shape is not connectable, becomes free at its point. The copies are translated (D7) and settled (D6).
- Cut: the fragment of the selection goes to the clipboard, then the deletion of D9 runs (the connectors attached to cut shapes are deleted and not copied, spec `clipboard`).
- Page duplicate (`editor_pages.rs`): ends remapped with the parents and the groups; every end of a duplicated page finds its copy.

### D11. File: writing, reading, normalising

The codec writes the shape as the model holds it (D3). `normalize_page` gains, after the parents: `connectors::normalise_ends(doc)` — every attached end whose shape is not on the page, not connectable, or whose anchor is missing becomes free at its `(x, y)`; a connector shape with no readable `connector` field gets two free ends at its box corners — then the reset of the open makes `settle_connectors` route every connector. Nothing is recorded; the document is not marked modified (the normalisations of open never are). `Document::page_invariants` gains: an attached end names a shape of the same page that is connectable.

### D12. Drawing on the page

- `src/app/board/connector.ts` (new, pure): `connectorPath(points, origin) -> string` (`M x y L x y …` relative to the shape box origin) and `connectorAttributes(def, shape)` (stroke, width in document units, dash pattern from the one constant of the stroke styles of `shape-style`, `fill="none"`, `stroke-linejoin="miter"`, no marker); unit-tested with Vitest (the test environment has no DOM).
- `figure.ts`: an arm for `Primitive::Connector` that draws one `path` from those functions; `bodyOf` gives no body to filter (no shadow, D1 `shadow: false`); the shape's group carries `data-kind="connector"` like every shape and its title / accessible name from `kind.connector`.
- Selection layer: for a selected shape whose role hits on a line, two end handles (screen-sized discs, `data-part="end-handle"`, `data-end="from" | "to"`) at the first and last points, and no outline, resize or rotation handle (the resize handles already depend on `def.resize`, the rotation handle on `rotatable`). A press on an end handle is, in this change, a press on the line (the core ignores the handle; `connectors-draw` gives it its gesture).
- No toolbar: `Family::Connector` is named by no toolbar session of `gateway.ts`. Double click and Enter: the row has no text, so no session opens (existing rule).
- Names: `kind.connector` in `src/i18n/en.ts` ("Connector") and `fr.ts` ("Connecteur").

### D13. Stacking overlap

`stacking.rs` decides "overlap" from drawn outlines. For a `HitArea::Line` shape the outline is its polyline: a connector overlaps a shape when one of its segments intersects the shape's drawn outline polygon or lies inside it; two connectors overlap when two of their segments intersect. The four commands are otherwise unchanged.

### D14. Composition

`editor_compose.rs` filters `HitArea::Line` shapes out of the reference candidates and of the units it aligns or resizes (they still count for showing the palette: the palette counts units, D-unchanged); the attached connectors follow by D6.

### D15. Specs changed beyond the list of the brief, and specs left unchanged

The brief lists `connectors`, `shape-definitions`, `stacking-order`, `shape-lifecycle`, `groups`, `clipboard`, `selection-composition`, `document-file`, `export`, `legend`, `rotation`, `pages`. Three more get an ADDED requirement because their current text would otherwise contradict the brief or leave the connector out: `board-interaction` (a rectangle or a lasso takes any shape whose surface it touches; the brief takes a connector by both ends only, and the click band is new), `shape-shadows` ("a kind that a later change adds casts it unless its definition says otherwise": the definition says otherwise, written as a requirement so that it is tested), `i18n` (every kind is named on the board). Looked at and left unchanged: `undo-redo` (the undo of every connector change is in the `connectors` requirement "Every change of a connector is one undo step" and in each delta), `unfix-shapes` (the rank rule already covers rank 100), `alignment-guides` (the guide-target rule is written in `connectors`, "Moving a connector moves its free ends only"), `base-marker` (the attachment to a marker is written in `connectors`), `board-core` (the replay and fluidity of connectors are requirements of `connectors` that cite it). The MODIFIED requirements keep every scenario name of the current spec, as the validator requires.

### D16. Shell and HostAdapter

Nothing goes through the `HostAdapter`: the connector is core data, drawn by the page, saved by the codec that already reads and writes `document.json`, copied through the clipboard path that exists. No IPC, preload, menu or Electron change. The gate runs with `--desktop` because every move, resize and rotate gesture now settles connectors, and those gestures are shared by the two builds.

### D17. Parity fixtures

No new `Input` variant: connectors come from a seeded document and are changed by existing inputs. The existing fixtures hold no connector; settling changes nothing for them (no connector, no dirty connector), so none is regenerated. One new fixture, `crates/board-core/tests/fixtures/connectors.json`, is recorded on purpose (`UPDATE_FIXTURES=1 … -g "connectors"`) from a session that seeds two rectangles, a Crew bar and three connectors, drags, resizes and turns an element, drags a connector, deletes an element, undoes and redoes; `crates/board-core/tests/replay.rs` replays it natively (spec `connectors`, "A session with connectors replays without a browser").

### D18. Fluidity

A new case in `e2e/fluidity.spec.ts`: `connectorsBaseline()` adds 50 elbow connectors to `baselineDocument()` — 20 between members of the dragged Base `D` or from them to shapes of other Bases, 30 among the other Bases — and "Connectors keep the board fluid › Free drag with connectors at baseline size" drags `D` with 120 moves, same thresholds (p95 move ≤ 8 ms, median frame ≤ 1.1 × idle). Measured before (the existing cases, three runs) and after; the numbers go in the table below. If the case breaks the budget, profile `settle_connectors` first (an index from shape id to attached connectors, rebuilt per page, is the planned fix).

| Case (p95 move ms / p95 draw ms / median frame ms / idle ms) | Before | After |
|---|---|---|
| Free drag at baseline size | 0.8 / 0.3 / 16.7 / 16.7 | 0.8 / 0.3 / 16.7 / 16.7 |
| Free drag with every shadow at baseline size | 0.9 / 0.4 / 16.7 / 16.7 | 0.9 / 0.4 / 16.7 / 16.7 |
| Free drag with connectors at baseline size (new) | – | 1.2 / 0.5 / 16.7 / 16.7 |

### D19. The decision record

During apply: `docs/decisions/0074-connectors-model.md` (next free number): connectors are a free annotation layer **outside the unFIX norm** (V9, `unfix/02-lire-le-schema.md`), assumed by the owner, with no warning; the kind and its data; the connectable kinds; the anchors; the routing rule and its ranking; following as derived data; the move, deletion and copy rules; the measured fluidity. Its row in `docs/decisions/README.md`. `unfix/` is not edited.

### D20. Choices made where the brief is silent

- **Moving a connector keeps its attachments** (D7): the brief says nothing on dragging a connector; detaching on an accidental drag would lose work, and detaching is the job of the end handles of `connectors-draw`.
- **A copy holds only selected connectors**: "a connector is copied with its selection" read literally; copying two joined shapes copies no connector. A cut deletes the attached connectors (the deletion rule) without putting the unselected ones on the clipboard.
- **Composition commands skip connectors** (D14) and **guides skip connectors as targets** (D7): their box is derived from a route, aligning on it would be meaningless.
- **Anchors of a turned element**: the elbow leaves along the nearest axis (D4), so that the route stays orthogonal on the page.
- **Overlapping outlines**: the route is not required to avoid them (D5), only to stay orthogonal and deterministic.
- **Stub length 20** document units and the **band of 4 screen pixels** on each side of the line (8 in all, the brief's "about 8").
- **The `route` field is always written** (a new kind has no older file to keep byte-identical), the ends always write their point.

## Risks / Trade-offs

- [Every gesture now runs `settle_connectors`] → it touches only connectors attached to dirty shapes; a document without connectors pays one empty pass; the fluidity case measures the worst case.
- [A box of height or width 0 for a straight horizontal or vertical connector] → generic code that divides by `w` or `h` (resize ratios, text fit, export box) is not reached: the connector has no resize part and no text; the export box takes the stroke half-width (spec `export`); a Rust test seeds such a connector through every generic path (move, copy, export box).
- [Derived points in the file may disagree with the routing of a later version] → they are never trusted on reading (D11).
- [Selecting a connector attached at both ends and dragging it does nothing] → recorded as a deliberate choice (D20); `connectors-draw` adds the end handles.
- [Tests that count kinds or read every definition] → updated with the same intention (50 kinds, 18 hidden; shadows: every kind but the connector), the reason in the commit.

## Migration Plan

No data migration: a file written before this change holds no connector and opens unchanged; the `connector` field is optional and absent on every other shape; the format version does not change. Rollback is a revert; a file saved with connectors would then hold a kind the reverted table does not define, handled as any undefined kind is today.

## Choices made during apply

- **Fluidity before** (task 1.1, three runs of `TTUFX_PORT=5191 npx playwright test e2e/fluidity.spec.ts --project=chromium-fluidity --no-deps -g "Free drag at baseline size|Free drag with every shadow"` on the branch before any implementation; p95 move / p95 draw / median frame / idle, in ms): free drag 0.8 / 0.3 / 16.7 / 16.7, 0.8 / 0.3 / 16.7 / 16.7, 0.8 / 0.3 / 16.7 / 16.7; free drag with every shadow 0.9 / 0.4 / 16.7 / 16.7, 0.9 / 0.4 / 16.7 / 16.7, 0.9 / 0.4 / 16.7 / 16.7.
- **Fluidity after** (task 16.2, the whole fluidity file three times with `TTUFX_PORT=5191 npx playwright test e2e/fluidity.spec.ts --project=chromium-fluidity --no-deps`, 9 passed and the lasso skipped as before each time; p95 move / p95 draw / median frame / idle, in ms): free drag 0.8 / 0.3 / 16.7 / 16.7 three times; free drag with every shadow 0.9 / 0.4 / 16.7 / 16.7 three times; free drag with connectors 1.2 / 0.5 / 16.7 / 16.7 three times. The other cases: drag against an obstacle 4.3 / 0.2–0.3, resize of a shape with text 2.3 / 1.5, resize of a member against an obstacle 1.4 / 0.3, free drag with free shapes 0.8 / 0.3, drawing a shape 0.4–0.5 / 0.2, every median frame 16.7 for an idle 16.7. The index of design D18 was not needed.
- **Routes** (task 4.2): the stub of an attached end reaches 20 units beyond the side of the axis-aligned box of its turned outline that its direction faces (exactly 20 for an upright shape, whose anchor lies on that side), so that the corners of a turned shape are cleared; the sweep of task 4.1 at 30 degrees failed with a stub of 20 from the anchor. The candidate list starts with the direct segment when the two points are aligned (the "unless a straight segment reaches the other end directly" of the spec), and an end left or reached against its direction counts as a fault. Lengths within 1e-6 tie, so that the candidate that turns in the middle wins over an L of the same length.
- **The hit of the line came with task 5.2**: the box of a horizontal connector has no height, and the convex test of a flat box took every click of the scenarios of task 5.1; the click scenarios of task 7.1 became guards (their commit says so). The band is `LINE_BAND`, 4 screen pixels on each side, or half the stroke when that is larger.
- **The settle of an open and of a seed covers every page** (`settle_document`), not only the current one, so that a save never writes stale points for a page that was not visited.
- **Arrow keys** settle the connectors before building their step, so that a press that changes nothing records nothing.
- **figure.ts**: the generic `primitive()` gives the connector an empty path (task 2.4); the scene draws the line from the route (`data-part="line"`), and the selection outline of a connector is that empty path.
- **Text growth** (task 8.1, "A connector follows a text that grows its shape"): the core holds the height of a free text from the commit of its text (the page grows it while the text is open), so the scenario checks the end after the text is left with Escape, the simplest reading of "opens the text and types two more lines".
- **End handles** (task 9.2): discs of 5 screen pixels in a layer of their own that takes no pointer event, so that a press on one reaches the core as a press on the line.
- **Export box** (task 14.2): the scene grows the export part of a connector by half its stroke width, so that the box of the file holds the whole line (the box of the board group is the geometry of the path without its stroke).
- **Clipboard codec**: an end that names a shape the copy does not hold is read as a free end at its point (beside the dropped `parent`), and the paste frees an end whose shape is not connectable.
- **Composition**: `compose::plan` leaves the connectors out of its units; the delta still counts them as units, so the palette shows for a connector and a shape.
- **Resize guides**: a connector is no target of the move guides (spec "A connector is not a target of the guides"); the guides of a resize were left as they are, the spec naming the moved shape only.
- **Replay fixture**: `connectors.json` recorded once; the scenario "Replay of the connectors needs no browser" first read a `deleteSelection` event, which the session does not send (the Delete key is a `keyDown`), and was fixed in its own commit before the recording.
- **Final checks** (tasks 17 and 18.2): `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core` (1699 passed), `npm run test:unit` (829 passed), the fluidity file (9 passed, the lasso skipped as before) and `openspec validate connectors-model --strict` pass. The full e2e suite gave 3459 passed and two failures: "Layer ranks follow the layering of the norm › The five free kinds share one rank above every unFIX rank", changed by the spec of this change and updated in its own commit, and "The measure and the fit follow the font › A font that fails to load leaves the board usable", which fails on this machine because the Caveat font is installed in `~/Library/Fonts` (`document.fonts.check` finds it whatever the page loads): unrelated to connectors, left as it is. `npm run test:desktop`: 225 passed, 6 skipped, two failures unrelated to connectors and reproduced alone ("A file that cannot be opened is reported in the language of the window", the language menu item leaves no language in the document; "macOS: the system names the development launch TimeToUnfix", the system name of the launch is empty on this machine).

