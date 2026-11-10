# Design

## Context

- See `proposal.md` for the owner's decisions (issue #144) and the scope; the requirements are in `specs/connectors/spec.md` and the deltas beside it.
- `connectors-model` (decision 0074) is in place: the `connector` kind (a free element, `HitArea::Line`, `connectable` flag on every row), `Connector { from, to, route, points }` with `End { x, y, shape, anchor }`, the pure `crates/board-core/src/connectors.rs` (`anchor_point`, `anchor_direction`, `route`, `distance_to_polyline`), and `editor_connectors.rs` with `settle_connectors` run in `take_delta` after every input: the route is derived data, never a history operation. The page draws two end handles on each selected connector (`data-part="end-handle"`, discs of 5 screen pixels in a layer that takes no pointer event); a press on them is today a press on the line.
- **Pointer path** (`crates/board-core/src/editor.rs`, `pointer_down`): text box handles, then `press_on_rotate_handle` (`editor_rotate.rs`, hit 9 screen pixels), then `press_on_handle` (`editor_resize.rs`, `HANDLE_HIT` 6 screen pixels, square), then the modifiers and the hit of a shape. Gestures are states of `enum Gesture` (`Pointing`, `Translating`, `Resizing`, `Rotating`, `Drawing`, …); `pointer_move` and `pointer_up` dispatch on it; Escape restores the snapshot of the gesture.
- **Delta** (`delta.rs`): session view data the page draws without storing (`handles: bool`, `rotate: Option<RotateHandle>` with the centre computed by the core, `brush`, `guides`). The page draws the selection layer in `scene.ts` (`HANDLE_COLOR = '#2f80ed'`, the resize handles, the rotation handle with `data-x`, `data-y` in document units, the end handles).
- **Markers**: `membership::is_marker(shape)` tells a Base drawn as a marker; the small marker kinds (avatar, star, badge, teaming option) already have `connectable: false`.

## Goals / Non-Goals

**Goals:**

- One new gesture in the core, `Connecting`, that serves both drawing from a connection handle and moving an end, with the snap as a pure function, so that native replay and parity hold with no new `Input` variant.
- The page only draws what the delta says (the connection handles to show); every decision (hit, threshold, snap, creation, history) stays in the core.

**Non-Goals:**

- No keyboard drawing in this version: the board content is not exposed to screen readers (decision of the batch), so the connection handles and end handles are drawings hidden from assistive technology like the resize and rotation handles; every other control of the bar stays operable with the keyboard as before. A keyboard path would need a focusable model of the board, out of scope.
- No arrowheads, colors, curve or label (`connector-style`, `connector-label`); no route choice in the UI (a drawn connector is elbow).
- No highlight of the one handle the end will attach to beyond the live route itself (see D9); no handles on hover.
- No `HostAdapter`, IPC, preload or menu change (D12).

## Decisions

### D1. Where the connection handles are (pure, `connectors.rs`)

`handle_point(primitive, box, anchor, zoom) -> Pt` = `anchor_point(primitive, box, anchor)` + `(14 / zoom) · outward(box.rotation, anchor)`, where `outward` is the exact unit vector up, right, down or left turned by the angle (a new pure function beside `anchor_direction`, which keeps returning the nearest axis for the route). Constants `CONNECT_HANDLE_DISTANCE = 14.0`, `CONNECT_HANDLE_HIT = 7.0`, `SNAP_DISTANCE = 16.0`, all in screen pixels. The disc is 10 pixels wide (radius 5); a hit radius of 7 leaves a gap of 1 screen pixel with the hit square of the middle resize handle (6), so the two never compete on an upright shape; the order of D3 decides the rare overlaps (a tiny shape, a turned one).

Alternative: the handle on the anchor itself (rejected by the brief: it would sit on the middle resize handle, decision 0022).

### D2. Which shape shows them (`editor_connectors.rs` or a new `editor_connect.rs`)

