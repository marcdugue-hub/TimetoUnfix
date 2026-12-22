# Design

## Context

A curve connector is today a pure function of its ends: `connectors::route` in `board-core` returns four points (start, two control points, end), and `curve_point`, `line_points`, `point_at`, `fraction_of` and `route_bounds` read exactly four points. The page draws it in `src/app/board/connector.ts` (`connectorPath`, one `C`) and `arrowheads.ts` (`headDirections`), and the end handles in `scene.ts`. The Alt drag that duplicates is decided in `editor.rs` (the press with `mods.alt` on a target). The `Connector` of `board-model` holds `from`, `to`, `route`, `points` (never trusted on reading), the heads and `labelAt`; the server applies patches with `board_model::patch::apply` and never reaches `board-core`. See `proposal.md` for the why.

## Goals / Non-Goals

**Goals**

- One representation of an edited curve, shared by the core, the file, the clipboard, the patches and the page.
- Gesture rules (which press wins, what Alt and Alt Shift do, the reminder, the undo steps) written so that the orthogonal path editing can reuse them for the elbow route.

**Non-Goals**

- Sharp (corner) joins, editing the elbow or the straight route, snapping knots to the grid or the guides, touch gestures that insert or remove knots, a context-menu entry for Reset path.

## Decisions

### D1. The manual path is relative and optional

`Connector` gains `path: Option<ManualPath>`, written only when present:

```
path: { start: [dx, dy], end: [dx, dy], knots: [{ x, y, in: [dx, dy], out: [dx, dy] }] }
```

`start` and `end` are the offsets of the end control handles from their ends, in document axes; each knot holds its absolute point and the offsets of its two handles from it. The route of an edited curve is then the 3n+1 points `start, start+s, k1+in1, k1, k1+out1, …, end+e, end` (n = knots + 1 segments), which is what `points` holds in the file.

Why relative: a knot drag carries its handles for free; an attached end carries its end handle when its shape moves (spec "An edited curve keeps its attachments as its shapes move") without the core tracking anything; copy, paste and page duplication only translate the knots. Alternatives considered: storing the whole absolute control polygon (every attachment move would have to rewrite the end handles and could not tell which points are knots), and offsets in the frame of the anchor (the handle would turn with the shape, but a detach or a re-attachment would need a frame conversion; kept out for simplicity, Reset path gives the automatic curve back).

A Tsify type regenerates the page and agent schema types. `serde` reads `path` leniently: any field that cannot be read drops the whole path (automatic curve, no step, not modified), and the normalisation on opening drops a `path` on a route that is not `curve`. A knot whose handles are not opposite is kept as written (agents may write files); the next drag of one of its handles makes the other opposite. Older builds ignore the unknown field (`Connector` has no `deny_unknown_fields`) and recompute `points`, so they draw the automatic curve; a save from an older build drops the `path` (documented loss, the manual shape only, the connector and its attachments are kept). `connectors::route` reads the path only when the route is `curve`, so a path that reaches a straight or elbow connector by a patch is ignored by the drawing before any normalisation.

### D2. The geometry is a chain of cubic segments in the core

`connectors::route` takes the optional path: with a path, the curve is the chain of D1; without, the automatic curve as today. `curve_point`, `line_points` (each segment flattened at `CURVE_SEGMENTS`), `point_at`, `fraction_of` and `route_bounds` (union of the exact box of each segment) read `points` as overlapping groups of four (`[0..4]`, `[3..7]`, …). The page's `connectorPath` writes one `C` per segment and `headDirections` takes the tangent from the first and the last control point (falling back to the next distinct point when a handle lies on its end, as today). The label, the hit band, the box, the heads and the export all read the same points, so the spec "An edited curve is the line of the connector everywhere" holds by construction.

### D3. Insertion splits exactly, removal merges

An Alt click finds the nearest point of the flattened line (within the hit band), maps it to a segment and a parameter (refined by a few Newton or bisection steps on the segment), and splits that segment with de Casteljau: the drawn curve is unchanged within floating error, and the new knot is smooth (its handles are collinear by construction). Removal replaces the two segments that meet at the knot by one cubic from the previous knot through its `out` handle and the next knot's `in` handle (or the end handles). No least-squares fit: simple, predictable, and reversible by undo.

### D4. Gestures, hit order and smooth joins in the core

