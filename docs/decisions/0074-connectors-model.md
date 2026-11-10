# 0074 — Connectors: the model, the routes and the behavior in the core

- **Date**: 2026-11-10
- **Status**: Accepted pending the owner's review (owner's brief of issue #143); see "To check by the owner"
- **Change**: `connectors-model` (issue #143, UI batch 2026-11-05)
- **Builds on** the free stack of `stacking-order` (decision 0070), the free shapes of `shapes-core`
  (decision 0072), their style fields and stroke styles (decision 0073) and the pages of
  `pages-model`.

## Context

A workshop board often needs a line between two elements. The unFIX norm draws no arrows and no
connectors: relations are read from position and overlap (V9, `unfix/02-lire-le-schema.md`). The
owner decided on 2026-11-04 to offer connectors anyway, as a **free annotation layer outside the
norm**, assumed by the owner and shown with **no warning**. The work is split in four changes: this
one (the model, the drawing and the behavior in the core, with no gesture to draw one), then
`connectors-draw` (handles and gesture), `connector-style` (heads, colours, curve) and
`connector-label`.

## Decisions

1. **A connector is a kind of the free stack (D1).** One row, `connector`, of the table:
   `Family::Connector`, the `LINE` role (neither contains nor is contained, hit on its line, no
   footprint), `Primitive::Connector`, rank 100 with former rank 100, size 0 by 0 (its box is the box
   of its route), black `#000000`, 2 document units wide, solid, no shadow, no turn, no resize, no
   text, no legend heading, hidden from the palette. Every generic rule (free stack, groups,
   clipboard, pages, file, export, legend, shadow, rotation) reaches it through the data of its row.
2. **The connectable kinds (D2).** `ShapeDef.connectable`: true on the four Bases, the four Turf
   types and the old Turf kind, the seven Crews, the ten Forums, the four free shapes, the image,
   the card, the Post-it and the free text; false on the avatars, the stars, the lifecycle badge,
   the teaming options, the legend and the connector. Rules read the flag, never a key.
3. **The data (D3).** An optional `connector` field of the shape, written only on a connector:
   `from` and `to`, each with its point `x`, `y` always written and, for an attached end, `shape`
   and `anchor` (`top`, `right`, `bottom`, `left`); `route` (`elbow` by default, or `straight`),
   always written; `points`, the route as last computed, written and never trusted on reading.
   Tolerant readers: an unknown route reads as elbow, an unknown anchor as none, a field that
   cannot be read as none. The format version does not change. `Document::page_invariants` checks
   that an attached end names a connectable shape of its page.
4. **Anchors (D4).** The middles of the sides of the box, turned with the shape about its origin
   as every shape is; the triangle's left and right anchors are the middles of its slanted sides
   (read from the primitive). The outward direction is turned with the shape and snapped to the
   nearest axis, the horizontal one on a tie.
5. **Routes (D5).** `crates/board-core/src/connectors.rs`, pure and deterministic. `straight` is one
   segment. `elbow` ranks a fixed list of orthogonal candidates (the direct segment when the two
   points are aligned, a Z through the middle on each axis, the two L, four routes around the box
   of both shapes), each from the stub of each attached end, by: faults (segments that cross the
   inside of the source or target box, reversals, ends left against their direction), then the
   number of segments, then the length (within 1e-6), then the place in the list. The stub of an
   attached end reaches 20 units beyond the axis-aligned box of its outline, so a turned shape's
   corners are cleared. No avoidance of other shapes.
6. **Following as derived data (D6).** `Editor::settle_connectors`, in `take_delta` before the
   legend, re-routes every connector of the page that changed or has an end attached to a shape
   that changed (every one after a reset; every page at an open and a seed). It is never a history
   operation and never marks the document modified: one undo gives back a shape and therefore its
   route. So a drag, a resize, a turn, the arrow keys, a composition command, a carried member, a
   grown text, an undo and a redo all re-route live with one mechanism.
7. **Moving, deleting, copying (D7, D9, D10).** A moved connector moves its ends and its route; the
   settle puts its attached ends back on their anchors, so free ends move and attached ends stay; a
   move that changes nothing records nothing. Deleting a shape deletes the connectors attached to
   it in the same step. A copy holds only the selected connectors; an end attached to a copied
   shape follows the copy, any other end becomes free at its last position; a page duplicate
   attaches every end to its copy; the clipboard codec frees an end that names a shape the copy
   does not hold.
8. **Hit, regions, stack, composition, guides (D7, D8, D13, D14).** A click hits the line within 4
   screen pixels or half the stroke; a rectangle or a lasso takes a connector only when it holds both
   ends; the step commands of the free stack read a connector as its line; the composition commands
   and the move guides leave the connectors aside.
9. **The page (D12).** `src/app/board/connector.ts` (path and attributes, the dash of
   `STROKE_STYLES`), one `path` with no shadow, the name `kind.connector` ("Connector",
   "Connecteur"), a disc of 5 screen pixels on each end of a selected connector, no box outline and
   no handle; the export box holds half the stroke width beyond the route.
10. **Specs changed beyond the brief (D15).** `board-interaction` (the line band and the both-ends
    rule replace the touch rule for a connector), `shape-shadows` (the connector casts none) and
    `i18n` (its names).
11. **Fluidity (D18).** A new case drags Base D of the baseline document with 50 connectors (20 on
    D): p95 move 1.2 ms, p95 draw 0.5 ms, median frame 16.7 ms for an idle 16.7 ms, three runs; the
    existing cases are unchanged (free drag 0.8 / 0.3, every shadow 0.9 / 0.4).

## Choices made during apply

- The click part of D8 came with the following of task 5.2: the box of a horizontal connector has
  no height, and the convex test of a flat box took every click.
- The free text's height reaches the core when its text is committed: the scenario of a growing text
  checks the end after the text is left.
- The recorded parity session `connectors.json` is new; no other fixture changed.

## To check by the owner

- The look: black, 2 units, solid, sharp corners, and the end discs of a selected connector.
- The elbow rules in practice, the stub of 20 units, and the routes of turned shapes.
- That dragging a connector attached at both ends does nothing (detaching is for `connectors-draw`).
- That a copy of two joined shapes without their connector copies no connector.
