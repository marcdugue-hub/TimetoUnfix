# 0080 — Frames: a named marker of a slide, with the ratio of the document

- **Date**: 2026-11-11
- **Status**: Accepted pending the owner's review (owner's brief of issue #149)
- **Change**: `frames` (issue #149, UI batch 2026-11-05)
- **Builds on** the pages of `pages-model`, the export of `export`, `pages-export` and
  `cards-export-polish` (0063, the cleaned `-<extra>` of a file name), the palette of
  `palette-order`.

## Context

A facilitator walks through a board one area at a time and had no way to mark those areas or to
take one of them out as a picture. The owner decided on 2026-11-04 to add the frame, the unit of
the later presentation changes, and to let the Export dialog give a frame or the selection.

## Decisions

1. **A marker, one row of the table.** `frame` is the first row of `DEFINITIONS` (rank 10, behind
   every other kind), with a new `HitArea::Band`, `ResizeSpec.corners_only` and an optional
   `FrameSpec` part (default height 720, minimum width 160, band 6 screen pixels). The rules read
   the part, never the key. No shadow, no rotation, not connectable, never contained, no footprint,
   no legend heading. The frame is outside the unFIX norm: `unfix/` is not edited.
2. **Drawn in a screen layer, never exported.** The scene draws every frame in a layer of its own
   between the grid and the camera group (a dashed `#2f80ed` line 1 pixel wide and the name at 12
   pixels, 4 pixels above the top edge). The frame is never a group of the shapes layer, so the
   export, the count of the Export button and the snapshot of a page never see it.
3. **The hit.** Within 6 screen pixels of the line, and on the box of the name the page measures
   and sends as data (`Input::NameExtent`, kept as session state with the name it was measured
   for). A press inside goes to what lies under it; a rectangle or a lasso touches the frame by its
   line or its name.
4. **The ratio is a document setting, the height derived data.** `Settings.frameRatio` (written
   only for `"4:3"`, every other value reads as 16:9, format version unchanged), set by
   `Input::SetFrameRatio` from a Presentation section of the Properties dialog (no undo step, marks
   the document). `settle_frames` gives every frame of every page its height after every input,
   undo, redo and open, with no history operation. A resize keeps the ratio by its four corners
   only.
5. **The default name in the language of the document.** "Frame N" or "Cadre N", N the smallest
   free on the page, written once at the creation (`frame_word` of the model, guarded against the
   dictionaries by a Vitest test): the one interface word the document holds. Renamed by a double
   click on the name (`Input::RenameFrame`: trimmed, cut at 80, an empty name keeps the former one,
   one undo step).
6. **Export scopes.** The dialog offers Whole drawing, Selection and Frame (never recorded): a
   Selection file holds the selected shapes and their members at every depth, no frame, in the box
   plus 32; a Frame file holds the parts that meet the frame, clipped by a `clipPath` defined in the
   file, with the frame as its box and no margin, named `<document>-<frame>`. All pages is for the
   whole drawing only. The selection bar of a frame offers Export frame. No `HostAdapter` change.
7. **Stacking.** `normalise` puts the frames first at the open of a file; the commands of the free
   stack never move a frame.

## Replay and fluidity

The existing fixtures replay unchanged; a new fixture `frames.json` records a session with frames
and replays without a browser. The two fluidity cases on a page of 40 frames (dragging a shape,
drawing a frame) stay within the budget of the baseline: move p95 0.7 ms, draw p95 0.3 and 0.5 ms,
median frame 16.7 ms, three runs of the whole fluidity suite (design D17 of the change).

## To check by the owner

- The shape of the Frame tile (a dashed 16:9 rectangle and a bar for the name), drawn by the page
  and not taken from `assets/pictos/`.
- The scenarios that list the frames of the page add a Post-it: a page of frames only has nothing
  to export, so its Export button is disabled.
