# 0081 — Presentation sequence: one ordered list of slides, kept by the core, and its panel

- **Date**: 2026-11-12
- **Status**: Accepted pending the owner's review (owner's brief of issue #150)
- **Change**: `presentation-sequence` (issue #150, UI batch 2026-11-05)
- **Builds on** the frames of `frames` (0080), the pages of `pages-model` and `pages-ui`, the
  docked cards dialog of `unfix-cards`, the top bar of `top-bar-tidy`.

## Context

The frames gave a facilitator the slides of a talk but no order to walk through them, and a talk
crosses pages. The owner decided on 2026-11-04 that the presentation is one ordered list of the
frames of the whole document, kept in the file, shown and edited in a Presentation panel, with a
transition setting and a Present button that `presentation-mode` will wire.

## Decisions

1. **Document data owned by the core.** `Document.presentation` (a list of frame ids, top level of
   `document.json`, written only when the document holds a frame, read leniently: anything that is
   not a list of strings reads as empty) and `Settings.transition` (`"cut"` written, every other
   value reads as animated). The format version does not change. The codec writes `presentation`
   beside the other document fields and the README of the archive names it.
2. **One reconcile after every input.** `reconcile_slides` walks every page in order and keeps the
   ids that name a frame, in order, drops repeats and unknown ids, and appends the frames it does
   not hold in the default order (pages in order, frames in paint order). An open, a seed, a new
   frame, a paste, a duplicate, an Alt drag, a deletion, a cut and the deletion of a page all go
   through it.
3. **The order is part of the step that changed it.** The editor keeps the sequence as the history
   last left it and the counts of the history; after an input that recorded a step, a changed
   sequence is added to that step as one `Op::Slides { before, after }` (merged into one the step
   holds already). Undo and redo restore it by the operation and never amend. An entry of
   `Op::Slides` alone, a reorder of the slides, belongs to no page: its undo switches nothing.
4. **Inputs.** `ReorderSlide { id, index }` (clamped, nothing at its place, one step) and
   `SetTransition { transition }` (a setting: no step, marks the document). The delta carries
   `slides` (id, name, page id and name, box), sent when it changes and on every reset, and
   `transition` on every delta.
5. **Page duplicate.** The copies of the frames of a duplicated page take their slides right after
   the last slide of the page they copy, in the order of the slides of their originals; a page
   without a slide adds none.
6. **The panel.** A non-modal region docked on the right (under the top bar, above the zoom
   controls, 280 pixels wide or less so that 12 pixels stay beside the palette), opened by a
   Presentation button before the settings button of the Display group (the bar fits one row from
   376 pixels). It shares the right edge with the cards dialog: opening one closes the other. Rows
   are memoized by id: number, name, page, Rename, Move up, Move down; a click, Enter or Space goes
   to the slide (`switchPage` then `setCamera` from the pure `slideCamera`, session state); a drag
   past 4 pixels reorders with a drop line (`dropIndex`), Escape cancels; a polite live region
   announces every reorder. Its buttons and rows leave the board its keys (arrows and Cmd/Ctrl+A
   included), as the cards dialog does; a press on the board takes the focus out of it.
7. **Rename from the panel goes to the slide first**, so that `RenameFrame`, which acts on the
   current page, finds the frame; the field is the rename field of the page list.
8. **Present is a no-op until `presentation-mode`**: enabled with a frame, disabled with a tooltip
   without one. **No thumbnail**: the page holds the shapes of the current page only.
9. **No host change**: no `HostAdapter`, IPC, preload or menu change.

## Replay and fluidity

The `frames` fixture was regenerated for its new `presentation` list (and the times of its inputs),
nothing else; a new fixture `presentation.json` records a session with slides and replays without a
browser. Dragging a shape with the panel open on 40 slides keeps the budget: move p95 0.8 ms,
median frame 16.7 ms, three runs of the whole fluidity suite (design D15 of the change).

## To check by the owner

- The rename from the panel switches the page and moves the camera to the slide (it goes there
  first).
- The Presentation button shows the expanded look of the bar while the panel is open, as the
  settings button does.
- The Present button changes nothing until `presentation-mode`.
