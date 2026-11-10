# 0075 — Connectors: the connection handles, the drawing gesture and the snap

- **Date**: 2026-11-10
- **Status**: Accepted pending the owner's review (owner's brief of issue #144); see "To check by the owner"
- **Change**: `connectors-draw` (issue #144, UI batch 2026-11-05)
- **Builds on** the connectors of `connectors-model` (decision 0074), the resize handles of decision
  0022 and the rotation handle of `rotation`.

## Context

`connectors-model` gave the board connectors that a document, a file or the clipboard brings, with
no gesture to draw one. The owner decided on 2026-11-04 how a connector is drawn and edited: round
connection handles on the selected element, a drag from one of them, a snap onto the handles of
another element, and the ends of a selected connector dragged the same way. Connectors stay outside
the unFIX norm (V9, `unfix/02-lire-le-schema.md`).

## Decisions

1. **Where the handles are (D1).** Four connection handles, one per anchor, 14 screen pixels
   outside the anchor along its exact outward direction turned with the shape (not the nearest
   axis the route uses): just outside the middles of the sides, turning with a turned shape. A disc
   of radius 5 (10 screen pixels wide) filled with `#2f80ed`, the blue of the toolbar and the
   resize handles, ringed with a white stroke of 1.5; size and distance in screen pixels, never
   following the zoom. Pure functions `outward`, `handle_point` and `snap` in `connectors.rs`.
2. **When they show (D2, D6).** Exactly one selected shape whose row is `connectable`, not a Base
   drawn as a marker, no gesture running, no tool armed, no text open (`connection_source`). None
   for a multiple selection, a selected group, the small markers, the legend or a connector; a
   shape reached inside a group shows them. They are session view data of the delta
   (`connection_handles`), never in the document, an export or the history. No handle on hover.
3. **Separate from the resize handles (decision 0022).** The eight resize handles keep their place
   and meaning. The press order is fixed: text box handles, rotation handle, resize handles, end
   handles of a selected connector, connection handles, then the shapes. A press within 7 screen
   pixels of a connection handle or an end handle wins over the shape under it, whatever modifier is
   held; the rotation handle wins where the two overlap.
4. **One gesture, `Connecting` (D4).** It draws (`Draw`) or moves one end (`MoveEnd`). Nothing
   happens under 4 screen pixels of movement. A drawing creates, at the first move past the
   threshold, an elbow connector with no style field at the top of the free stack, attached at the
   pressed anchor; its end follows the pointer and the route is settled after each input, so the
   drawing is live. At the release the new connector is selected alone; a moved end keeps the
   selection. Escape removes a drawn connector (the id counter of the press is given back) or
   restores the moved one. No magnet, guide or non-overlap clamp applies: the gesture never moves
   another shape.
5. **The snap (D5).** The targets are the attachable shapes of the page, front to back, that a
   click at the pointer would hit or that have a handle within 16 screen pixels; their handles are
   lit while the end is dragged. The end attaches to the nearest handle within 16 screen pixels,
   whatever the zoom; a tie goes to the element drawn in front, then top, right, bottom, left. The
   anchor held by the other end of the same connector is never a target (an end released there stays
   free); the other handles of the same element are.
6. **One undo step per gesture.** `Op::Create` of the settled connector for a drawing, the change of
   the connector for a moved end (none when it ends where it was); a canceled gesture or a release
   under the threshold records nothing and keeps the redo stack.
7. **No keyboard drawing in this version.** The board content is not exposed to screen readers (the
   batch decision); the handles are drawings hidden from assistive technology, like the resize and
   rotation handles. Every other control stays operable with the keyboard.
8. **Replay and fluidity.** No new input; a new parity fixture `connectors-draw.json`, recorded on
   purpose; the existing fixtures replay unchanged. Drawing a connector across the baseline document
   of 50 connectors keeps the budget (p95 move 0.8 ms against 8 ms); the free drag with connectors
   is unchanged (see the table of the design).

## To check by the owner

- The look of the handles (blue disc, white ring of 1.5) and their distance of 14 screen pixels.
- The excluded anchor of the other end, and the tie order.
- No highlight of the one handle the end will attach to beyond the live route.
- The cursor: crosshair over a connection handle; the end handles keep the default cursor in this
  version.
