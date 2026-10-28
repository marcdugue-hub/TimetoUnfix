# Design

## Context

See `proposal.md` for the motivation and `specs/` for the requirements. What `base-marker` (decision 0044) left in place and this change builds on:

- The mode is read from the box alone: `membership::is_marker` in the core, `isMarker` in `src/app/board/marker.ts`, both from `MarkerSpec.threshold` (96) of the definition. `MarkerSpec.size` (64) is already data of the four Base rows and is read by the toolbar command `reduce_to_marker`.
- A resize gesture mutates the shape in the document on every pointer move (`apply_resize` in `crates/board-core/src/editor_resize.rs`), keeps a snapshot of the shape and of its scaled subtree, and records one history entry at the release (`finish_resize`): `Entry::between(before, doc)` plus an `Op::Reorder` when the mode changed (`settle_mode`, `membership.rs`). `cancel_resize` restores the snapshots on Escape and records nothing. `History::record` ignores an empty entry.
- A composition command ends in `editor_compose.rs` with the same shape: a map of the shapes before, `settle_mode` for those whose mode changed, one entry.
- `Editor::open` (`editor.rs`) already normalizes, in memory and without history, the language, the angles, the place of the markers (`normalize_marker_places`) and the parents (`recompute_parents`).
- A Base has the role `contained` (a Base may lie in a Turf or another Base), so the scaling of a container (`shape-resize`, "The shapes a container holds are scaled with it") can take an empty member Base under 96.
- The page draws what the box says: the ring is the ellipse of the box, the house is `min(w, h) * icon_share` and the name sits below. It needs no change to draw a circle in a 64 by 64 box and an oval in a live box.

## Goals / Non-Goals

**Goals:**

- A marker at rest is always 64 by 64, whatever path made it: a handle drag, a composition command, a file.
- One function decides the snap, read by the three ends of gesture and by the open; the snap is part of the existing history entry, so undo needs no new operation.

**Non-Goals:**

- A new field, a stored mode, a new `Op`, a new `Delta` member, a change to the toolbar, the dictionaries, the file codec or the format version (it stays 1).
- Changing the threshold, the clamp of a Base that holds a shape (96), the non-overlap behavior of a marker, or the live feedback of a drag (the pointer still moves a free box down to 40 by 40).
- Shell-dependent parts: none. Nothing goes through the `HostAdapter`, the preload or Electron; the snap lives in the core and the open normalization in `Editor::open`, which the host reaches by passing bytes to the codec as before.

## Decisions

### D1: one function snaps a marker to its size around its center

`crates/board-core/src/membership.rs` gains `snap_marker(doc: &mut Document, id: &ShapeId) -> bool`: when the shape is a marker (`is_marker`) and its box is not already `MarkerSpec.size` by `MarkerSpec.size`, it sets `w` and `h` to that size and moves `x` and `y` so that the center is the one of the box it had; it returns true when something changed. The size is read from the definition, never written as 64 in a rule. The center is the center of the box *at the call*, which is the live box at a release, the box the command gave at the end of a composition command, and the box of the file at an open.

Alternative rejected: keep the top left corner, or the corner opposite the handle. The brief says around the center, and a snap that keeps a corner would make the marker jump away from where the ring was drawn under the pointer.

### D2: the snap is applied at the end of the gesture, before the entry is built

- `finish_resize`: for the resized shape and for each shape of its scaled subtree that is a marker and whose box differs from its snapshot, call `snap_marker` first, then the existing `settle_mode` for those whose mode changed, then `Entry::between`. The snap therefore lands in the same `Op::Modify` as the size, with the `Op::Reorder` beside it: one gesture, one entry. Undo gives back the snapshot, so a Base shrunk to 50 by 70 and snapped to 64 by 64 undoes to its size before the gesture (never to the oval the pointer showed), and redo applies the recorded `after` without running the rule again.
- `cancel_resize` is unchanged: Escape restores the snapshots and snaps nothing.
- The end of a composition command (`editor_compose.rs`): the same call for each shape the command changed, before the mode change loop and the entry.
- Order: the snap runs after the magnet, the guides, the clamps and the non-overlap stop of the gesture (they shape the live box) and is not constrained by the non-overlap rule: a marker owns no footprint (`base-non-overlap`). A snap changes the mode of nothing (64 is under 96), so `settle_mode` sees the same mode before and after it, and the parent from the center stays the same.
- A marker that a gesture did not touch is not snapped. In particular a marker that already is 64 by 64 and is resized again to the same box adds no step (the entry is empty), and one seeded at 40 by 40 with the e2e hook, which bypasses every rule, stays as seeded until a gesture or an open reaches it.

