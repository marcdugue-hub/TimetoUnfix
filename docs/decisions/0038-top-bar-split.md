# 0038 — The split top bar

- **Date**: 2026-10-27
- **Status**: Accepted pending the owner's review of the chosen values (the wrapping threshold and
  the footprint of the wider zoom cluster)
- **Change**: `top-bar-split` (issue #75, twelfth change of the UI batch 2026-10-26)
- **Builds on** 0014 (the icon toolbar and the side palette), 0020 (the zoom cluster) and 0027
  (the laser pointer, which is a page mode, not a kind)

## Context

One bar held everything: New, Open, Save, the seven document switches and the language control, in
one absolutely placed row at the top left, with the alert of a refused file beside it. A later
change adds Properties, Import image and Export, and a later one adds Help: the row would grow
until something gives, and the file commands would drift along with the switches. The laser
pointer, a presentation mode that changes nothing in the document, sat in the palette among the
shape tiles, where it read as a kind the user could create. The board area, the document and the
file are untouched; only the page's own bars move.

## Decisions

1. **Two groups, two ordered lists, one container.** `src/app/topBar.ts` holds `FILE_COMMANDS`
   (`new-button`, `open-button`, `save-button`) and `DISPLAY_COMMANDS` (the language control, then
   the four rule switches, the grid, the snap and the guides), each an array of descriptors naming
   a test id, a dictionary key and its pictograms. `Toolbar.tsx` maps over them and reaches the
   page's handlers through two tables, so a later command joins its array and the group follows
   without being redesigned; twenty props per button were the fixed row the brief rules out. A
   Vitest test (`src/app/topBar.test.ts`) pins both orders and that every key exists in both
   dictionaries, so the order is checked without a browser.
2. **The container wraps; no width is measured and no media query is written.** The container is a
   flex row with `justify-content: space-between`, `align-items: flex-start`, `flex-wrap: wrap` and
   a 8-pixel row gap, 12 pixels from the top and from both sides of the page. Wide enough, the
   groups sit at the two corners; too narrow, the Display group wraps under the File group at the
   left. The number of buttons and their size decide, so the later commands wrap instead of
   disappearing. A CSS grid with a fixed right column (the wrapped group would stay at the right
   edge and can be clipped) and media queries keyed on today's eleven buttons (a later command
   breaks them silently) were rejected. The container takes no pointer events, and the groups and
   the alert take them back, so a press in the empty band between the two groups still reaches the
   board.
3. **The bar publishes its height; the palette follows it.** `BoardPage` measures the container
   with a `ResizeObserver` in a layout effect and writes `--top-bar-bottom` (its bottom plus the
   6-pixel gap) on the page element; `.palette` reads `top: var(--top-bar-bottom, 64px)`. On one
   row the value is the 64 pixels of before, so nothing moves; on two rows the palette starts under
   the wrapped group and no tile is covered. A flow layout would shrink the board area, which the
   camera, the starter board, the floating toolbars, the laser overlay and the hint are all
   computed against.
4. **The alert moves under the File group.** It keeps its `role="alert"`, its test id and its link,
   and can no longer stand between the two groups nor push the Display group.
5. **The bar comes first in the page.** The keyboard path then follows the reading order: the File
   group, the Display group, the alert between them when it is shown, then the board and the
   palette. The bar needs `z-index: 6` from now on, since the board area comes after it in the DOM
   and would otherwise paint over it.
6. **The zoom cluster is a container, and the laser toggle closes it.** `data-testid="zoom-controls"`
   moves from the `fieldset` to a `div.zoom-cluster`; inside it the `fieldset` keeps the name
   "Zoom" and the minus, the number with its menu and the plus, then a 1-pixel separator
   (`zoom-laser-separator`, `aria-hidden`, no pointer events, the colour of the border) and then the
   laser toggle. The toggle keeps `laser-tile`, `data-laser-tile`, `aria-pressed`, the `ui-laser`
   pictogram and the `toolbar.laser` name, so `LaserPointer` keeps ignoring its own press and the
   mode keeps its state, its Escape rule and its exit-on-a-control rule. Putting the toggle inside
   the group named "Zoom" was rejected: the name would lie. `BoardPage` passes `laser` and
   `onLaser` to `ZoomControls` instead of `Palette`.
