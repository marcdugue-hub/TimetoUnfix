# Proposal

## Why

A diagram lives on alignment: bars of one value stream are stacked, Forums stand side by side, Capability blocks share a size. Today the user has to drag every shape by eye, one at a time, and cannot even make two shapes the same width. With several shapes selected, one gesture should put them in line or give them the same size, and undo it in one step like any other gesture.

## What Changes

- New composition palette, shown when two or more shapes are selected: eight icon-only buttons (same width, same height, align left, align center, align right, align top, align middle, align bottom), placed above the bounding box of the selection like the avatar and Base toolbars, in screen pixels, following the camera, named and described in French and English.
- The core tracks the **order** of the selection: Shift-click appends, removing a shape keeps the order of the others, and a rectangle, a lasso or any select-all has no order and is read from the top-left-most shape. The first selected shape is the **reference** of every command and never moves or resizes.
- Same width / same height copy the width / height of the reference onto every other selected shape, anchored at its top-left corner, never below the minimum of its kind (the Post-it and the free text keep the height their text needs, measured by the page), avatars left alone.
- The six alignments move every other selected shape so that its edge or center matches the reference's.
- A member whose Base is also selected is carried by its Base: it is not aligned or resized on its own, it cannot be the reference, and it follows its Base when the Base moves. A Base resized by "same width" or "same height" scales its members when the member scaling setting is on.
- While the Base non-overlap setting is on, the Bases that a command moves or resizes stop at exact contact with the Bases that stay, nearest to the reference first, so that the result may not be perfectly aligned; with the setting off the result is exact. A member resized by a command respects the member resize setting.
- Each command is one undo step; a command that changes nothing adds no step and keeps the redo stack.

## Capabilities

### New Capabilities

- `selection-composition`: the composition palette (when and where it shows, its eight buttons and their names), the reference and the order of the selection, and what each of the eight commands does to the selected shapes and to their members.

### Modified Capabilities

- `board-interaction`: "Selecting shapes" gains the order of the selection (click, Shift-click, removal).
- `undo-redo`: a composition command is one undo step, whatever the shapes it moved, resized or carried.
- `base-non-overlap`: the Bases that a composition command moves or resizes stop at contact while the rule is on, and a member resized by a command respects the member resize rule.
- `shape-resize`: a Base resized by a composition command scales its members with the same factors as a handle drag, and keeps them still when the member scaling setting is off.

## Impact

- Core: `crates/board-core` gains the arithmetic of the eight commands (`compose.rs`) and their input (`editor_compose.rs`), a `Compose` input, and the order of the selection (rectangle and lasso sort what they touch). The geometry helpers of the non-overlap clamp are reused for a one-axis sweep.
- Page: a `CompositionPalette` component, a `composition` session in `Gateway`/`UiState` built from the delta, eight `ui-*` pictograms in `assets/pictos/` (Lucide), and new French and English dictionary keys.
- No change to the document format, to the file codec, to the Electron shell or to the `HostAdapter`: the palette is page UI and every command is a core input.
- One new end-to-end spec file plus additions to the existing `board-interaction`, `base-non-overlap`, `shape-resize` and `undo-redo` specs; unit tests in Rust for the command arithmetic and in Vitest for the new dictionary keys.
