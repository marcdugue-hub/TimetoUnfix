# Design

## Context

See `proposal.md` for the motivation and `specs/` for the requirements. The state this change builds on:

- **One pure function places a creation.** `crates/board-core/src/placement.rs` holds `PADDING = 16.0` and `place(click, shape_at, obstacles) -> Pt`. `shape_at(c)` returns the polygons of the new shape, or of the group of copies, when its reference point is `c`; `obstacles` are the footprints of the existing Bases, built by `Editor::footprints` (`editor_lifecycle.rs`) in paint order, each one the outline of a Base plus every shape that belongs to it at any depth (`nested-containment`, design D4). `Footprint::blocks` answers "is any candidate polygon closer than `PADDING` to any part, or overlapping it", with a bounding-box prefilter, using `polygon_gap` on the convex polygons.
- **Two callers, no other.** `Editor::create_shape` (`editor_lifecycle.rs`) passes one polygon and the center of the Base; `Editor::insert_copies` (`editor_copy.rs`), shared by a paste and a duplicate, passes the polygons of the copied Bases and of every copy that belongs to a copied Base, and the center of that footprint's box. Both record the place found in the undo entry, so redo does not search again.
- **The current search** is a ray cast: it finds the first blocking footprint in paint order, takes the direction from the middle of that footprint's box to the click, doubles a step until free, bisects, and repeats up to `MAX_ROUNDS`; when it cannot settle it falls back to the right of the union of every footprint at the height of the click. The ray, the bisection and the fallback are what this change removes.
- **Everything else already holds.** The magnet snaps the top-left corner before the placement and the placement wins (`grid-snap`, design D3); the parent is read after the placement; a creation is one undo step; a paste and a duplicate are one undo step each. Layering is untouched: the rule, the geometry and the history live in `board-core`, the page only relays input.
- **unFIX knowledge** is cited, never restated: a Base's footprint is its outline plus the members that overhang it (B2, `unfix/17-regles-implicites.md`).

## Goals / Non-Goals

**Goals:**

- One deterministic search, pure and `cargo test`ed, that reads as the rule: to the right, on the top line of the first Base overlapped, with the gap, further right until free.
- The same function and the same reading for a created Base and for a group of copies that holds Bases, so the two can never drift apart again.
- No new field, no new setting, no format change, no shell dependency.

**Non-Goals:**

- No change to the footprint of a Base, to membership, to the paint order or to the conditions under which the rule runs (a Base only, only with the non-overlap setting on, never with the magnet or the guides overriding it).
- No camera move, no guide, no marker, no message: a placement that lands outside the viewport stays outside it, as today.
- No new way to place two Bases deliberately overlapping: the rule keeps its current scope, one creation or one paste/duplicate per step.
- No change to the padding as a document setting: it stays a constant of the core.

## Decisions

### D1: The contract of `place` stays, its search changes

`place(click, shape_at, obstacles)` keeps its signature and its meaning: it returns the reference point the new shape or group must be centered on (the center of its own box), so both callers stay untouched. Internally:

```
own      = shape_at(click)                         // polygons at the click
blockers = obstacles blocking own                    // gap < PADDING or overlap, in paint order
if blockers empty: return click
top      = bounds(first blocker).min_y               // the top line, from the first Base in paint order
dy       = top - bounds(own).min_y                   // align the top edges
left     = max over blockers of bounds(blocker).max_x + PADDING
repeat, at most obstacles.len() + 1 times:
    at       = click + (left - bounds(own).min_x, dy)
    blockers = obstacles blocking shape_at(at)
    if empty: return at
    left     = max over blockers of bounds(blocker).max_x + PADDING
return at                                            // unreachable in practice: each round clears one
```

`push_clear`, `fallback`, `MAX_ROUNDS`, `PRECISION`, `FIRST_STEP` and `MAX_DOUBLINGS` go. `PADDING` stays, with its comment updated to say that it is the creation gap. `Footprint::blocks` and `polygon_gap` stay: they carry the footprint rule (members and overhangs count) into the search without duplicating it.

Alternative rejected: keep the ray for the case where the click is far beside a Base and the new Base already clears it vertically. A Base whose footprint overlaps nothing at the click is not moved at all, so that case never enters the search; once it does, the user asked for a Base on top of another, and the only predictable place is beside it.

### D2: The top line is the footprint's own top, and the first Base is the first in paint order

The top line is `bounds(first blocker).min_y` over all parts of that footprint, so an overhanging Crew above the outline raises the line, exactly as an overhanging Crew on the side extends the gap. The top edge of the shape or group is `bounds(own).min_y`, so a group with a member above its Base aligns on the member: the whole group is one rigid body and only its outermost box meets the line.

"The first Base it would overlap" is read in **paint order**, the order `Editor::footprints` already returns and the order `first_blocking` already used. Alternatives considered: the Base with the highest top edge, the one with the largest overlap, the nearest. Each needs a tie-break, and paint order is both deterministic and already the project's convention for reading obstacles (`base-non-overlap`'s move clamp and `editor_compose` read them the same way). The spec states it, so a test can name it.

### D3: A place is blocked when it is closer than the gap, not only when it overlaps

