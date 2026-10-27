# Design

## Context

See `proposal.md` for the motivation and `specs/` for the requirements. The state this change builds
on:

- **One bar, one row.** `src/app/Toolbar.tsx` renders a single `<div role="toolbar"
  data-testid="toolbar">` absolutely placed at 12 pixels from the top left of the page
  (`TOP_LEFT`), holding New, Open, Save, a separator, the seven switches, a separator and the
  language control, with the alert of a refused file beside it in the same flex row. Every button
  is an `IconButton` (`src/app/IconButton.tsx`) with an accessible name, a tooltip and a
  `data-testid`.
- **The laser pointer is a palette tile.** `src/app/Palette.tsx` ends the panel with a
  `fieldset` named "Presentation" that holds one button, `laser-tile`, carrying `data-laser-tile`
  and `aria-pressed`. `BoardPage` owns the mode (`laser`, `laserOn`, `LaserPointer`) and passes
  `laser` / `onLaser` to the palette; `LaserPointer` (`src/app/laser/LaserPointer.ts`) ignores a
  press whose target is inside `[data-laser-tile]`, so that the button's own click is the only
  effect of a press on it.
- **The palette is absolutely placed under the bar.** `.palette` in `src/app/ui.css` is
  `position: absolute; top: 64px; bottom: 12px; left: 12px` — 64 pixels is the height of the bar
  (46) plus its 12-pixel inset and a 6-pixel gap, written as a constant.
- **The zoom cluster** (`src/app/ZoomControls.tsx`, `.zoom-controls`) is a `fieldset` with
  `data-testid="zoom-controls"` and `aria-label` "Zoom", 12 pixels from the bottom right corner of
  the board area. Its footprint is a constant pair in `src/app/zoom.ts` (`CLUSTER_WIDTH` 130,
  `CLUSTER_HEIGHT` 42) that `clearOfZoomCluster` uses to move the text and avatar toolbars clear of
  it, and that `ui.css` mirrors in the `max-width` of the laser hint.
- **The page has no shell-dependent UI.** New, Open and Save call the gateway, which calls the
  `HostAdapter`; nothing else of the page reaches the shell.

## Goals / Non-Goals

**Goals:**

- Two groups of the top bar, each one ordered list of commands, at the two top corners, that keep
  every button's look, name, tooltip, test id, keyboard path and behaviour.
- Both groups whole at every window width, with the palette below whichever height the bar takes.
- The laser pointer toggle in the zoom cluster, after a small vertical separator, with the same
  behaviour, test id, pressed state and exit rules.
- The same document, history, camera and undo-step rules as before: no new step, no field, no core
  change.

**Non-Goals:**

- No change to the shapes, their colours, their icons or the layout of the diagram, and none to the
  palette's groups of shapes: the tiles still follow the kit's visual norm (section 2 of
  `unfix/15-kit-visuel-et-exemples.md`, and the rules cited by `icon-toolbar` and `shape-icons`).
- No minimum window size, no new shell window option, no change to the application menu, the
  preload, the IPC handlers or the `HostAdapter`.
- No new command: nothing is added to either group today, and no dock or hidden overflow is built
  for the narrow case beyond the wrap.
- No change to the floating toolbars of a selection, a Base, an avatar or a text, beyond the wider
  footprint they now keep clear of.

## Decisions

### D1: One flex row that wraps, in one container with the test id the bar already had

`src/app/Toolbar.tsx` becomes the container of the two groups: a `div data-testid="toolbar"`,
absolutely placed 12 pixels from the top and from both sides of the page, `display: flex`,
`justify-content: space-between`, `align-items: flex-start`, `flex-wrap: wrap`, `row-gap: 8px`.
Inside it, a left column holds the File group (a `div role="toolbar" data-testid="file-group"`, the
same bar look: white, 1-pixel border, radius 6) and the alert of a refused file below it; the
Display group (`div role="toolbar" data-testid="display-group"`) is the second child.

- Wide enough: `space-between` puts the File group at the left and the Display group at the right,
  on one row.
