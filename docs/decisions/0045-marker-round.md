# 0045 — A marker is always a circle of 64 by 64

- **Date**: 2026-10-28
- **Status**: Accepted pending the owner's review of the chosen values
- **Change**: `marker-round` (issue #109), follow-up of `base-marker` (issue #81)
- **Builds on** 0044 (the marker), 0012 (the layers and the document)
- **Cites** `unfix/17-regles-implicites.md` B4

## Context

Decision 0044 let a Base take any box under 96 document units on either side, down to 40 by 40,
and drew the ring in it. A Base shrunk on one side only became an oval ring, and a marker was 40 by
40 in one document and 80 by 60 in another. A marker is a token: it should always be the same
circle.

## Decisions

1. **One function snaps a marker to its size around its center** (`membership::snap_marker`). When
   a shape is a marker and its box is not already `MarkerSpec.size` by `MarkerSpec.size` (64, data
   of the definition, never written in a rule), it sets that size and keeps the center of the box
   it had. A corner kept instead would make the marker jump away from where the ring was drawn
   under the pointer.
2. **The snap happens when the gesture ends, not on every pointer move.** `finish_resize` snaps the
   resized shape and each marker of its scaled subtree whose box changed; the end of a composition
   command snaps each shape the command changed. Both snap before the mode change (`settle_mode`)
   and before the history entry is built, so the snap lands in the same `Modify` as the size: one
   gesture, one undo step, and undo gives the box from before the gesture (never the oval the
   pointer showed). Escape snaps nothing. The live box of a drag keeps its minimum of 40 by 40 and
   may be an oval; only the final box reaches the history, the clipboard and the file.
3. **An older file is normalized when it is opened** (`membership::normalize_markers`, in
   `Editor::open`, in memory, no history, the window not marked modified; the next save writes the
   result, format version 1, no field). The alternative, drawing a circle of the smaller side while
   the document keeps another size, was rejected: the hit area, the name field, the house size
   (`min(w, h) * icon_share`), the selection, the handles and the non-overlap code all read the
   box, so a "drawn size" differing from the stored box would touch each of them. The cost is that
   a file with a 40 by 40 Base saves back as 64 by 64 around the same center.
4. **The page changes nothing.** It draws the ring in the box it is given (the live oval during a
   drag, a circle at rest). The snapped shape is added to the delta so that the page draws it again
   at the release.

## Consequences

- A marker at rest is 64 by 64 whatever path made it: a handle drag, a composition command, a file.
  The e2e hook `seed` bypasses the rules and can still hold another size.
- The snap is not constrained by the non-overlap rule: a marker owns no footprint (0044).
- Tests whose Base legitimately ended at 40 by 40 or 80 wide under the old rule were edited with
  the same intention (box shown before the release, then 64 by 64), reasons in the commit message.
  No parity fixture draws a marker, so none changed.

## Left to the owner

A marker scaled up by its container (a Turf or a Base holding an empty Base) that reaches 96 on
both sides becomes a Base, as in 0044; a marker could instead keep its size like an avatar, which
would be a different, larger change.
