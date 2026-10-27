# Design

## Context

See `proposal.md` for the motivation and `specs/` for the requirements. The state this change builds
on:

- **Five toolbars, one menu component each.** `src/app/ShapeToolbar.tsx`, `BaseToolbar.tsx`,
  `PostItToolbar.tsx`, `AvatarToolbar.tsx` and `src/app/text/TextToolbar.tsx` are absolutely
  positioned in the board area (`src/app/BoardPage.tsx`), placed from the anchor box the gateway
  hands them (`place()` in each, `clearOfZoomCluster` from `src/app/zoom.ts`), in screen pixels,
  12 pixels from the shape.
- **The menus grow the bar.** `src/app/ColorMenu.tsx` and `src/app/FontMenu.tsx` render their grid
  or list in the same flex column as their trigger, so the bar gains the height of the menu; each
  toolbar then reserves room for it (`MIN_GRID_ROOM`, `MIN_MENU_ROOM`) and may change side, which
  makes the bar jump while the user aims at a button. `AvatarToolbar` renders its face grid the
  same way.
- **The Base fill is inline.** `BaseToolbar` draws seven swatches in the row; a "No fill" swatch is
  an empty white square with no mark.
- **A choice is one command.** Every menu calls a prop that calls `gateway.setFont`, `setTextColor`,
  `setIconFill`, `setBaseFill` or `setAvatarFace`; the core records the one history entry and does
  nothing when the value is unchanged. The menus never hold document state.
- **Layering.** `src/layering.test.ts` forbids the page from importing values of `src/core-pkg`
  outside `gateway.ts`; nothing here touches that boundary, `electron/` or `crates/`.

## Goals / Non-Goals

**Goals:**

- One palette component that holds every growing sub-menu, so that the placement, closing,
  keyboard and accessibility rules are written and tested once.
- A toolbar whose box never changes when a palette opens, and that no longer changes side for a
  menu.
- The Base fill behind one button, with an explicit "no fill" mark.
- The same undo steps, accessible names and tooltips as before, and no core change.

**Non-Goals:**

- No new palette for a command that does not exist today, and no new option in any palette.
- No change to the palette of the composition commands (`selection-composition`): it has no
  sub-menu, so it keeps its size and its behavior as they are.
- No change to `shape-icons`: it already says that the disc color is chosen with a toolbar and
  defers to `shape-toolbar` and `base-toolbar`, whose requirements change here.
- No change to the document, the file format, the parity fixtures or the paint order.
- No shell-dependent part: the `HostAdapter`, the preload, the IPC handlers, the application menu
  and the Electron windows are untouched. The palette is page UI and every part of it is shared by
  the web and desktop builds.

## Decisions

### D1: One `SubPalette` component, absolutely positioned inside the toolbar

A new `src/app/SubPalette.tsx` renders the floating panel; `ColorMenu` and `FontMenu` become
`ColorPalette` and `FontPalette` built on it, a new `FillPalette` serves the Base toolbar, and the
avatar face grid moves into the same component. `SubPalette` is an **absolutely positioned child of
the toolbar element**:

- it is out of the flow, so the toolbar's width and height do not change (the first requirement of
  the brief);
- it moves with the toolbar when the camera moves, without a second placement pass and without a
  shared store: the toolbar is repositioned by its own `place()`, and the palette follows as a
  child;
- it stays inside the stacking context of the toolbar (`zIndex: 10`), over the SVG drawing.

Placement is a pure function, `src/app/palette/place.ts`, with a Vitest test first:
`placeSubPalette({ board, bar, trigger, palette, gap: 8, margin: 8, border })` returns
`{ side, top, left, maxHeight }`. `side` is `above` when the palette fits above the bar (8 pixels
of gap and 8 of margin inside the board), `below` otherwise; `top` is expressed for the padding box
of the bar, so the gap measured between the two border boxes on screen is exactly 8 pixels
(the 1-pixel border of the bar is added once, in the function); `left` centres the palette on the
trigger and clamps it inside the board; `maxHeight` is the room left on the chosen side, which the
inner list or grid uses with `overflow-y: auto`, so a short window scrolls instead of overflowing.