- Too narrow: the Display group wraps to the next line, and `flex-start` under `space-between`
  places it at the left edge, under the File group, as the brief asks ("wraps under the left one
  rather than being cut"). No width is measured, no media query is written: the number of buttons
  and their size decide, so a later command that makes the row too wide wraps instead of
  disappearing.
- The container keeps `data-testid="toolbar"` and no `role`: the bar is now two toolbars, each with
  its own accessible name, and every locator that reads "the bar" keeps meaning "the whole top
  bar". The groups get `role="toolbar"` with `aria-label` "File"/"Display" ("Fichier"/"Affichage"),
  two new dictionary keys; the old `toolbar.commands` key goes.
- The container spans the page from 12 to 12 pixels, over the board, so it takes no pointer events:
  the groups and the alert take them back, and a press in the empty band between the two groups
  reaches the board as before. Since it is now the first element of the page (D4), it also carries
  `z-index: 6`, else the board area, which comes after it, would paint over it.
- The alert stays in the left column, so its length can neither stand between the two groups nor
  push the Display group.

Alternatives rejected: a CSS grid with a fixed right column, which keeps the Display group at the
right edge when it wraps and can be clipped by the narrowest window; media queries keyed on a width
invented for today's eleven buttons, which a later command silently breaks; a scrolling bar, which
the brief forbids ("rather than being cut").

### D2: The palette starts below the bar's measured bottom

The bar publishes its height: `BoardPage` measures the container with a `ResizeObserver` in a
layout effect and writes `--top-bar-bottom` (the container's bottom offset plus the 6-pixel gap) on
the page element; `.palette` uses `top: var(--top-bar-bottom, 64px)`. On one row the value is the 64
pixels of today, so nothing moves; on two rows the palette moves down and no tile is covered.

Alternative rejected: a flow layout (a page grid with the bar as a header row) would shrink the
board area, which is the frame the camera, the starting board of `starter-board`, the toolbars'
placement, the laser overlay and the hint are all computed against; a pure CSS answer is not
available because the palette is a sibling, not a descendant, of the bar.

### D3: The two command lists are one pure module, tested without a browser

A new `src/app/topBar.ts` holds `FILE_COMMANDS` and `DISPLAY_COMMANDS`, arrays of descriptors
(`{ id, label, icon }` for a file command, `{ id, label, iconOn, iconOff }` for a switch, and one
`language` entry first in the Display list). `Toolbar` maps over them; the display entries call the
props the bar already has (`onNonOverlap`, `onGrid`, …) through one table of handlers.

This is what makes the brief's "one array of buttons, not a hard-coded row" true: a later change
appends Properties, Import image and Export to `FILE_COMMANDS` after Save without touching the
group, and the bar wraps instead of being redesigned. A Vitest test
(`src/app/topBar.test.ts`) pins the two orders — `new-button`, `open-button`, `save-button`;
`language-button`, `non-overlap-switch`, `member-resize-switch`, `scale-members-switch`,
`shadows-switch`, `grid-toggle`, `snap-toggle`, `guides-toggle` — and that every entry has a
dictionary key, so the orders are checked without a browser and the e2e scenarios check the
rendered result.

Alternative rejected: one prop per button (today's 20 props), which is exactly the fixed row the
brief rules out.

### D4: The bar is the first element of the page, the alert under the File group

`BoardPage` renders the bar before the board area and the palette, so the tab path starts at New,
crosses the File group, then the Display group, then the zoom cluster and the palette: the reading
order of the page, which is what "the keyboard path crosses both groups" asserts. The alert of a
refused file moves from the bar's row to the left column, under the File group: it keeps its
`role="alert"`, its test id and its link, and it can no longer stand between the two groups nor
push the Display group, whatever its length.

### D5: The cluster is a container; the zoom commands keep their named group

`ZoomControls` renders a `div className="zoom-cluster" data-testid="zoom-controls"` holding three
children: the `fieldset` that keeps `aria-label` "Zoom" and its `role` (minus, number, plus), a
`span` separator (`data-testid="zoom-laser-separator"`, `aria-hidden`, 1 pixel wide, 22 high, the
`#d0d0d0` of the borders, 4-pixel side margins, no pointer events), and the laser toggle
(`IconButton` with `testId="laser-tile"`, `pressed={laser}`, `data-laser-tile=""`, the `ui-laser`
pictogram and the `toolbar.laser` name it already has).

- The toggle keeps its `data-laser-tile` attribute, so `LaserPointer` keeps ignoring its own press
  and the "press on the toggle only leaves the mode" rule needs no change in the mode.
- `BoardPage` passes `laser` and `onLaser` to `ZoomControls` instead of `Palette`; the mode state,
  the Escape handling, the overlay, the hint and the inert board are untouched.
- `CLUSTER_WIDTH` in `src/app/zoom.ts` grows to hold the separator and the 32-pixel button: the
  cluster measures 176.875 pixels wide (the number's text is wider than its 52-pixel minimum), so
  the constant is **177**, `CLUSTER_HEIGHT` stays 42, and the `max-width` of `.laser-hint` in
  `ui.css` follows the same footprint (211 = 177 + the 34 pixels of the old formula) so that the
  hint still wraps clear of the wider cluster.
- `data-testid="zoom-controls"` moves from the `fieldset` to the container, so that "the cluster" of
  the spec is the whole bottom-right block; the `aria-label` "Zoom" is read on the group inside it,
  as `zoom-controls`' naming scenario asserts.
- While the mode is on, `LaserPointer` consumes every key except Tab and Escape. The toggle would
  then be turnable on from the keyboard and never off, so a key on `[data-laser-tile]` is let
  through — but only Enter and Space, its own activation, exactly like a press on it, which "only
  leaves the mode". Any other key on the toggle (Delete, undo) stays consumed, which is what the
  inert board of `laser-pointer` requires: the exception is about the mode's own control, never
  about the board or the history.

Alternatives rejected: putting the toggle inside the `fieldset` (a group named "Zoom" would then
hold a control that does not zoom, and `aria-label` would lie); a second cluster at the bottom right
(a second floating block in the corner, and the hint would have to clear both).

### D6: No shell-dependent part, and no minimum window size

Nothing of this change crosses the `HostAdapter`, the preload, the IPC handlers, the application
menu or the Electron windows: New, Open and Save keep calling the gateway exactly as they do, and
the two groups are page UI shared by the web and desktop builds.

The desktop shell sets no minimum size today (`electron/main.ts`: `WINDOW_SIZE` 1280 by 800, no
`minWidth` or `minHeight`), so "the smallest window width the desktop shell allows" is bounded by
the operating system only. The page therefore guarantees both groups at any width by wrapping (D1)
rather than by a shell minimum, and the narrow-window scenarios use 500 and 360 pixels wide, which
the shell can reach. Adding a `minWidth` to the `BrowserWindow` is rejected: it would refuse the
narrow window instead of showing the bar in it, it would need its own desktop scenario and its own
value to defend, and the brief asks for the wrap when one row does not fit.

### D7: One key goes, one name stays, and the removed group name is tested

`palette.family.laser` ("Presentation" / "Présentation") disappears from `src/i18n/en.ts` and
`fr.ts` with the group it named; `toolbar.laser` ("Laser pointer" / "Pointeur laser") stays and names
the toggle. `toolbar.commands` gives way to the two group names of D1. The dictionary test gains the
line that the removed key is gone, in the pattern of `palette.family.base` and `palette.family.turf`
before it, so a forgotten key fails a unit test rather than shipping an unused string.

### D8: The tests this change edits, and why

No behaviour of a command changes, so every test that presses a button keeps its name; the tests
that read the bar as one row or the laser tile in the palette change with the same intention:

- `e2e/icon-toolbar.spec.ts`: the palette counts (26 buttons become 25), the group list (the
  "Presentation" group goes), the bar's button count (11 stays 11, now 3 + 8 across two groups), and
  the scenarios of the laser group, replaced by the new bar and palette scenarios.
- `e2e/i18n.spec.ts`: "The palette groups are named in both languages" loses the "Presentation" row.
- `e2e/zoom-controls.spec.ts`: the cluster's accessible name is read on the zoom group inside the
  container, which is the same assertion on the control it names.
- `e2e/laser-pointer.spec.ts`: the tile is found by the same `laser-tile` test id, now in the
  cluster; the inert-board, Escape and press-on-a-control scenarios are unchanged.
- `src/i18n/i18n.test.ts`: the removed key (D7).

No desktop test is edited: none locates the bar or the laser pointer by position, and
`e2e-desktop/toolbar.spec.ts` presses Save by its test id, which does not change.

Three scenarios place a shape or a text on the top edge of the board and reach it with a press;
they picked a point "far enough right of the commands of the page", which was true of a bar that
only sat at the top left. The Display group now sits at the top right, so those presses land on it
and the shape is never selected:

- `e2e/shape-toolbar.spec.ts` ("The shape toolbar goes under the shape when there is no room") and
  `e2e/selection-composition.spec.ts` ("The palette goes under the selection when there is no room
  above") seed their shapes at document x 400 and 600 instead of 700 and 900, in the band between
  the two groups: same shape on the top edge, same missing room above, same assertion.
- `e2e/rich-text.spec.ts` ("A turned text is edited in place") selected the text with a press at
  the very point it then double clicks. Two presses at one point within the 450 ms of a double
  click open the text on the first of them, and the second then lands in the editor and selects
  the word; the test passed only because the rotation drag used to take longer than 450 ms. The
  selection press moves to another point of the text, which is what the test means: select, turn,
  then double click there. No timing wait is added and no assertion is weakened.

Two scenario names of `laser-pointer` keep the word "tile" — "The laser tile turns the mode on and
off" and "A press on the laser tile only leaves the mode" — although the control is now a toggle in
the cluster: a MODIFIED requirement must keep the scenario names it already has (the change
validator refuses a drop), and the tests that carry those names are thereby untouched. Their WHEN
lines name the toggle of the zoom cluster, which is what the test does.

## Risks / Trade-offs

- **The bar wraps at a width no desktop reaches.** The threshold is about 460 pixels wide with
  today's eleven buttons; a smaller window wraps earlier. Mitigation: the wrap is the specified
  behaviour, it keeps every button usable, and the scenario at 500 pixels pins the one-row case so a
  later command that breaks it is caught.
- **A measured palette top.** A `ResizeObserver` that writes a CSS variable can loop if the palette
  fed its height back into the bar; it cannot, since the palette is absolutely placed and outside
  the bar's flow. The e2e scenario "The palette sits on the left, below the toolbar" and the narrow
  one would fail on a loop that oscillates.
- **A wider cluster.** The zoom cluster grows by about 45 pixels, so the text and avatar toolbars
  keep a larger corner clear and the laser hint has less room on its right. Mitigation: the two
  clearance scenarios of `zoom-controls` and the hint scenario of `laser-pointer` run at a 500 by
  360 window, which is the tight case.
- **The laser tile's place in the tab path.** The toggle is now reached after the zoom buttons
  instead of after the avatar tiles; a keyboard user who learned the palette order loses it.
  Mitigation: the cluster is the block that holds the mode's own controls, and the tooltip and the
  hint still name the way out.

## Migration Plan

No data migration: no document field, no file-format change, no default. The change lands as one
pull request on `change/top-bar-split`; a reverted merge restores the previous bar and palette with
no effect on documents written meanwhile.

## Open Questions

None: the brief's ambiguities are settled above — where the alert goes (D4), what happens below the
smallest comfortable width (D1, D6), whether the shell gets a minimum size (D6, no), and which test
ids move (D8: only the container and the two groups are new; `laser-tile`, `zoom-controls`,
`toolbar` and every button id stay).