The core decides every press, as for the end handles (`editor_connect.rs`). A new `editor_connector_path.rs` holds the path gesture (`PathDrag { id, target: Knot(i) | Control(i), before }`) and the Alt click. The hit order of a press on a selected curve connector is: end handle, knot, control handle (all within 7 screen pixels), then the line, the label and the shapes. A drag of a control handle of an interior knot sets the opposite handle to the opposite direction at its own length (smooth join). The first drag of a control handle of an automatic curve creates the path from the four automatic points. The magnet and the guides are not applied to path points. Escape restores `before` and records nothing; a press without a move records nothing. The delta lists the path handles (`pathHandles`: knots and controls with their route index and document point) only for a single, unlocked, editable curve, and not while the label is open or another gesture runs; the page draws them in `scene.ts` (`data-part="path-knot"`, `"path-control"`, `"path-arm"`, `data-index`), in screen pixels, in the same layer as the end handles, so they never reach an export.

### D5. Alt on a connector no longer duplicates

In the press of `editor.rs`, a target that is a connector skips the Alt duplicate and falls through to the press without Alt; on release under the drag threshold, an Alt click (Alt without Shift) on the line of the single selected curve inserts a knot, and an Alt Shift click on a knot removes it. An Alt drag that starts on another shape duplicates the selection as before, connectors included (clipboard unchanged).

### D6. Moves carry the knots when the connector moves

The move of a selection already moves the free ends of a moved connector; the same offset is applied to its knots (their handle offsets are relative). A connector that is not in the moved set but whose two attached shapes are moved by the same offset in the same move (a Base carrying its members) gets the same offset on its knots. Any other change of an attached shape recomputes the route from the new end point and the unchanged offsets, so only the end and its handle move.

### D7. Reset path and the route switch are commands of the connector style

`editor_connector_style.rs` gains `reset_path` (drops `path` on every selected connector that holds one, one step) and the route choice drops `path` when the chosen route differs; choosing the route a connector already holds leaves its path and adds no step (the existing "same value adds no step" rule). The style bar shows the Reset path button (Lucide `rotate-ccw` glyph, `data-testid="connector-reset-path"`, before the lock button) when the delta says a selected connector holds a path. The label keeps `labelAt`.

### D8. The reminder is a page overlay

`BoardPage.tsx` shows `path-hint`, centred at the bottom of the board area, `pointer-events: none`, outside the SVG of the scene (never exported), when the delta lists path handles and the device class is `desktop`. Its text is `connectorPath.hint` in `en.ts` and `fr.ts` with an `{alt}` placeholder filled with `Option` on macOS and `Alt` elsewhere (the platform the help dialog already reads).

### D9. Travel: file, clipboard, pages, server

The codec writes the shape through `serde`, so `board-file` and `board-io` need no code, only tests. The clipboard text holds the `connector` field; the paste and duplicate translate the knots with the ends. Page duplication copies shapes with new ids and needs no change beyond a test. The server parses every patch into `board_model` types: a `Put` carries the whole `Shape`, so the `path` travels as soon as `Connector` holds it, and is read leniently (an unreadable path is dropped, the patch is accepted). Until then the server drops the unknown field when it parses and stores the patch, so its Rust tests (`crates/board-server/tests/relay.rs`, through `serde_json::Value`) are Red before D1 is implemented. `validate.rs` gets no new rule: the size of a path is bounded by `max_message_bytes` and by `max_shapes` like any shape field. A reader's board is read-only, which already hides every handle. No part of this change goes through the `HostAdapter`: no file dialog, clipboard path or native menu is involved, and Option is a normal modifier in Electron.

### D10. Tablet

The path handles are drawn on a tablet too and a finger drag on a knot or a handle moves it (the gateway already turns one finger on a shape into a primary pointer). Insertion and removal need a modifier, so they are desktop only in this change; the reminder is not shown on a tablet or a phone. A phone is view only.

## Owner flags