The rule asks for a gap of 16, so a candidate that leaves 3 units of air between two footprints is not the place the rule describes: the same `Footprint::blocks` test that rejects an overlap rejects a gap shorter than `PADDING`. This is also what makes the search terminate cleanly: after one round, the group's left edge is `blocker.max_x + PADDING`, so that blocker cannot block again; each round clears at least one obstacle and the loop ends after at most one round per obstacle. The cap is belt and braces, not a behaviour.

Consequence: the second free place is found with exactly the gap from the obstacle that stood in the way, not "at least" by accident. The e2e "the gap is the padding" reading (`16` to `17`) keeps working for a Base whose box is a rectangle in document coordinates; an ellipse's drawn outline is approximated by `ELLIPSE_SEGMENTS` points and its box extremes are exact at the axes, so the horizontal reading is the arithmetic one.

### D4: A group of copies is placed by its footprint, and moved as one body

`Editor::insert_copies` already builds the polygons of the copies that are Bases or belong to a copied Base, and hands them to `place`; that set is the group's footprint for the rule, exactly as the document's `footprints` are for an existing Base. The reference point stays the center of that footprint's box, so `move_all` moves every copy, members that do not belong to a Base included, by the same offset: the group is one rigid body. The top line and the gap use the group's outermost box, which is the reading of the spec ("the top edge of the whole group"). The 24-unit duplicate offset and the paste anchor apply before the placement and are unchanged.

### D5: The recorded place is the place redo gives back

Both callers keep the current order: find the place, move the shape or the copies, then record the delta. Undo removes the creation or the copies; redo re-applies the recorded delta, so it does not run the search on a document that may have changed in between. This was already true and the spec now states it, because "the Base is a creation" is part of what the user sees.

### D6: Nothing shell-dependent, nothing in the file

The place is computed in `board-core` from the document and the click; nothing crosses the `HostAdapter`, the preload, the IPC handlers or the Electron main process, and no menu entry, dialog or window is involved. The document, `.ttufx` and the clipboard text keep their fields and their format version: no place, no setting and no constant is written. The decision record goes to `docs/decisions/0033-base-placement.md`.

### D7: The old tests are rewritten with their intention, not weakened

The Rust tests that encoded the ray's exact numbers (`316.0`, `-100.5002686131825`, the fallback at `976 + 16 + 208`) and the e2e test `The new Base is pushed away from the Base it would overlap`, which asserted the old leftward push, test a behaviour this change removes. They are rewritten to state the new one with the same strength (position, gap, top line, both Bases of the "several in the way" case), not relaxed, and the scenario names are kept so that the tests stay stable. `Several Bases in the way` becomes the two adjacent Bases on one top line, and `The top line counts an overhanging member` is added. Parity fixtures are regenerated only for the recorded sessions that create or paste a Base over another (`creation-and-deletion`, and `unfix-shapes` if its session lands inside a footprint), with the diff explained in the commit.

## Risks / Trade-offs

- **A tall neighbour can push the new Base far down.** The top edges are aligned, so a Base created over a Base three times taller starts on the same top line and may hang far below the click. That is the rule the owner asked for (rows read by their top line), and the alternative — centering vertically — is exactly the guessing this change removes. Mitigation: none needed; the user can drag the Base afterwards.
- **The search moves right even when a free place exists on the left.** A click over the left half of a Base now always produces a Base on the right, where the old ray could go left. Deliberate (the right side is the one the spec names); a regression test asserts the left is no longer used.
- **A group with a wide member overhangs the top line less predictably.** The top of the group is its footprint's top, so a member much wider than its Base decides the gap on the right, but not the top unless it also rises above the outline. The spec says "the top edge of the whole group"; the design reads one bounding box for both, which is the only reading that keeps the group rigid.
- **Parity fixtures could hide a regression.** Only the two sessions whose gesture is a Base placed over another may change; the replay diff is inspected line by line and every other fixture must stay byte-identical. Mitigation: the task runs the replay suite before and after and compares.
- **Exact old assertions could be "fixed" by loosening them.** Mitigation: the rewritten Rust tests assert exact arithmetic where the rule is exact (left edge `max_x + 16`, top edge equal), not ranges, and the e2e scenarios keep their original tolerance or tighten it.

## Recorded at apply

- **Which fixtures changed.** The two sessions that create, duplicate or paste a Base over another are `unfix-shapes` (a Base created at (300, 620), over Base A) and `selection-clipboard` (a duplicated Base and a pasted one); both were re-recorded alone. `creation-and-deletion` creates its Base at the centre of A, where the old horizontal push and the top line give the same place, so it is byte-identical and was not touched. The diff of the two re-recorded files holds their new places, the full `settings` block `selection-clipboard` was still missing from an older recording, and the timestamps the recording always rewrites.
- **The "as little as it takes" gap left `crates/board-core/tests/clipboard.rs`.** That test asserted the geometric gap of the copy against the Bases it avoided (16 to 16.05). The rule now measures the gap from the outer box of the group, so in that scene the nearest pair of polygons is about 20 apart although the group's left edge is exactly 16 from Base B: the test now asserts the exact place (group's left edge at B's right edge plus 16, base's top edge on A's top edge) and keeps the "no part comes closer than the padding" check. Nothing is relaxed: the exact place is a stronger statement than the range was.
- **The scenario names are kept as the test names.** The Rust tests use the snake-case name of their scenario, the Playwright tests the scenario title verbatim; the rewritten scenario "The new Base is pushed away from the Base it would overlap" keeps its name, which the spec keeps, even though the push is now a placement on the top line.
