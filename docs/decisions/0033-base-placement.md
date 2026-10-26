# 0033 — Where a created Base stands when the non-overlap rule moves it

- **Date**: 2026-10-26
- **Status**: Accepted pending the owner's review of the chosen values
- **Change**: `base-placement` (issue #70, seventh change of the UI batch 2026-10-26)
- **Supersedes nothing**; it builds on 0028 (a Base footprint includes its descendants) and 0029
  (a pasted or duplicated group of copies is placed by its footprint).

## Context

Since the non-overlap rule exists, a Base created over another one was pushed away from the
middle of the footprint it would overlap, along the line from that middle to the click, by the
smallest distance that leaves the padding. When that push could not settle — two Bases close
enough that pushing away from one pushes into the other — the Base jumped to the right of
everything at the height of the click. The result depended on where in the Base the user clicked:
above, below or to the left, at a height nobody asked for. Users place Bases in rows, so the only
predictable place is beside the Bases the click would cover, on their top line. The same search
serves a pasted or duplicated group that holds a Base, so the two can never drift apart.

## Decisions

1. **The rule reads as one sentence.** A Base that would overlap the footprint of another is
   placed to the right of the Bases it would overlap, its top edge on the top edge of the
   footprint of the first one in paint order, with a gap of 16 document units; if that place is
   too close to another Base, it moves further right along the same top line, to the first free
   place. The gap is a named constant of the core (`PADDING`), not a document setting: the rule
   applies to creation only, and dragging keeps stopping at exact contact.
2. **The first Base in paint order gives the line.** The order `Editor::footprints` already
   returns is the project's convention for reading obstacles (the move clamp, the composition
   commands); the alternative keys — highest top edge, largest overlap, nearest — would each need
   a tie-break. The top line is the top of the whole footprint, so a member that overhangs above
   the outline raises it, exactly as an overhanging member on the side extends the gap.
3. **A place is blocked when it is closer than the gap**, not only when it overlaps. `PADDING`
   is what the rule promises, so a candidate with 3 units of air is not the place it describes.
   It is also what makes the search terminate: after a round, the left edge of the group is the
   right edge of the Base that stood in the way plus the padding, so that Base cannot block again
   and each round clears at least one. The loop is capped at one round per obstacle as a guard.
4. **A group of copies is one rigid body.** `Editor::insert_copies` already hands the rule the
   polygons of the copied Bases and of every copy that belongs to one; that set is the group's
   footprint. The reference point stays the centre of the footprint box, so the top line and the
   gap use the outermost box of the group and every copy — the members that do not belong to a
   Base included — moves by the same offset. The 24-unit duplicate offset and the paste anchor
   apply first, unchanged.
5. **The recorded place is the place redo gives back.** Both callers keep their order — find the
   place, move, record the delta — so undo removes the creation or the copies and redo re-applies
   the recorded place without running the search on a document that may have changed since.
6. **Nothing in the document, the file or the shell.** The place is computed in `board-core` from
   the document and the click. No field, no setting, no format version, no `HostAdapter` call, no
   menu, dialog or window; the web and desktop builds share every part of this change.
7. **The old tests are rewritten, not relaxed.** The Rust tests that pinned the ray's numbers and
   the "as little as it takes" gap, and the Playwright scenario that asserted the leftward push,
   describe a behaviour this change removes: they now assert the exact place of the new rule (left
   edge at the right edge of the footprint plus 16, top edge equal), not a range. Two recorded
   parity sessions legitimately change — `unfix-shapes` creates a Base over another and
   `selection-clipboard` duplicates and pastes one — and were re-recorded alone; the diff holds
   their new places and the timestamps the recording always rewrites, and every other fixture is
   untouched.

## Consequences

- A tall neighbour can carry the new Base far below the click, because the top edges are aligned:
  rows are read by their top line, and the user can drag the Base afterwards. Centring vertically
  would be exactly the guessing this change removes.
- A click on the left half of a Base now always produces a Base on the right, where the old push
  could go left. That is deliberate, and a test asserts the left is never used.
- A click in free space, a shape that is not a Base, and a click with the rule off are untouched;
  the magnet still applies before the rule and the rule still wins over it.
- The footprint of an existing Base keeps its reading from `unfix/17-regles-implicites.md` (B2,
  the outline plus the shapes that overhang it): the rule reuses `Footprint::blocks`, so the two
  cannot differ.
