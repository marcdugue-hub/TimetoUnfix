# Proposal

## Why

The single top bar mixes two unrelated jobs: commands on the file (New, Open, Save) and switches
that change how the board behaves, with the language control at its right end. The bar is already
full, so a later command has nowhere natural to go, and the switches would drift along with every
file command that joins the row. The laser pointer is in the same trouble on the other side: a
presentation tool that changes nothing in the document sits in the palette among the shape tiles,
where it is read as a kind the user can create.

## What Changes

- The top bar splits into two groups that keep the look of the bar they come from — icon-only
  buttons, tooltips, accessible names, the keyboard path:
  - a **File group** at the top left, holding exactly New, Open and Save, in that order, built from
    one ordered list of commands so that a later change appends Properties, Import image and Export
    after Save without touching the group;
  - a **Display group** at the top right, holding the language control and the seven switches in
    this order: language, Base non-overlap, member resize, member scaling, shadows, grid, snap
    (the magnet), guides.
- Both groups stay whole at every window width: when one row cannot hold them side by side, the
  Display group wraps under the File group, in the reading order the keyboard follows, and the
  palette starts below the bar so that no group covers a tile.
- The laser pointer toggle leaves the palette and joins the **zoom cluster** at the bottom right,
  after the plus button and a small vertical separator. It keeps its behaviour, its `data-testid`
  (`laser-tile`), its pictogram, its accessible name and tooltip, its `aria-pressed` state and its
  Escape and press-on-a-control exit rules. The palette no longer holds it, and the "Presentation"
  group and its name go with it.
- No command behaves differently: New, Open, Save, the seven switches and the language control keep
  their rules, their names and their impact on the document and the history (none for a toggle, the
  language and the laser pointer). No document field, no file format change, no core change.
- The tests that located the bar as one row or the laser pointer in the palette are updated with the
  same intention, and the reason is written in the commit.

## Capabilities

### New Capabilities

None: the top bar and the laser pointer already have their capabilities, and the split changes what
those capabilities state, not the subjects they cover.

### Modified Capabilities

- `icon-toolbar`: the top bar becomes a File group and a Display group with a stated order, their
  corners, their wrapping rule and the keyboard path that crosses both; the palette keeps its five
  groups of shapes and loses the laser pointer group, so no tile of the palette is a page mode any
  more.
- `zoom-controls`: the cluster at the bottom right ends with the laser pointer toggle, after a small
  vertical separator, with its name, its pressed state, its keyboard path, its "not a kind" rule and
  the clearance the floating toolbars keep from the whole cluster.
- `laser-pointer`: the mode is turned on and off from the toggle of the zoom cluster instead of the
  palette tile, and a press on that toggle is the press on a control that only leaves the mode.

## Impact

- The page only: `src/app/BoardPage.tsx`, `src/app/Toolbar.tsx` (split into the two groups, the
  language control first in the Display group), `src/app/Palette.tsx` (no laser group),
  `src/app/ZoomControls.tsx` (the cluster holds the separator and the toggle), a new pure module of
  the two command lists with its Vitest test, `src/app/zoom.ts` (the footprint of the wider cluster
  used by the clearance of the floating toolbars), `src/app/ui.css` (the top bar's flex row and its
  wrapping, the palette that follows the bar's height, the separator of the cluster) and the two
  dictionaries (`palette.family.laser` goes, `toolbar.laser` stays for the toggle).
- No core change: the split is view state of the page, it never reaches the gateway beyond the
  commands that already exist, and it adds no undo step. No document field, no `.ttufx` change, no
  parity fixture change.
- No shell-dependent part: New, Open and Save keep going through the `HostAdapter` as they do, and
  nothing new crosses the preload, the IPC handlers, the application menu or the Electron windows.
  No desktop test locates the bar or the laser pointer by position (`e2e-desktop/toolbar.spec.ts`
  presses Save by its test id, which does not change).