Alternatives rejected: a palette rendered as a sibling of the toolbar in the board area, which
would need the toolbar to push its own position to the palette on every camera move and every
resize (two placement passes that can disagree for a frame); the native `popover` attribute, whose
positioning cannot follow a panning toolbar and whose light-dismiss cannot spare the trigger; a
portal into `document.body`, which leaves the board area's coordinates and its clipping rules.

### D2: One open palette per toolbar, in the toolbar's own state

Each toolbar replaces its boolean `iconOpen` / `fontOpen` / `colorOpen` / face `open` states with
one `palette: 'fill' | 'icon' | 'font' | 'text' | 'face' | null`, and passes `open={palette === x}`
and `onToggle` to each menu. Opening one therefore closes the other in the same render, which is the
"at most one" rule of the brief; a second global store would add a second source of truth for a rule
that one state already gives.

No global store is needed for "at most one in the page" either: `BoardPage` shows at most one
toolbar of a kind at a time, the shape and Base toolbars are keyed by the shape id (so a change of
selection remounts them), they are hidden while a gesture runs and while a text is open, and the
text toolbar and the shape toolbars are mutually exclusive. A change of selection or the start of a
gesture therefore closes the palette by hiding its toolbar, with no extra listener.

### D3: The trigger keeps its button, the palette is a group, Escape is captured

The trigger stays exactly where it is, with its `data-testid`, its accessible name, its tooltip and
its `aria-expanded`; the palette is a `div role="group"` with `aria-label` (the plural name of the
option: "Fonts", "Text colors", "Icon colors", "Fill", "Faces"), a padding of 6 screen pixels
around its entries — so that a press on the palette itself has a target — and `data-testid`
(`font-palette`, `color-palette`, `base-fill-palette`, `avatar-face-palette`).

- On open, the focus moves to the entry shown as pressed, or to the first entry when none is. Tab
  then follows the DOM order of the entries; a `keydown` handler on the palette moves the focus
  with the four arrows; Enter and Space are the native activation of a button.
- Escape is taken on `window` in the capture phase, with `preventDefault` and `stopPropagation`, so
  that neither the board (which fires a gesture cancel) nor the open text (which closes the edit
  mode on Escape) sees it; the palette then returns the focus to its trigger. This is the same
  technique the current menus use.
- The outside press listens on `document` in the capture phase and ignores a target inside the
  palette **and inside the toolbar**: a press on the trigger must reach its own toggle (the palette
  closes), and a press on another toolbar button must reach that button, which opens its palette and
  closes the first one through D2. A press elsewhere closes the palette and then acts as it would
  have with no palette, as today.

### D4: The Base fill behind one button, drawn as an SVG swatch

`BaseToolbar` drops the seven inline swatches and gains `data-testid="base-fill"`: a button that
shows the fill the Base holds (a square of its colour, or the "no fill" mark), named "Fill" /
"Remplissage", with `aria-expanded`. It opens `base-fill-palette`, which holds the same seven
swatches in the same order and keeps the existing test ids (`base-fill-none`, `base-fill-ffffff`,
`base-fill-e8e8e8`, …), so the tests of the seven fills only gain the press that opens the palette.

`FillSwatch` is one small SVG shared by the button and the palette: a `rect` of the colour (white
for "No fill") and, for "No fill" only, a `line` from the top-left to the bottom-right corner
carrying `data-part="fill-none-bar"`. A test then reads the drawing itself, not a CSS effect. When
the Base holds no fill, the button shows the same mark.

Ambiguity resolved: for a fill the palette does not offer (`#123456` from a hand-written file), the
button shows that colour, because it must show the current fill, while no swatch is pressed; the
palette keeps the value, as `base-toolbar` already states.

### D5: The test ids that change, and only those

A menu that becomes a palette changes its test id, as the brief asks, and the commit says so:
`font-menu` becomes `font-palette`, `avatar-grid` becomes `avatar-face-palette`; the two color grids
keep `color-palette`, and the new fill palette is `base-fill-palette`. No trigger id changes
(`text-font`, `text-color`, `shape-icon-color`), no swatch, font or face id changes, and the
toolbars keep theirs. The e2e helpers and the tests that open one of those menus get the new id in
the same commit.

