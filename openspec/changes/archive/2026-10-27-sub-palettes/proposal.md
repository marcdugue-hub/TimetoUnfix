# Proposal

## Why

Every toolbar of the board opens its options inside itself: a click on Font, Text color, Icon
color, the fill of a Base or the avatar face adds a list or a grid to the bar, so the bar grows,
moves its buttons and covers the shape it belongs to. The same options therefore feel different
from one toolbar to the next, and the bar jumps under the pointer at the exact moment the user is
aiming at a button. One floating palette, reused everywhere, keeps the toolbar still and gives
every option list the same place, the same closing rules and the same keyboard support.

## What Changes

- One reusable **secondary palette**: a floating panel drawn in screen pixels, right above the
  toolbar that opened it, below it when there is no room, 8 screen pixels away, kept inside the
  board and following the toolbar when the camera moves. The toolbar keeps the size it has with
  every palette closed, and its button stays marked while the palette is open.
- The palette closes on a choice (one undo step, as today), on Escape, on a press elsewhere on the
  board or on another toolbar button, on a change of the selection and when a gesture starts. At
  most one palette is open at a time.
- It works with the keyboard (focus moves into it, Tab and the arrows move, Enter or Space
  chooses, Escape closes and returns the focus to the button), has an accessible name and a
  tooltip in the language of the interface, and carries one `data-testid` per palette.
- The options that grew a toolbar move into it: Font, Text color and Icon color everywhere they
  exist (shape, Base, Post-it, free text, open text, avatar), the **fill of a Base** (one fill
  button showing the current fill instead of seven inline swatches) and the **face grid of an
  avatar**. The four Base type buttons, the Turf type buttons, the avatar role and name controls,
  the reset button and the format buttons of the open text stay inline.
- The "no fill" swatch is now an explicit mark: a white square crossed by a diagonal bar, on the
  fill button and in the fill palette. The fill palette offers the same seven swatches as today
  (white, five greys, no fill) and not the twelve disc colors.
- Every existing action, accessible name and tooltip is kept. The `data-testid` of a menu that
  becomes a palette changes (`font-menu` to `font-palette`, `avatar-grid` to
  `avatar-face-palette`), the color palettes keep `color-palette`, and the new fill palette is
  `base-fill-palette`; the e2e helpers follow.

## Capabilities

### New Capabilities

None: the reusable palette is a behavior of the toolbars that already exist, and its rules belong
in `shape-toolbar`, which already owns the reusable color sub-menu that the Base toolbar shares.

### Modified Capabilities

- `shape-toolbar`: a new requirement defines the secondary palette that holds every sub-menu
  (placement, one at a time, closing rules, keyboard, accessible name, test ids), and the color
  sub-menu opens in it instead of growing the bar.
- `text-style`: the font list and the text color grid open in the secondary palette, with the
  same entries, order, marking and undo step.
- `base-toolbar`: the Base toolbar holds **one** fill button showing the current fill, which opens
  the fill palette of the seven swatches; the "no fill" swatch carries the diagonal mark.
- `post-it`: the text toolbar of a Post-it keeps its size, its two sub-menus opening in the
  secondary palette.
- `free-text`: the toolbar shared with the Post-it follows the same rule.
- `rich-text`: the formatting toolbar of an open text keeps its size; its Font and Text color open
  in the secondary palette without closing the edit mode.
- `avatars`: the face grid opens in the secondary palette, and a face choice closes it.
- `i18n`: the fill button and the four palettes are named in French and in English.

## Impact

- The page only, in the five toolbar components and a new shared palette component:
  `src/app/ShapeToolbar.tsx`, `BaseToolbar.tsx`, `PostItToolbar.tsx`, `AvatarToolbar.tsx`,
  `src/app/text/TextToolbar.tsx`, the shared `ColorMenu.tsx` and `FontMenu.tsx` (replaced by
  palette components), and `src/i18n/en.ts` and `fr.ts`.
- No core change: a choice is still one command to the gateway and one history entry in the core,
  so the one-undo-step rule and the document stay as they are. No document field, no file format
  change, no change to the parity fixtures.
- No shell-dependent part: nothing goes through the `HostAdapter`, the preload, the IPC handlers,
  the application menu or the Electron windows.
- The e2e tests of the five toolbars and of the i18n names gain the scenarios of this change; the
  tests that press a fill swatch or open the font list, the color grid or the face grid change
  only to open the palette first, and their names stay.
