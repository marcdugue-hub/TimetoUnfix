# 0089 — Page background: a background color per page, the grid dots following it

- **Date**: 2026-11-24
- **Status**: Accepted pending the owner's review (owner's decisions of 2026-11-22, issue #194)
- **Change**: `page-background` (issue #194, UI batch 2026-11-22)
- **Builds on** the pages of `pages-model` and `pages-ui`, the document colors of
  `document-colors` (0088) and the exports of `pages-export` and `presentation-pdf` (0083).

## Context

Every page was drawn on the same board grey `#f2f2f2` (V1, `unfix/02-lire-le-schema.md`), and every
export carried it. A workshop that keeps a "today" and a "target" page could not tell them apart at
a glance. The owner asked for a background color per page, the default unchanged.

## Decisions

1. **The model (design D1).** `Page.background` (`background`, `#rrggbb` in lower case) and
   `Page.background_ref` (`backgroundRef`, a slot from 1 to 6) are optional members of a page in
   `document.json`, written only when set; none is the default `#f2f2f2`. Both are read leniently
   (anything but a hex reads as the default, upper case is lowered, a reference outside 1 to 6 is
   ignored); at open, a reference whose slot is empty or holds another hex is dropped, and the
   board grey with no reference reads as the default, with no step. The hex stays the truth for
   drawing and for an older reader. The format version does not change.
2. **One input, one step that belongs to its page (D2, D3).** `SetPageBackground { page, color,
   slot }` records `Op::PageBackground`, applied to the page it names whether current or parked.
   The entry is stamped with **that page** (`History::record_on`): its undo and redo make that page
   current, so that the user sees what is undone (a rename's undo does not switch, because a name
   shows in the list from every page). Setting the background of another page never switches. A
   choice equal to what the page holds records nothing. A created page takes the background of the
   current page; a duplicate keeps its original's; the Apply of the document colors carries the
   backgrounds that follow a changed slot in its one entry of no page.
3. **The dots follow the background (D6).** One pure function `gridDotColor` (`src/app/board/
   grid-color.ts`), shared by the board and the SVG export: a grey whose WCAG contrast ratio with the
   background is that of `#c4c4c4` on `#f2f2f2` (about 1.558), darker from a relative luminance of
   about 0.179 up and lighter below; exactly `#c4c4c4` on the default, `#2f2f2f` on black,
   `#cfcfcf` on white. The OKLab lightness difference was rejected: the same difference gives a
   nearly invisible dot on black.
4. **The presentation (D7).** A slide shows the color of its page through the board behind the
   cover (the page of the slide is current); the cover around the frame stays the board grey, so
   that the slide keeps a visible edge on screen. The exports take the page's color as an input of
   the snapshot (whole drawing, selection, frame, every page, every slide of the PDF); the toggle
   off stays transparent; a document of default pages exports the same bytes as before.
5. **The background dialog (D9).** "Background color…" in the menu of actions of a page row, after
   Duplicate, opens a modal native `<dialog>` like the confirmation of a deletion: Default, the
   three neutrals, the twelve light tones, the filled document colors, the system color chooser
   (applied on its `change` event) and a hex field (applied with Enter, an invalid hex refused with
   a message), and Close. One choice is one step and closes the dialog; the focus returns to the row
   of the page. No HostAdapter, IPC or preload change.

## Consequences

- The menu of actions holds six actions: the tests that count them or walk past Duplicate were
  edited openly, with the same intention.
- No automatic change of text colors on a dark background (out of scope, decision of the owner).
- The recorded parity fixtures replay unchanged: every page they create has the default background.