### D6: The toolbar no longer reserves room for its palette

With the palette out of the flow, the room a menu needed (`MIN_GRID_ROOM`, `MIN_MENU_ROOM`) has no
purpose: it made the toolbar choose its side from a menu that is no longer inside it, and made it
jump when the menu opened. Each toolbar now places itself from the height of one row of buttons
only, and the palette alone decides on which side of the bar it opens (D1). This changes when a bar
goes above or below its shape near an edge of the board: it no longer depends on a menu being open,
which is what the brief asks for ("the toolbar does not change size").

Ambiguity resolved: a palette that flips below a bar that itself sits above its shape covers the top
of the shape. The brief places the palette relative to the toolbar, and keeps it inside the board,
so this is accepted rather than moving the toolbar or the palette away from it.

### D7: No core change, no new undo step

Opening, closing, flipping or scrolling a palette is view state of the page: it never reaches the
gateway, never writes the document and never adds a history entry. A choice still sends the one
command it sent before, and the core still makes one history entry and ignores a choice of the value
the shape already holds, so `undo-redo` needs no delta. The palette closes before the command and
never after an `await`, so a failing command cannot leave it open on a changed shape.

### D8: The palette rules are specified in `shape-toolbar`

`shape-toolbar` already owns the reusable color sub-menu that `base-toolbar` shares, so the reusable
palette is specified there, once, and the other capabilities point at it by name
("Every sub-menu of a toolbar opens in a secondary palette"). `selection-composition` and
`shape-icons` need no delta: neither opens a sub-menu (see Non-Goals).

### D9: One new name, no other i18n change

One key is added, `base.fill` ("Fill" / "Remplissage"), for the fill button; the palettes reuse the
plural names that exist (`shape.iconColors`, `text.fonts`, `text.textColors`, `base.fills`,
`avatar.faces`). `src/i18n/en.ts` defines the keys and `fr.ts` is typed against it, so a missing
translation fails `npm run typecheck`; the dictionary test checks that no value is empty.

## Risks / Trade-offs

- **A group inside a toolbar.** The palette is a `role="group"` inside the toolbar's `role="toolbar"`;
  assistive technology then reads its buttons as part of the toolbar. Mitigation: the palette has its
  own accessible name and the focus moves into it on open, which is what a sighted keyboard user
  gets; a portal would break the "follows the toolbar" rule (D1).
- **The palette can cover the shape or the zoom cluster.** It is clamped inside the board and 8
  pixels from its toolbar, not away from the shape or from the zoom buttons (which the toolbar
  itself avoids). Mitigation: it is transient, and the brief fixes its position relative to the
  toolbar; a follow-up can add an avoidance rule if it annoys in practice.
- **Measurement loops.** Placement is a `useLayoutEffect` that measures and writes styles directly
  (like the toolbars), so no state is set on every measure; the pure function and the single
  `maxHeight` state keep it stable. Mitigation: the Vitest test pins the arithmetic, and the e2e
  scenarios assert the exact 8-pixel gaps and the unchanged toolbar box, which would fail on a
  loop that oscillates.
- **Two rows of buttons become one press deeper.** A fill now needs two presses (the button, then
  the swatch). Mitigation: that is the point of the change — the toolbar stops growing — and the
  current fill and the current values stay visible on the trigger.
- **Tests that press a menu entry need one more press.** About thirty existing e2e tests open the
  font list, a color grid or the face grid directly. Mitigation: they are updated with the same
  intention (the spec changes the interaction, not the outcome), their names stay, and the commit
  lists them.

## Migration Plan

No data migration: no field, no file-format change, no default. The change lands as one pull
request on `change/sub-palettes`; a reverted merge restores the previous page behavior with no
effect on documents written meanwhile.

## Open Questions

None: every ambiguity of the brief is resolved above (D4, D5, D6) and recorded in the commit.
