# Proposal

## Why

A workshop board often needs a line from one element to another: a dependency to discuss, a flow between two teams, a note pointing at a Crew. The unFIX norm draws no arrows (V9, `unfix/02-lire-le-schema.md`): relations are read from position and overlap. The owner decided on 2026-11-04 (issue #143) to offer connectors anyway, as a **free annotation layer outside the norm**, assumed by the owner and shown with no warning. The work is split in four changes: this one gives the connector its model, its drawing and its behavior in the core, with no handle to draw it yet (tests create connectors by seeding a document or opening a file); `connectors-draw` adds the handles and the gesture, `connector-style` the heads, the colors and the curve, `connector-label` the text. The free stack (`stacking-order`), the free shapes (`shapes-core`, `shape-style`) and the pages (`pages-model`) it builds on are in place.

## What Changes

- **A new kind, `connector`**, one row of the table of definitions (data only): a free element of the free stack (rank 100), drawn above every unFIX element and reordered with the four Arrange commands; never contained and containing nothing; no shadow, no rotation, no resize handle, no text, not in the legend, not in the palette. New data in the table: a role that is hit on its line (`HitArea::Line`), a `Primitive::Connector`, a `Family::Connector`, and a `connectable` flag on every row.
- **Connectable elements** (the flag): the Bases, the Turfs, the Crews, the Forums, the four free shapes, the images, the Post-its, the free texts and the cards. Not the avatars, the stars, the lifecycle badges, the Teaming Options, the legend, nor a connector.
- **Two ends**, each **free** (a point of the page) or **attached** to a connectable element of the same page at an **anchor**: the middle of the top, right, bottom or left side of its box, turned with the element; the triangle's anchors are its apex, the middle of its base and the middles of its two slanted sides. A connector with two free ends is allowed.
- **Two routes**, a field `route`: `elbow` (default: orthogonal segments that leave each anchor perpendicular to its side and meet in the middle, a Z, an S, an L or a U, never crossing its own source or target, with no avoidance of other elements) and `straight` (one segment). The route is a pure, deterministic function of the core, covered by `cargo test` on many placements.
- **Default look**: black, 2 document units wide, solid, no arrowhead, read from the stroke fields a free shape already has (`stroke`, `strokeWidth`, `dash`) so that `connector-style` only adds controls.
- **Following**: when an element moves, is resized or turned — by a drag, the arrow keys, a composition command, a container that carries it, a resize of its Base that scales it, its text that grows it — the connectors attached to it are re-routed **live**, in the same delta and in the same undo step. A free end stays where it is. Moving a connector moves its free ends only; its attached ends stay on their elements.
- **Deletion**: deleting an element deletes the connectors attached to it, in the same undo step; a connector can be deleted alone.
- **Selection**: a click on the line (a band of 8 screen pixels) selects it; a rectangle or a lasso takes a connector only when it holds **both** ends. A selected connector shows a handle on each end (for `connectors-draw`), no box handle and no rotation handle. A connector is part of groups like any shape.
- **Copies**: copy, cut, paste, duplicate and Alt-drag copy a selected connector; an end attached to an element also copied stays attached to the copy, an end attached to an element left out becomes a free end at its position. Across pages the same rule holds. A page duplicate keeps every attachment, on the copies.
- **File**: a connector is saved and opened with its ends, anchors and route (an optional `connector` field of the shape, the format version unchanged); an attachment to a missing element, to an element of another page or to a kind that is not connectable opens as a free end at its last position, never as an error.
- **Export**: SVG and PNG draw the connectors in their stack position, with no shadow.
- **Fluidity**: the 8 ms p95 budget holds with 50 connectors on the baseline document (a new fluidity case), and a recorded session with connectors replays natively.

## Capabilities

### New Capabilities

- `connectors`: the connector kind, its ends and anchors, the connectable elements, the two routes and the elbow rules, its default look, how it follows its elements, how it moves, its handles, its undo steps, the recorded replay and the fluidity.

### Modified Capabilities

- `shape-definitions`: "Every kind has a definition" (50 kinds, 18 hidden, the connector: a free element hit on its line, never contained, no shadow, not turned, not in the legend; the `connectable` flag).
- `stacking-order`: "The free elements form one stack above every unFIX element" (the connector is a free element); added "A connector takes its place in the free stack by its line".
- `shape-lifecycle`: added "Deleting an element deletes the connectors attached to it".
- `groups`: added "A connector is grouped like any shape".
- `clipboard`: added "A copied connector keeps the attachments it can".
- `selection-composition`: added "The composition commands leave the connectors aside".
- `document-file`: added "A connector travels in the file".
- `export`: added "The connectors are in the file".
- `legend`: added "The legend does not list the connectors".
- `rotation`: added "A connector follows a turned element".
- `pages`: added "A connector belongs to the page of its elements".
- `board-interaction`: added "A connector is selected by its line or by both of its ends". Not in the list of the brief: "Selecting with a rectangle" and "Selecting with a lasso" say that any shape whose surface the region touches is taken, which the brief replaces for a connector (design D15).
- `shape-shadows`: added "A connector casts no shadow". Not in the list of the brief: "Every element casts the same soft shadow" says a kind added later casts it unless its definition says otherwise (design D15).
- `i18n`: added "The connector is named in both languages". Not in the list of the brief: every kind has a name shown as the tooltip and the accessible name of its shapes (design D15).

## Impact

- Model (`crates/board-model`): the `connector` row; `HitArea::Line`, `Primitive::Connector`, `Family::Connector`, `ShapeDef.connectable`; a `Connector { from, to, route, points }` with `End { x, y, shape, anchor }`, `Anchor` and `Route` enums, as an optional `connector` field of `Shape`, with tolerant readers; a page invariant (an attachment names a shape of the same page).
- Codec (`crates/board-file`): the field written only on a connector; the clipboard fragment carries it.
- Core (`crates/board-core`): a new pure module `connectors.rs` (anchors, directions, the two routes, the box of a route, the hit band, the end test of a region) and `editor_connectors.rs` (re-routing after every input that changes an attached element, the cascade of a deletion, the remapping of ends in copies and page duplicates, the normalisation of ends on open); hooks in the move, resize, rotate, composition, nudge, delete, clipboard, duplicate, page duplicate and open paths; the hit test, the rectangle and the lasso; the stacking overlap of a line.
- Page: the drawing of a connector (`src/app/board/connector.ts`, a pure function from points to a path, used by `figure.ts` and the scene), the end handles of a selected connector, no box handles; the names in `src/i18n/en.ts` and `fr.ts`.
- Tests: `cargo test` (route placements, anchors, following, deletion, copies, codec, replay), Vitest (path of a connector, dictionaries), Playwright (a new `e2e/connectors.spec.ts` and the scenarios of the modified specs in their files), a fluidity case, a recorded parity fixture `connectors.json`. The gate runs with `--desktop` (every move, resize and rotate gesture now re-routes connectors).
- No `HostAdapter`, IPC, preload or menu change; no new dependency; the format version stays as it is.
- Docs: decision record `docs/decisions/0074-connectors-model.md` (next free number) and its row, which records that connectors are outside the unFIX norm (V9) by the owner's choice.