`Editor::connection_source() -> Option<&Shape>`: exactly one selected shape, `definition.connectable`, `!is_marker`, gesture `Idle`, no tool armed, not open for editing (the same conditions as `handles` of the resize handles, minus `resize`). A selected group of two shapes holds two shapes, hence none; a shape reached inside a group is one shape, hence four. The legend and the connector are not connectable (data of `connectors-model`).

### D3. The press order

`pointer_down`: text box handles → rotation handle → resize handles → **end handles** of a selected connector (new, `press_on_end_handle`, within 7 screen pixels of the first or last point of a selected connector's route) → **connection handles** of `connection_source` (new, `press_on_connection_handle`, within 7 screen pixels of `handle_point`, the nearest of the four) → modifiers and shapes. Both new presses ignore the modifiers (as a press on a resize handle does) and set `Gesture::Connecting` in its pending state. The rotation handle wins over a connection handle (it is tried first), as it wins over the resize handles.

### D4. The gesture `Connecting`

```rust
struct Connecting {
    mode: ConnectMode,            // Draw { source: ShapeId, anchor: Anchor } | MoveEnd { id: ShapeId, end: Which }
    press_screen: Pt,
    started: bool,                // 4 screen pixels reached
    connector: Option<ShapeId>,   // the connector being drawn (Draw) or moved (MoveEnd)
    snapshot: Option<Shape>,      // MoveEnd: the connector at the press, for Escape and the history
    before: Vec<ShapeId>,         // the selection at the press
    targets: Vec<ShapeId>,        // the elements whose handles are lit, for the delta
}
```

- **Threshold**: `pointer_move` under 4 screen pixels from the press does nothing; at the first move past it, `Draw` creates the connector: a new id from the document counter, kind `connector`, `connector: Connector { from: End::attached(source, anchor), to: End::free(pointer), route: Elbow, points: [] }`, no style field, appended at the end of the paint order (top of the free stack, as `stacking-order` puts a created free element), no parent; `MoveEnd` takes the snapshot.
- **Every move** (from the first one past the threshold): compute the target (D5) and write the dragged end — attached `{ shape, anchor, x, y }` or free `{ x, y }` at `screen_to_doc(pointer)` — then mark the connector dirty; `settle_connectors` in `take_delta` routes it in the same input (the live route). No magnet, guide or clamp is called: the gesture never touches another shape.
- **Release**: under the threshold nothing happened (no step, selection kept). Otherwise the target of the release position is applied once more, then one history entry is pushed: `Op::Create` of the settled connector for `Draw`, `Op::Modify(snapshot → settled)` for `MoveEnd`, as the drawing of a free shape records its creation (`Gesture::Drawing`). `Draw` selects the new connector alone; `MoveEnd` keeps the selection. A `MoveEnd` whose end ends exactly where it was records nothing (the step compares after settling, as the move of `connectors-model` does).
- **Escape**: `Draw` removes the connector (never recorded) and restores `before`; `MoveEnd` restores the snapshot; the gesture becomes `Canceled`, so later moves and the release do nothing, as for every other gesture. The redo stack is untouched because nothing was pushed.

Alternative: a separate gesture for each mode (rejected: they share the threshold, the snap, the lit handles, Escape and the history shape; one state machine is less code and one set of tests).

### D5. The snap (pure, `connectors.rs`)

`snap(pointer: Pt, zoom, candidates: &[(ShapeId, Primitive, BoxSpec)], exclude: Option<(ShapeId, Anchor)>) -> Option<(ShapeId, Anchor)>`: for each candidate in the order given, each anchor in the order top, right, bottom, left, the distance from `pointer` to `handle_point`; keep the smallest within `16 / zoom` document units, the first one on a tie (strictly smaller wins). The editor passes the candidates **front to back** in the paint order, so a tie goes to the element drawn in front, then to the first anchor of top, right, bottom, left. `exclude` is the anchor held by the other end of the connector (spec "An end is not attached to the anchor of the other end"): for `Draw` the source anchor, for `MoveEnd` the attachment of the other end if any.

**Candidates** (`Editor::connect_targets(pointer)`): the shapes of the current page, front to back, that are `connectable`, not `is_marker`, not the dragged connector, and either hit at the pointer by the same test as a click (`Editor::hit` logic for one shape: the ellipse of a Base, the turned outline of a turned shape) or with one of their handles within 16 screen pixels of the pointer. These are also the lit elements of the delta. Cost: one pass over the shapes of the page per move (the baseline has 260 with the connectors), four distances each; the fluidity case of D11 measures it. If it breaks the budget, a coarse filter on the box grown by 30 screen pixels comes first.

### D6. The delta

A new session view field `connection_handles: Vec<ConnectionHandle { id: ShapeId, anchor: Anchor, x: f64, y: f64 }>` (document units, the centre of each disc): the four handles of `connection_source` when idle, the four handles of each lit element during `Connecting` after the threshold, empty otherwise (during any other gesture, with a tool armed, while a text is open). Never in the document, never recorded, not marked modified. `dragging` stays false during `Connecting` (the toolbar of a shape is hidden by the selection change anyway).

### D7. Drawing on the page (`scene.ts`)

A new layer of the selection overlay, above the shapes and beside the end handles, rebuilt only when its signature (handles + camera) changes, like `drawEndHandles`: per handle a `circle` with `r = 5`, `fill = HANDLE_COLOR` (`#2f80ed`, the one constant the toolbar and the resize handles use), `stroke = '#fff'`, `stroke-width = 1.5`, centred at the screen point of `(x, y)`; attributes `data-part="connection-handle"`, `data-shape`, `data-anchor`, `data-x`, `data-y` (document units, as the rotation handle carries them, so that tests read the drawing and never a pixel), `aria-hidden="true"`, and a transparent hit circle of radius 7 with `cursor: crosshair`. The presses still reach the core through the board's pointer listener (the core decides, D3). The export copies the shape groups only, so the overlay never reaches a file (a guard test, spec "The connection handles are not in an export"). No user text is added, so `src/i18n/` does not change.

### D8. End handles become active

The end handles keep their drawing (`connectors-model`); the core now hit-tests them (D3) instead of treating the press as a press on the line. They are drawn for every selected connector; a press on one of them moves that end and keeps the selection as it is. The page adds `cursor: move` on them (a transparent hit circle of radius 7 like D7).

### D9. Choices made where the brief is silent

- **Ring and hit**: "a thin white ring" is 1.5 screen pixels; the press radius is 7 screen pixels for both the connection handles and the end handles.
- **"Under the pointer"** (lit handles) reads as: the pointer is where a click would hit the element, or within the snap distance of one of its handles; the snap itself is to the nearest handle within 16 screen pixels, whatever lit it.
- **Same element**: allowed (brief), but the anchor the other end holds is excluded, since an end on the anchor of the other end would give a connector of no length; an end released there stays free at the pointer.
- **Ties**: front-most element, then top, right, bottom, left.
- **Selection after drawing**: the new connector alone, as a created shape is selected after its creation; its end handles show, the connection handles of the source go.
- **Several selected connectors**: their end handles are all active; a drag edits one end and keeps the selection.
- **Free end and the magnet**: no snap to the grid or the guides, as `connectors-model` decided for every end (Non-Goals there); no guide is drawn during the gesture.
- **Hidden element** (brief: "the handle of a hidden or deleted element disappears"): the board has no hide command; "hidden" reads as no longer shown as a connectable element on the current page: a Base reduced to a marker, the page left, the text opened, the element dragged. Each is a scenario.
- **Highlight of the target handle**: none beyond the live route attached on its anchor (the brief asks for the lighting of the handles under the pointer only).
- **Cursor**: crosshair over a connection handle, move over an end handle; not in the specs (not verifiable by a gesture), recorded here.

### D10. Specs changed, and specs left unchanged

The brief lists `connectors`, `board-interaction`, `shape-resize`, `rotation`, `selection-composition`. In `connectors`, five requirements are MODIFIED only to turn their forward references to this change into the rules it adds (the end handle press, the markers that are no target, detaching by the end handle, the palette sentence, the undo list); every scenario name is kept. Left unchanged: `undo-redo` (the steps are written in `connectors`, "Drawing a connector and moving an end are one undo step each", as `connectors-model` did), `stacking-order` (a created free element already goes on top), `base-marker` (the marker is excluded in `connectors`), `alignment-guides` and `grid-snap` (the free end is not snapped, written in `connectors`), `export` (the handles are not shapes), `i18n` (no new text), `board-core` (replay and fluidity are requirements of `connectors` that cite it).

### D11. Replay and fluidity

- **Replay**: no new `Input` variant; one new fixture `crates/board-core/tests/fixtures/connectors-draw.json`, recorded on purpose (`UPDATE_FIXTURES=1 npx playwright test e2e/replay-fixtures.spec.ts --project=chromium -g "connectors-draw"`) from the session of the spec, replayed by `crates/board-core/tests/replay.rs`. The existing fixtures hold no press on a connection handle: a press that used to hit a shape 14 pixels outside a selected connectable shape could now hit a handle, so every existing fixture is replayed unchanged first (task 2); if one diverges, it is the spec change and only that scenario is regenerated, with the diff explained in its commit.
- **Fluidity**: a new case in `e2e/fluidity.spec.ts`, `Drawing a connector keeps the board fluid › Drawing a connector across the baseline document`, on `connectorsBaseline()`: select a Crew bar of the dragged Base, press its right connection handle, 120 moves across the other Bases. Measured before (the existing connectors case, three runs) and after; the numbers go in the table below.

| Case (p95 move ms / p95 draw ms / median frame ms / idle ms) | Before | After |
|---|---|---|
| Free drag with connectors at baseline size | 1.2 / 0.5 / 16.7 / 16.7 | 1.2 / 0.5 / 16.7 / 16.7 |
| Drawing a connector across the baseline document (new) | – | 0.8 / 0.5 / 16.7 / 16.7 |

### D12. Shell and HostAdapter

Nothing goes through the `HostAdapter`: the gesture is pointer input handled by the core, drawn by the page; no IPC, preload, menu or Electron change, and the file format is unchanged. The gate runs with `--desktop` because a new gesture enters the pointer path shared by the two builds (selection, resize, rotation).

### D13. The decision record

During apply: `docs/decisions/0075-connectors-draw.md` (next free number): the connection handles (place, look, conditions), their separation from the resize handles (decision 0022) and the press order, the snap rule (16 screen pixels, nearest, ties, the excluded anchor), the gesture and its undo step, no keyboard drawing, the measured fluidity. Its row in `docs/decisions/README.md`. `unfix/` is not edited; connectors stay outside the norm (V9, `unfix/02-lire-le-schema.md`).

## Risks / Trade-offs

- [A press 14 pixels outside a selected shape now draws instead of selecting what lies there] → that is the brief ("a press on a connection handle wins over the element under it"); the zone is a disc of 7 pixels per side; the replay of every existing fixture (D11) and the full e2e suite show any test that pressed there.
- [Handles of a tiny shape overlap the rotation or resize handles] → the press order of D3 is fixed and tested (rotation, then resize, then connection).
- [Lighting and snapping scan the page at each move] → one pass, four distances per shape; the fluidity case guards it.
- [An end edit that lands where it was] → records nothing (compared after settling).
- [Existing tests that press near a selected shape] → if one changes because of this spec, it is edited with the same intention and the commit says why; none is skipped or weakened.

## Migration Plan

No data migration: the file format and the model do not change; a connector drawn here is the connector of `connectors-model`. Rollback is a revert of the change; documents keep opening.

## Choices made during apply

- **Fluidity before** (task 1.1, `TTUFX_PORT=5191 npx playwright test e2e/fluidity.spec.ts --project=chromium-fluidity --no-deps -g "Free drag with connectors"`, three runs, p95 move / p95 draw / median frame / idle frame in ms): 1.3 / 0.5 / 16.7 / 16.7; 1.2 / 0.5 / 16.7 / 16.7; 1.2 / 0.5 / 16.7 / 16.7. Medians in the table of D11.
- **Fluidity after** (task 9.1, the whole `e2e/fluidity.spec.ts` three times on port 5191, 10 cases passed each time). Free drag with connectors: 1.3 / 0.5 / 16.7 / 16.7; 1.1 / 0.5 / 16.7 / 16.7; 1.2 / 0.5 / 16.7 / 16.7. Drawing a connector: 0.8 / 0.5 / 16.7 / 16.7 three times. Every other case within its earlier numbers (free drag 0.7, drag against an obstacle 3.7 to 4.3, resize with text 2.2). No box filter was needed in `connect_targets`.
- **Where the helper lives**: `readConnectionHandles` and the other connector helpers of the tests (`connectionHandlePoints`, `connectionPoint`, `connectorIds`, `attachmentOf`, `drawFrom`) are in a new `e2e/helpers/connect.ts`, re-exported by `e2e/helpers/index.ts`, rather than in `editor.ts`, to keep the change in one file.
- **Drawn width of a handle**: the drawn box of a handle is 11.5 screen pixels (the disc of 10 and its ring of 1.5 centred on its edge, D7); the test of the zoom checks the disc by its radius and the drawn box at 11.5 at 200 %.
- **The small markers in the tests**: a Base of 64 by 64 (`base`), `avatarSmiling`, `starMaintenance`, `lifecycleBadge`, `teamSteady`; the connectable kinds: `baseStronglyAligned`, `turfTeamOfTeams`, `crewBar`, `forumProduct`, the four free shapes, `image`, `postIt`, `text`, `card`.
- **Two clicks are not a double click**: the scenarios that click a shape twice ("A shape reached inside a group shows its handles", "Two selected elements show no connection handle", the reselection of A before each drawing) space the clicks by more than the double click delay, since a double click opens the text and hides the handles.
- **Candidates of the snap**: the click test of a target is the turned outline of the shape with the hit margin of 3 screen pixels (`point_in_convex` or `distance_to_outline`), the shape seen whole whatever its hit area; a connector and a marker are never candidates.
- **End handles**: the core hit-tests them (D3, D8); the page keeps drawing them in a layer that takes no pointer event, and no `move` cursor was added (not verifiable by a gesture, D9): the presses reach the core through the board listener.
- **Release position**: the release of a gesture carries no position in the core (`pointer_up`), so the end stays where the last move put it, which the spec asks ("as the last position of the pointer gives it").
- **Fluidity case**: the Crew bar is chosen as the first bar of Base D that a click at its centre selects (a connector of the baseline crosses some bars at their middle).

- **The whole suites** (task 10.1, 11.2): `npm run test:e2e` 3513 passed, 3 failed: "Only the kinds that carry text open for editing" (`shape-definitions`), changed by this spec (its double click on the free text landed 4 pixels from the bottom connection handle of the Post-it selected before; moved to (650, 510), same intention, commit 0ee48bd); "The dialog scrolls in a short window" (`unfix-cards`), passed when run again (flaky); "A font that fails to load leaves the board usable" (`text-style`), environmental: Caveat is installed in `~/Library/Fonts` of this Mac, so `document.fonts.check` is true whatever the route abort. `npm run test:desktop`: 225 passed, 2 failed: "A missing file is reported in the language of the window" passed when run again (flaky); "macOS: the system names the development launch TimeToUnfix" reads the name of the process with `lsappinfo`, which the agent session does not give (environmental; this change touches nothing under `electron/`, `scripts/` or `e2e-desktop/`).
