# Design

## Context

`edit-bezier-connectors` (archived under `openspec/changes/archive/2026-12-22-edit-bezier-connectors/`) made the curve route editable: `Connector.path` (`ManualPath`) in `board-model`, `connectors::route_with_path` in `board-core`, the path gesture in `editor_connector_path.rs` (`PathDrag`, the Alt click and Alt Shift click on release, Escape, one history entry at release), `pathHandles` in the delta, the handles drawn by `scene.ts` (`data-part="path-knot"`, `"path-control"`, `"path-arm"`), Reset path (`ResetPath` input, `connector-reset-path` button), the route switch that drops the manual path, the `path-hint` reminder, and the carriage of knots by moves, copies and page duplication (`connectors_edit::moved`). The elbow route is still a pure function of its ends (`connectors::elbow`, best of a fixed list of orthogonal candidates). The server parses patches into `board_model` types and checks them in `crates/board-server/src/validate.rs` without reaching `board-core`. See `proposal.md` for the why; brief #354 and the decisions of #344 bind this change.

## Goals / Non-Goals

**Goals**

- One representation of an edited right-angle route shared by the core, the file, the clipboard, the patches, the server check and the page.
- Reuse, unchanged, the gesture rules of the curve: which press wins, the Alt click and Alt Shift click on release under the drag threshold, Escape, one undo step per completed gesture, Reset path, the route switch, the reminder, the pointer scope (pointer gestures and modifiers; a finger drags handles on a tablet; insertion and removal desktop only).
- Keep every segment horizontal or vertical after every gesture and every move of an attached shape.

**Non-Goals**

- Routing around other shapes, snapping points or segments to the grid or the guides, editing the straight route, touch gestures that insert or remove points, a context-menu entry for Reset path, an automatic re-route of a manual route when its shapes move far (Reset path gives the automatic route back).

## Decisions

### D1. The manual route is a list of absolute interior points

`Connector` gains `waypoints: Option<Vec<[f64; 2]>>`, written only when present: the interior points of the route, in document coordinates, start excluded and end excluded. The drawn route is `start, w1, …, wn, end`. Every pair of consecutive interior points lies on one horizontal or vertical line (within `SAME`); the first and last points are kept in line with their ends by the follow rule (D5). Points that lie in the middle of a straight run are allowed: they are the points the user inserted.

Why a new field and not a variant of `path`: `path` is the curve's relative control polygon read by a lenient deserializer and by every curve function; an untagged union would reach all of them and the generated TypeScript types. A separate optional field leaves the curve code as it is, and "Reset drops only the manual route data" is one `None` per field. Why absolute points and not offsets: an orthogonal route has no tangent handles to carry, and the follow rule moves one coordinate of one point when an end moves; absolute points make the orthogonality check (D1, D9) a pure check on the list, with no anchor geometry.

