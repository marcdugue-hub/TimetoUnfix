# 0036 — Every sub-menu of a toolbar opens in one secondary palette

- **Date**: 2026-10-27
- **Status**: Accepted pending the owner's review of the chosen values (the 8-pixel gap, the 6-pixel
  padding and the "no fill" mark)
- **Change**: `sub-palettes` (issue #73, tenth change of the UI batch 2026-10-26)
- **Builds on** 0023 (the Base toolbar and its seven fill swatches) and 0024 (White as a fill).
  Supersedes the in-flow sub-menus that `shape-toolbar`, `text-style` and `avatars` described.

## Context

Every toolbar of the board opened its options inside itself. `ColorMenu` and `FontMenu` rendered
their grid or list in the same flex column as their trigger, and `AvatarToolbar` rendered its 125
faces the same way, so the bar gained the height of the menu, moved its buttons and could even
change side of the shape at the exact moment the user aimed at a button. Each toolbar reserved the
room a menu needed (`MIN_GRID_ROOM`, `MIN_MENU_ROOM`) and the Base fill was seven inline swatches,
where the "no fill" one was an empty square with no mark. The same options therefore felt different
from one toolbar to the next, and the bar jumped under the pointer.

## Decisions

1. **One `SubPalette` component, an absolutely positioned child of the toolbar.** A new
   `src/app/SubPalette.tsx` renders the panel, and `ColorPalette` (the disc and the text colors),
   `FontPalette`, `FillPalette` and the face grid of `AvatarToolbar` render their entries inside it.
   Because it is out of the flow, the toolbar's box never changes; because it is a child of the
   bar, it follows the bar when the camera moves or the shape resizes, without a second placement
   pass and without a shared store. Alternatives rejected: a sibling of the toolbar in the board
   area (two placements that can disagree for a frame), the native `popover` attribute (cannot
   follow a panning toolbar, and its light dismiss cannot spare the trigger), a portal into the
   body (leaves the board area's coordinates).
2. **Placement is a pure function, `src/app/palette/place.ts`.** `placeSubPalette({ board, bar,
   trigger, palette, gap, margin, border })` returns `{ side, top, left, maxHeight }`; `side` is
   `above` when the natural palette fits above the bar with an 8-pixel gap and an 8-pixel margin
   inside the board, `below` otherwise; `top` and `left` are expressed for the padding box of the bar
   (the border is added once, so the measured gap is exactly 8 pixels); `left` centres the palette
   on the trigger and clamps it inside the board; `maxHeight` is the room left on the chosen side,
   which the panel uses with `overflow-y: auto`, so a short window scrolls instead of overflowing.
   The function has a Vitest test, first written and seen failing.
3. **One open palette per toolbar, in the toolbar's own state.** Each toolbar replaces its booleans
   with one `palette: 'fill' | 'icon' | 'font' | 'text' | 'face' | null`, and each palette receives
   `open` and `onToggle`, so opening one closes the other in the same render. No global store: the
   page shows at most one toolbar at a time, the shape, Base, Post-it and avatar bars are keyed by
   the shape id (a change of selection remounts them), they are hidden while a gesture runs and
   while a text is open, and the text bar of an open text is mutually exclusive with them, so a
   change of selection and a gesture close the palette by hiding its bar with no extra listener.
4. **A press on the palette, its closing rules and its keyboard, in one place.** The panel is a
   `<fieldset>` with an `aria-label` (the plural name of the option) and a padding of 6 screen
   pixels, so a press on the panel itself is a target. The panel listens on `document` in the
   capture phase: a press inside it is ignored, a press on its trigger reaches the trigger's own
   toggle, a press on another button of the bar closes it before that button acts (and opens its own
   palette through decision 3), and the commands of the page — the language among them — leave it
   open. Escape is taken on `window` in the capture phase with `preventDefault` and
   `stopPropagation`, so neither the board nor an open text sees it; it closes the palette, adds no
   undo step and gives the focus back to the trigger. On open the focus moves to the entry shown as
   pressed (or the first one), Tab follows the DOM order, the four arrows cycle the entries, and
   Enter or Space choose the entry that has the focus.
5. **The fill of a Base moves behind one button, with an explicit "no fill" mark.**
   `BaseToolbar` holds `data-testid="base-fill"`: a button that draws the fill the Base holds (a
   known swatch, a colour the palette does not offer, or the no-fill mark) and opens
   `base-fill-palette` with the same seven swatches in the same order and the same test ids
   (`base-fill-none`, `base-fill-ffffff`, …). `FillSwatch` is one small SVG shared by the button and
   the swatches: a rectangle of the colour, and for "No fill" a white square crossed by a diagonal
   bar carrying `data-part="fill-none-bar"`, so a test reads the drawing and not a CSS effect. The
   twelve disc colours are not offered as a Base fill.
6. **The test ids that change, and only those.** `font-menu` becomes `font-palette` and
   `avatar-grid` becomes `avatar-face-palette`; the two color grids keep `color-palette` and the new
   fill palette is `base-fill-palette`. No trigger id changes (`shape-icon-color`, `text-font`,
   `text-color`, `base-fill`), no swatch, font or face id changes, and the bars keep theirs.
7. **The bars no longer reserve room for a menu.** `MIN_GRID_ROOM` and `MIN_MENU_ROOM` go: each bar
   places itself from the height of one row of buttons, and the palette alone decides on which side
   of the bar it opens. A bar near an edge of the board therefore no longer changes side when a
   menu opens, which is what "the toolbar does not change size" asks for. A palette that flips below
   a bar that itself sits above its shape covers the top of the shape: accepted, since the brief
   places the palette relative to the bar and only asks it to stay inside the board.
8. **No core change, no new undo step.** Opening, closing, flipping or scrolling a palette is view
   state of the page: it never reaches the gateway, never writes the document and never adds a
   history entry. A choice sends the one command it sent before (the palette closes before the
   command), and the core still makes one history entry and ignores a choice of the value the shape
   already holds. The text toolbar gives the editor its focus back after a choice, so a style chosen
   while a text is open keeps the selection and the caret.
9. **One new name.** `base.fill` ("Fill" / "Remplissage") names the fill button; the palettes reuse
   the plural names that exist (`shape.iconColors`, `text.fonts`, `text.textColors`, `base.fills`,
   `avatar.faces`). No other dictionary entry changes.

## Readings recorded

- **"8 screen pixels from the toolbar"** is the distance between the border box of the bar and the
  border box of the palette, measured at the edge the palette faces.
- **"Below it when there is no room above"** means the natural palette does not fit above with the
  gap and the board margin; the palette then opens below and scrolls when that side is short too.
  The bar itself is placed from its own height only (decision 7).
- **"The toolbar keeps the size it has with every palette closed"** includes its place: the palette
  is out of the flow, so `getBoundingClientRect` of the bar is identical before and after.
- **A press on the trigger while its palette is open** is left to the trigger (the palette ignores
  it), so the same button closes it.

## Alternatives and trade-offs

- **A global "open palette" store.** Rejected: one state per bar already gives "at most one", and a
  second source of truth would have to be kept in step with the bars the page shows.
- **Keeping the menus and only moving them out of the flex flow.** Rejected: the closing rules,
  the keyboard and the accessibility would still be written once per menu; the component is what
  makes them equal everywhere.
- **A portal for the palette.** Rejected: it would break "follows the toolbar" and the board area's
  clipping and coordinates.
- **A `role="group"` element rather than a `<fieldset>`.** Rejected after the linter: the same role
  on a `<fieldset>` is the semantic element, and the bars already use fieldsets for their groups.

## Consequences

- `src/app`: `SubPalette.tsx`, `palette/place.ts` (with its Vitest), `ColorPalette.tsx`,
  `FontPalette.tsx`, `FillPalette.tsx` and `FillSwatch.tsx`; `ColorMenu.tsx` and `FontMenu.tsx`
  are deleted; `ShapeToolbar`, `BaseToolbar`, `PostItToolbar`, `AvatarToolbar` and
  `text/TextToolbar` hold one open-palette state each.
- `src/i18n`: `base.fill` in both dictionaries; nothing else.
- No `crates/`, `electron/`, file-format, clipboard, menu or parity-fixture change.
- Tests: the new "Every sub-menu of a toolbar opens in a secondary palette" scenarios in
  `e2e/shape-toolbar.spec.ts`, and the new or updated scenarios of `base-toolbar`, `text-style`,
  `post-it`, `free-text`, `rich-text`, `avatars` and `i18n`; the tests that press a fill swatch or
  open a menu gained the press that opens the palette, with the same intention.