Alternatives rejected: snapping on every pointer move (the brief wants the live oval, and a snapping drag would feel stuck under the threshold); snapping in the page (the page decides nothing: layering, `src/layering.test.ts`); a new `Op::Snap` (the `Modify` already carries the box).

### D3: scaled member Bases are snapped too

A container resized with its members scaled (a Turf or a Base holding an empty Base) can take that member under 96. That member is a marker at the release like any other, so it ends 64 by 64 around its center, as an avatar keeps its size and follows by its center in the same gesture. A marker that the same scaling makes reach 96 on both sides becomes a Base at the size reached, as `base-marker` already specifies; this change keeps that behavior, and records it as a point for the owner (see Risks).

### D4: an older file is normalized when it is opened, not drawn smaller

The brief asks to pick one: normalize to 64 by 64 around the center at the open, or draw the ring as a circle of the smaller side while the document keeps the other size.

**Chosen: normalize at the open**, in `Editor::open`, in memory, next to `normalize_marker_places` and before `recompute_parents` (`membership::normalize_markers` calls `snap_marker` for every shape and `normalize_marker_places` keeps its job; the order puts the sizes right before the places). Why:

- It keeps one truth: a marker is 64 by 64 in the document, in the history, in the clipboard, in the file and on screen. The hit area of the ring, the name field below it, the house size (`min(w, h) * icon_share`), the selection outline, the handles and the non-overlap code all read the box; the alternative would add a "drawn size" that differs from the stored box in every one of them.
- It is the pattern the project already uses for files written before a rule (`recompute_parents`, the angle, the language): in memory, no history, the window not marked modified, the next save writes the result, format version 1, no field.
- The cost is that a hand-edited file with a 40 by 40 Base saves back as 64 by 64 around the same center. Nothing else about the file changes, and a Base of such a size can only have come from `base-marker`.

Alternative rejected: draw the circle of the smaller side. A 40 by 80 box would then hold a 40-wide ring in an 80-high box that is hit, selected and cut by the footprint rules as an 80-high shape.

### D5: the page changes nothing but its tests

`src/app/board/scene.ts` and `figure.ts` already draw the ring in the box of the shape, so the live oval and the circle at rest need no code. The Vitest side has nothing to change: `isMarker` is untouched. The e2e tests read the drawn ring from the figure of the shape (`data-part`) and the box from `readShape`.

### D6: tests that change, and their reason

Tests whose Base legitimately ended at 40 by 40 or 80 wide under the old rule are edited with the same intention, not weakened, and the reason goes into the commit message: `An empty Base goes down to 40 by 40 as a marker` (reads the live box before the release, then the 64 by 64 after it), `The minimum size of a Base is 40 by 40` (same), `A shape narrowed keeps its box inside`, `An empty Base shrunk under the threshold is drawn as a marker`, `A saved marker opens as a marker` and `A composition command that takes a Base under the threshold makes a marker`, `A marker of an opened document is drawn in front of the Bases`. The scenarios of `shape-definitions` and `undo-redo` that seed a small Base keep working, because the hook seeds without a rule. No parity fixture draws a marker, so none is regenerated.

## Risks / Trade-offs

- [A hand-edited or older file changes size at the first save] → in memory at the open, so the window is not modified by the open itself; the center is kept; recorded in the decision record.
- [A marker scaled up by its container becomes a Base when the scaling takes it to 96 on both sides] → this is the behavior of `base-marker` and stays; a marker could be made to keep its size like an avatar, which would be a different, larger change. Left to the owner.
- [The snap moves a marker off the grid when the center was not on a grid point] → the brief says around the center; the grid magnet applies to the dragged edges of the live box, not to the snapped one.
- [The e2e hook can still hold a marker that is not 64 by 64] → `Editor::seed` bypasses the rules on purpose; tests that need the normalization open a real `.ttufx` file.
- [A snap to 64 by 64 can leave a gap in a ring a member had been dropped on] → a Base that holds a shape cannot go under 96, so no member is under a marker the snap makes.

## Migration Plan

None: no field, no format change. A file written before this change opens with its markers at 64 by 64 (D4); a file written after it opens in a version before it as a 64 by 64 Base under the threshold, drawn as a marker.
