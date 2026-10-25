# Proposal

## Why

The pictograms of Bases, Turfs, Crews and Forums sit directly on the shape. On a busy diagram a dark or saturated fill swallows the pictogram, and the owner wants the pictogram on a disc whose color the user chooses, as the kit reads with a white token under each icon (`unfix/15-kit-visuel-et-exemples.md`). The same color choice will serve the text of the next change, so it is built once as a reusable sub-menu.

## What Changes

- Every kind that has a pictogram draws a **disc** behind it: a circle centered on the pictogram, 8 document units larger than it, filled white by default, above the outline and the fill of its own shape and under the pictogram. The label area leaves room for the disc as well as for the pictogram. The pictogram turns white on a disc whose relative luminance is under 0.4.
- A new optional shape field `iconFill` holds the disc color. It is written only when the color is not white, so a document with no disc color is written as before; copy, duplicate, paste and the file carry it. Shapes without a pictogram never get it.
- A palette of **twelve swatches** with a French and an English name each: four neutrals and eight deep, muted hues that belong to the unFIX color families without being mistaken for the Crew type colors (see `design.md`).
- A reusable **color sub-menu** (`ColorMenu`): a button that shows the current color and opens a popover grid of swatches, with an optional extra "Automatic" swatch that this change does not use and a later text color change will.
- The **Base toolbar** gets an "Icon color" button beside its existing buttons.
- A new **shape toolbar** for a single selected Crew, Forum or Turf, with the same placement, hiding rules and keyboard support as the avatar and Base toolbars; it holds the icon color sub-menu only for now.
- Choosing a color is one undo step; choosing the current color adds none.
- The palette tiles that draw a pictogram draw the default white disc behind it.
- A new unit-tested pure function gives the pictogram color from the disc color.

## Capabilities

### New Capabilities

- `shape-toolbar`: the floating toolbar of a single selected Crew, Forum or Turf, the reusable color sub-menu it holds, its twelve swatches with their names, and the disc color each swatch sets.

### Modified Capabilities

- `shape-icons`: the disc behind every pictogram, its layering, its size, the pictogram color on a dark disc, and the label area that must avoid the disc.
- `base-toolbar`: the Base toolbar gains the icon color button.
- `document-file`: the optional `iconFill` field of a shape.
- `clipboard`: a duplicate, a copy and a paste keep the disc color.
- `undo-redo`: changing the disc color is one undo step.
- `icon-toolbar`: a palette tile that draws a pictogram shows the default white disc behind it.
- `i18n`: the names of the icon color button, of the shape toolbar and of the twelve swatches in French and English.

## Impact

- `crates/board-model`: `Shape.iconFill`, optional and skipped when absent; no new definition field (the disc padding is one value for every kind, a drawing constant).
- `crates/board-core`: one new input, `setIconFill`, one history entry per change; clipboard fragments carry the field through the clone they already do.
- `crates/board-wasm`: the generated TypeScript types gain the field; no new host function.
- `src/app/board/figure.ts` and `scene.ts`: the disc layer, the pictogram color, the draw order inside a shape group.
- `src/app/`: a new `ColorMenu` component, a new `ShapeToolbar`, the color table, an extended `BaseToolbar`, a new gateway session and command, the palette tile.
- `src/i18n/`: fifteen new keys in both dictionaries.
- `crates/board-model/src/definitions.rs`: the bottom inset of every label area grows by 4 document units.
- No change to the `HostAdapter`, the shell, the file format version (stays 1) or the parity fixtures, unless a recorded session is affected (it is not expected to be).