Choices made beyond the brief (issue #344), for the owner to confirm or overturn at review:

1. **Relative offsets in document axes** (D1): an end control handle keeps its offset when its shape is turned or the end re-attached to another side, so the curve may look odd until Reset path; a frame relative to the anchor was rejected for simplicity.
2. **Removal merges without a fit** (D3): removing a knot keeps the two outer handles, so the curve changes visibly; no least-squares fit.
3. **Hit order and radius** (D4): end handle, then knot, then control handle, each within 7 screen pixels.
4. **No magnet and no guides** on knots and control handles (D4).
5. **The automatic curve shows its two control handles** and the first drag of one creates the manual path (D4).
6. **An Alt click on an unselected connector only selects it**; insertion needs the connector already selected (spec).
7. **Knots follow a Base** when both attached shapes move by the same offset in one move (D6); any other move of one end keeps the knots.
8. **Reset path** is an icon-only button of the connector style bar (Lucide `rotate-ccw`), applies to every selected connector holding a path, and has no context-menu entry (D7).
9. **Reminder wording** (D8): "Alt-click the line: add a point · Alt-Shift-click a point: remove it" (Option on macOS); French "Alt-clic sur la ligne : ajouter un point · Alt-Maj-clic sur un point : le retirer" (Option on macOS); desktop device class only.
10. **Tablet** (D10): a finger drags knots and handles; insertion and removal stay desktop only.
11. **File** (D1): format version unchanged; an unreadable path or a path on a non-curve route is dropped silently on opening; an older build draws the automatic curve and its save drops the path.
12. **Server** (D9): no new validation rule; an unreadable path in a patch is dropped, the patch accepted.

## Choices made during the apply (Part A)

Settled by the apply agent where the design left them open; for the owner to confirm at review:

- **The route function**: `connectors::route` is unchanged; `route_with_path` adds the manual path and falls back to it, so the parity fixtures and every other caller keep their route.
- **`headDirections` is unchanged**: on the 3n+1 points of an edited curve the rule of the polyline, the previous distinct point, already is the last control handle (and the previous distinct point when the handle lies on its end).
- **The delta** lists `pathHandles` as `{ id, knots: [{ index, x, y }], controls: [{ index, x, y, knotX, knotY }] }`, absent when none; the page draws the arm of a control handle to `knotX, knotY`.
- **The handles stay drawn during a path drag** (they follow the knot); they hide during every other gesture, as the design says.
- **Sizes**: a knot is a white square of 9 screen pixels with a blue outline of 1.5, a control handle a blue disc of radius 4 with a white ring of 1, an arm a blue line of 1 pixel.
- **Alt and Shift on a connector**: an Alt press on a connector is the plain press, Shift included (no additive rectangle), so that an Alt Shift click on the line changes nothing and keeps the selection.
- **The nearest parameter of an insertion**: the best of 64 steps per segment refined by a golden section search; an insertion that would land within 1e-6 of a knot or an end does nothing (a press there hits the knot or the end handle first anyway).
- **Tests**: the `Connector` literals of the existing tests take the fields they do not name from a connector read from JSON (one test commit before the apply), so that adding `path` needed no test change in an implementation commit.

## Choices made during the apply (Part B)

Settled by the apply agent where the design left them open; for the owner to confirm at review:

- **Carried curves** (D6): a move carries an edited curve outside the moved set only when both its ends are attached to moved shapes and it holds a path; it is kept apart from the moved shapes, so it changes neither the guides nor the magnet of the move, and it belongs to the step of the move (undo gives the knots back). An automatic curve needs nothing: its route follows its ends.
- **Reset path is its own input** (`ResetPath`), not a value of `ConnectorStyleChange`, so that the command language of the agents and its schema are unchanged.
- **`hasPath` is computed by the page** from the selected shapes (`connectorStyleValues`, set only when true), not sent by the core: the style bar already reads its values from the shapes.
- **The button** sits after the path palette, before the divider of the lock button; its glyph `assets/pictos/ui-reset-path.svg` is `rotate-ccw` copied from `lucide-static` 1.55.0 (the version of the other Lucide glyphs), listed in `assets/pictos/README.md`.
- **The reminder** is a white pill with a grey border, 12 px text, 16 px above the bottom of the board area, centred on it; the page reads `delta.pathHandles` through a `pathHandles` flag of its UI state.
- **Section 9 needed no implementation**: the copies go through `connectors_edit::moved`, which carries the knots since task 6.3, a page duplicate copies the connector field, and the patch of a path gesture holds the whole connector. Its tests are committed as regression tests and say so.
- **Tests**: the reminder tests of the other system are skipped with a reason (the Mac runs the Option texts, CI on Linux the Alt texts; `path-hint.test.ts` checks all four texts everywhere). The online test places its curve with a paste, a real gesture, since a seed sends no patch.

## Risks / Trade-offs

- [Every reader of a curve assumed four points] → Grep `Route::Curve`, `route === 'curve'` and `points.length === 4` in the core, the page and the export; the Red tasks cover heads, label, box, hit and export on an edited curve.
- [An end handle with a fixed document offset looks wrong after the shape is turned or the end is re-attached to another side] → Accepted (D1); Reset path gives the automatic curve back.
- [The press order changes near the ends] → The end handle still wins; a regression guard keeps "A press on an end handle over an element drags the end".
- [Removing Alt duplication of connectors breaks tests that Alt-drag a connector] → Only scenarios that press on a rectangle are kept as they are; any test that pressed a connector is rewritten under a Red task, never deleted.
- [Replay fixtures] → No fixture is re-recorded; the new gestures are covered by native tests in `crates/board-core/tests/connector_path.rs`.

## Migration Plan

No migration: `path` is optional, absent from every existing file, and the format version stays. Rollback: older builds ignore the field and draw the automatic curve; a file they save loses the manual path (owner flag 11). The parity fixtures (`crates/board-core/tests/fixtures`) hold no curve connector and no Alt press on a connector, and a connector without a path writes no `path`, so they replay unchanged; the core gains no clock and no random source (insertion is a deterministic split).