7. **The footprint of the cluster grows from 130 to 177.** The cluster measures 176.875 wide with
   today's buttons (the number's text is wider than its 52-pixel minimum), so `CLUSTER_WIDTH` is
   177 and the `max-width` of `.laser-hint` follows it (211 = 177 + the 34 pixels of the old
   formula), so the text and avatar toolbars and the hint still keep the whole cluster clear.
8. **A key on the laser toggle is left to the toggle, and only Enter or Space.** While the mode is
   on, every key is consumed except Tab and Escape; without an exception the toggle could be turned
   on from the keyboard and never off. Enter and Space on the toggle are now let through — its own
   activation toggles the mode, exactly as a press on it does — while any other key on it (Delete,
   undo) stays consumed, which is what "The board is inert while the mode is on" requires.
9. **No shell minimum, nothing shell-dependent.** The desktop shell has no `minWidth`; the page
   guarantees both groups at any width by wrapping rather than by refusing a narrow window. New,
   Open and Save keep going through the `HostAdapter` as they do, and no desktop test locates the
   bar or the laser pointer by position.
10. **Two keys go, one stays.** `toolbar.commands` gives way to `toolbar.fileGroup` ("File"/"Fichier")
    and `toolbar.displayGroup` ("Display"/"Affichage"); `palette.family.laser` ("Presentation"/
    "Présentation") goes with the group it named. `toolbar.laser` stays and names the toggle. The
    dictionary test asserts that the removed palette key is gone, in the pattern of
    `palette.family.base` and `palette.family.turf` before it.

## Tests this change edits, with the same intention

- `e2e/icon-toolbar.spec.ts`: the seven new scenarios of "The top bar holds a File group and a
  Display group" (order of the two groups, the corners, the 500-pixel row, the wrap at 360 pixels,
  the keyboard path, the names in both languages); the palette scenarios count 25 buttons and five
  groups (the "Presentation" group and its five scenarios go with it), and "Every button has a
  name" counts 11 + 25.
- `e2e/zoom-controls.spec.ts`: the five scenarios of "The cluster holds the laser toggle", and the
  cluster's name is read on the zoom group inside the container ("The controls are named in the
  language").
- `e2e/laser-pointer.spec.ts`: the toggle is found by the same `laser-tile` test id, now in the
  cluster; the scenarios and their names are unchanged.
- `e2e/i18n.spec.ts`: "The palette groups are named in both languages" loses the "Presentation"
  row.
- `e2e/shape-definitions.spec.ts`: the group list of the palette loses `palette-group-laser`.
- `src/i18n/i18n.test.ts`: the two group names, and the removed `palette.family.laser`.
- No desktop test is edited: `e2e-desktop/toolbar.spec.ts` presses Save by its test id.

## Rejected alternatives

- **A dock or a scrolling bar** for the narrow case: the brief asks for the wrap, not for a
  control cut or scrolled out of reach.
- **A second cluster at the bottom right**: a second floating block in the corner, and the hint
  would have to clear both.
- **A `minWidth` on the `BrowserWindow`**: it would refuse the narrow window instead of showing the
  bar in it, and the page would still need an answer for a window the OS allows to be smaller.

## Consequences

- The Display group wraps at about 460 pixels of window width with today's eleven buttons; a
  later command wraps it at a wider window, which is the specified behaviour. The 500-pixel
  scenario pins the one-row case.
- The laser toggle is reached after the zoom buttons instead of after the avatar tiles; the
  cluster is the block that holds the mode's own controls, and the tooltip and the hint still name
  the way out.
- A measured palette top depends on the bar; the palette is absolutely placed and outside the
  bar's flow, so the `ResizeObserver` cannot loop. The two palette scenarios would catch an
  oscillation.
- The zoom cluster grows by about 45 pixels, so the text and avatar toolbars keep a larger corner
  clear; the two clearance scenarios of `zoom-controls` and the hint scenario of `laser-pointer`
  run at 500 by 360, the tight case.