Reading is lenient as for `path`: any part that cannot be read, an empty list, or a list with two consecutive points on neither one horizontal nor one vertical line (within 1e-6, a constant of `board-model`) drops the whole field, in the deserializer of `board-model`, so the file, the clipboard and the server read the same lists. The normalisation on opening (in the core's open, with the existing connector clean-ups) drops `waypoints` on a route that is not `elbow`, then applies the follow rule; no step, no modified mark. Older builds ignore the field and draw the automatic route; a save from an older build drops it (documented loss, as for `path`). `route_with_path` reads `waypoints` only when the route is `elbow`.

### D2. The route of an elbow with waypoints

`connectors::route_with_path` takes the waypoints: for `Route::Elbow` with `Some(w)`, the route is `start, w…, end` after the follow rule; otherwise as today. Every other reader of the route (hit band, box, label fraction, arrowheads through the previous distinct point, the page's `connectorPath` polyline, the export) already reads a polyline of any length, so "An edited right-angle route is the line of the connector everywhere" holds by construction. The automatic route and its parity fixtures are untouched.

### D3. Gesture primitives in the core

A new `editor_connector_elbow.rs` holds the pure functions on a route of points, used by the gestures and tested natively:

- `shift_segment(route, i, d)`: moves segment `i` (points `i`, `i+1`) by `d` perpendicular to its axis. Each end of the segment that is an interior elbow (its other segment perpendicular) slides; an end that is an attached end of the connector gets a stub of `STUB` (20) along its direction and a new corner; a free end of the connector or an inserted point (its other segment parallel) gets a new corner where it is.
- `move_elbow(route, i, p)`: shifts both segments of elbow `i` so that it lands on `p`.
- `detour(route, i, p)`: for an inserted point `i` on a run from `q` to `n`, the route `q, (on the run at the level of p), p, (parallel to the run at the level of n), n`.
- `remove_point(route, i)`: joins the neighbours by one segment when aligned, else by the opposite corner of their rectangle.
- `ends_kept(route, start, end)`: the stub rule of an attached end whose first (or last) segment does not lie along its direction: a point at `STUB` along the direction, and the next point moved to its level.
- `simplified(before, after, keep)`: drops zero-length segments, points in the middle of a straight run and points where the route turns back, except `keep` (the dragged point), the ends, and the points that were already in the middle of a straight run in `before`. "Already in the middle of a run in `before`" is how an inserted point is told from an elbow, with no flag in the file.

A drag recomputes from the route at the press and the pointer at each move (no accumulation), so the route follows the pointer live and Escape restores `before`.

### D4. Gestures, hit order and handles

The path gesture of `editor_connector_path.rs` gains the targets `Point(i)` and `Segment(i)` for an elbow; `PathDrag` keeps `before`, the threshold, `remove` (Alt Shift) and one history entry at release, so Escape, the press without a move and the undo rules are the curve's. The hit order of a press on a single selected elbow is: end handle, point handle, the field of the label, segment handle (each handle within 7 screen pixels), then the line and the shapes. The label wins over the segment handle because the default label (fraction 0.5) of the automatic elbow sits on the middle of its middle segment: a segment handle whose middle lies in the cut of the label is drawn at the middle of the longer part of its segment left outside the cut (the part nearer the start on a tie), and not drawn when neither part is 12 screen pixels long. `pathHandles.segments` gives that place (the core already knows the field of the label: `label_field` in `editor_connector_label.rs`; the cut is that field grown by 4 document units). A press on a point or segment handle without a move changes nothing, so a double click there opens the label as a double click on the line does. The first drag or insertion on an automatic elbow creates `waypoints` from its automatic interior points. The magnet and the guides are not applied. `pathHandles` gains `segments: [{ index, x, y, horizontal }]` (empty for a curve); for an elbow, `knots` lists every interior point and `controls` is empty. `scene.ts` draws the points with the knot style (`data-part="path-knot"`) and the segments as a bar of 12 by 4 screen pixels along the segment, blue with a white outline (`data-part="path-segment"`, `data-index`), in the end-handle layer, so they never reach an export.

### D5. Attachments and moves

The follow rule: whenever an end of an elbow holding waypoints moves (its shape moved, resized or turned; its end handle dragged to another anchor; an undo; on opening), the point next to it takes the end's coordinate across the axis of the first (last) segment; when the end is attached and its direction no longer lies along that axis, `ends_kept` adds the stub. The move of a selection that moves a connector, and of two attached shapes by the same offset in one move (a Base carrying its members), translates every waypoint, as the knots of a curve (bezier D6). A manual route left with no interior point is dropped.

### D6. Insertion and removal (Alt rules)

In the release under the threshold of a press with Alt on the line of the single selected elbow, the point is the projection of the press on the nearest segment (within the hit band); an insertion that would land within `SAME` of an existing point does nothing. Alt Shift on a point handle removes it with `remove_point`, `ends_kept` and `simplified`. The Alt drag on a connector already moves it (bezier D5); the `board-interaction` text only names the elbow.

### D7. Reset path and the route switch

`ResetPath` drops `waypoints` as it drops `path`; the route switch drops both when the route changes and changes nothing when it is the same. The style bar reads `hasPath` from the selected shapes: true when `path` or `waypoints` is held. No new words: the button, its name and the reminder (`connectorPath.hint`) are reused as they are.

### D8. File, clipboard, pages

The codec writes through `serde`: `board-file` and `board-io` need tests only. The clipboard text holds the `connector` field; paste, duplicate, Alt drag of other shapes and page duplication go through `connectors_edit::moved`, which gains the translation of waypoints.

### D9. Server

A `Put` carries the whole `Shape`, so `waypoints` travels as soon as `Connector` holds it and its lenient reading drops an unreadable value. `validate.rs` gains no rule and no error code: the lenient reading of D1 drops unreadable, empty and non-orthogonal waypoints while the server parses the patch, and the rest of the patch applies, exactly as an unreadable curve `path` (bezier D9, flag 12). The check does not reach the ends (the server cannot place anchors without `board-core`; the client's follow rule keeps them in line on reading). No new configuration limit: the size of a list is bounded by `max_message_bytes` and `max_shapes_per_document`, like a curve path (AGENTS.md: limits that exist are configured; this change adds none). A reader's board is read-only, which hides every handle.

### D10. HostAdapter and devices

No part of this change goes through the `HostAdapter`: no file dialog, clipboard path or native menu is involved, and Option is a normal modifier in Electron. On a tablet a finger drags points and segments (the gateway already turns one finger on a handle into a primary pointer); insertion and removal need a modifier and stay desktop only; the reminder is desktop only. A phone is view only.

## Owner flags

Choices made beyond the brief (issue #354, with the decisions of #344), for the owner to confirm or overturn at review:

1. **A new field `waypoints`** (absolute interior points) beside `path`, rather than one `path` for both routes (D1).
2. **Segment handles** at the middle of each segment; a press elsewhere on the line still moves the connector (D4). Dragging anywhere on a segment would have broken "Moving a connector moves its free ends only". Existing tests that pressed a selected elbow on a handle's place are moved along the line (tasks 4.2), never weakened.
3. **Hit order**: end handle, point, label, segment handle, each handle within 7 screen pixels (D4). The label wins over the segment handle, which is drawn beside the label's cut when the label covers the middle of its segment (added at review: the default label sits on the middle segment of the automatic elbow). A double click on a handle opens the label.
4. **The stub of an attached end is 20 document units**, the stub of the automatic elbow route; a free end and an inserted point turn where they are (D3).
5. **The detour of an inserted point**: the run before it is kept up to the pointer's level, the run after it is moved parallel up to the next point's level (D3); the part of the line after the point moves, not the part before it.
6. **Removal flips to the opposite corner** when the neighbours are not aligned (D3), then simplifies; an elbow next to an attached end keeps the end's direction by the stub rule.
7. **Inserted points are told by geometry** (a point already in the middle of a straight run before the gesture), with no flag in the file (D3); a point that the user moved becomes an elbow and may be simplified away by a later gesture if it ends in a straight run.
8. **The point next to a moved end slides** and the other points stay; the route may turn back on itself if a shape is moved past its points (Reset path gives the automatic route back) (D5).
9. **The automatic elbow shows its elbows and segments**; the first drag or insertion creates the manual route (D4).
10. **Server** (changed at review, aligned with the curve's rule of `edit-bezier-connectors`): an unreadable, empty or non-orthogonal list is dropped by the lenient reading of `board-model` and the rest of the patch applies, in the file and on the server alike; no `bad-route` error, no `sync-server` delta, no new configuration limit (D9). The proposer had the server refuse a non-orthogonal patch whole; a drop keeps one rule for both routes and for every reader.
11. **No magnet and no guides** on points and segments (D4), as for the curve.
12. **File**: format version unchanged; an older build draws the automatic route and its save drops the waypoints (D1).
13. **Scenario name kept** (review): "An elbow or a straight connector shows no path handle" keeps its name, its text now saying that "path handle" there means the handles of a curve (control handles and arms) and that the elbow shows only its point and segment handles. `openspec validate` refuses a renamed scenario in a MODIFIED requirement and a REMOVED plus ADDED of the same requirement; renaming the whole requirement would rename its seven curve tests. The owner may ask for the requirement rename instead.

14. **An Alt click on a segment handle inserts a point** (apply, Part A): the scenario "An edited right-angle route is written with its waypoints" of `document-file` Alt-clicks (330, 250), the middle of the middle segment of the automatic route, where its segment handle is drawn, and expects the point (330, 250); the requirement "An Alt click on a segment of a right-angle connector inserts a point" says that a press on a segment handle inserts nothing. The apply follows the scenario: an Alt press on a segment handle released under the threshold inserts the point at the press, as an Alt click on the line does; an Alt press on a point handle, an end handle or the label still inserts nothing. The owner may ask for the other reading (then the scenario needs another point).
15. **The stub rule on a removal handles a first (last) segment that runs across the direction of its attached end only** (apply, Part A): a segment along the axis but against the direction (the route turning back into the shape) is left as it is.
16. **4.2, the presses moved off the handles** (apply, Part A): `crates/board-core/tests/connectors.rs` `the_band_does_not_follow_the_zoom` and `e2e/board-interaction.spec.ts` "The band does not follow the zoom" clicked 3 and 7 screen pixels from the middle of a selected straight elbow, now its segment handle (hit within 7 screen pixels); their clicks moved 50 document units along the line.
17. **The follow rule lives in the settle of a connector, not in `route_with_path`** (apply, Part B): it needs the route as it was last drawn, which `route_with_path` does not see. The settle reads the ends of the stored route (`points`, or the stored ends when it holds none), slides the point next to each end across the axis of the segment that joined them, adds the stub of `ends_kept`, and writes the followed points back as `waypoints`; `route_with_path` draws them unchanged. A drag of an end handle follows from the route at the press at each move, so passing over other anchors leaves no stub behind.
18. **Stale ends in a file** (apply, Part B): when the stored end is not in line with its neighbouring point (a file written by a test or another tool), a point already in line with the end's new place stays; otherwise the axis is the one across the next segment, else the direction of the end.
19. **The settle keeps waypoints on an elbow only** (apply, Part B): a connector whose route is not `elbow` loses its waypoints at the next settle, so the route switch drops them through the settle as well as by its explicit rule (D7); the tests of 7.1–7.3 and 8.1–8.3 that already held after section 6 were committed as guards, each saying so.

## Risks / Trade-offs

- [Existing tests press the middle of a selected elbow line to move it] → the middle of a segment is now a segment handle. Any such test is rewritten under a Red task to press away from the handles, never deleted; the scenarios of "Moving a connector moves its free ends only" press an unselected connector, which shows no handle.
- [The scenario "An elbow or a straight connector shows no path handle" now says the elbow shows points] → its Rust and e2e tests are rewritten under the test-only task 3.0 before the handles are drawn; the name stays (flag 13).
- [The follow rule may produce a route that turns back after a large move] → accepted (flag 8); covered by Reset path.
- [Replay fixtures] → no fixture is re-recorded: a connector without waypoints writes none and routes as before; the new gestures are covered by native tests in `crates/board-core/tests/connector_orthogonal.rs`. `fixtures/connectors.json` holds two elbow connectors (`k1`, `k3`) and presses near them: if a recorded press now lands on a point or segment handle of a selected elbow and the replay changes, the apply step stops and reports (fixtures are regenerated only on purpose, AGENTS.md), it never re-records.
- [The server and the file disagree on a list] → one lenient deserializer in `board-model` read by both.

## Migration Plan

No migration: `waypoints` is optional, absent from every existing file, and the format version stays. Rollback: older builds ignore the field and draw the automatic route; a file they save loses the manual route (flag 12). The core gains no clock and no random source.
