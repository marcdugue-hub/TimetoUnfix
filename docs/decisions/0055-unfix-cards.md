# 0055 — The official unFIX cards on the board

- **Date**: 2026-11-04
- **Status**: Accepted pending the owner's review of the chosen values
- **Change**: `unfix-cards` (issue #89), after `image-import`
- **Builds on** 0027 (the official cards are bundled, owner), 0052 (`image-import`: the kind, the
  assets, the placement), 0028 (the role and the properties of a definition, never the key), 0039
  (the Help dialog, the model of the cards dialog) and 0041 (the language of the document)

## Context

The owner runs unFIX workshops and wants the official cards on the board for presentations.
Decision 0027 already bundles the 161 pictures (82 English, 79 French, eight decks) and requires a
banner with the attribution under every card. The owner's instruction of 2026-10-29: reuse as much
of `image-import` as possible and write as little new code as possible. A card is an image with a
banner, nothing more.

## Decisions

1. **Reuse map.** `addImageAsset` (the `prepare_image` of the binding) stores a card file as an
   ordinary asset, unchanged. `Editor::place_images` is the one function that places the shapes of a
   picture kind: it now takes the kind, and the input `PlaceImages` gets two optional fields,
   `kind` (default `image`) and `layout` (`cascade` default, `stack`, `grid`); an old log replays
   as before and no parity fixture was regenerated. `Layout::Grid` (written for this change by
   `image-import`, without a caller) has its first caller. `drawImage` draws the banner through its
   `strip` option, which `image-import` left as a hook. The copy, paste, duplicate, save, open,
   export (SVG) and undo rules read `definition.image` and `Shape.asset` and needed no change.
   Resize keeps a fixed ratio through `ResizeSpec.keep_ratio`, as the stars do. The only code
   outside a table row, a test or a data module: the banner function, the stack rule, the dialog,
   the gateway methods `addCard` and `addDeck`, and one change of the PNG export (below).
2. **A row of the table, three new data properties.** `card`: family Note, hidden, layer 90, the
   role of the image, no text, no shadow, no rotation, `keep_ratio` 200:214, minimum 24 by 25.68,
   `ImageSpec { max_side: 200, cascade: 24, strip: 0.07, stack: true, grid: 4 columns and a gap of
   24 }`. `ImageSpec` gains `strip`, `stack` and `grid` (the image row says 0, false, none). The
   table holds 44 kinds, 16 hidden. No rule reads the key `card`.
3. **The box is 200 by 214.** The brief says "200 by 200" and "a strip of about 7 % of the card
   height". The picture is 200 by 200 (the card pictures are square) and the strip is added under
   it: 14 units. The box that is selected, moved and exported is 200 by 214; the picture takes the
   top 100/107 and the strip the rest at every size. If the owner prefers a 200 by 200 box with a
   squeezed picture, three numbers of the row change. Corner drags follow the diagonal of the box,
   as the ratio rule of the core does for every kind; the scenarios of the spec say so.
4. **The stack of repeated clicks is stateless.** The next card goes 24 units right and down from
   the place of the call while a shape of the same kind has its center within 0.01 unit of it. It
   reads the document, so it survives undo, redo and replay; a card the user moved leaves its place
   free. The images never stack (`stack: false`): importing the same PNG twice still puts both at
   the center. A deck is a block centered on the view, never stacked on a former deck.
5. **The banner is drawn by the application.** `drawImage` draws a rectangle `#e6e6e6`, a thin
   line `#bfbfbf` on its top edge and one centered line of text `#404040`, fitted by a pure function
   (`banner.ts`: 60 % of the strip height at most, an average advance of 0.6 em, 2 % of the width
   kept at each end, never zero). Two departures from the design, to stay inside the strip at every
   size (the spec's rule wins): the font is the system stack of the legend and not Inter, so the
   export needs no font embedding, and there is no floor of 4 units (a card of 24 units has a
   strip of 1.7 units). The text follows the language of the window at every draw. The file holds
   no banner text. The PNG export drew a picture over the whole box, which would have stretched a
   card: it now draws the picture in the top of the box and the banner as SVG in the run after it.
6. **Loading on demand.** `urls.ts` holds one eager `import.meta.glob` of the PNG with `?url`; the
   dialog loads it with `import()` the first time it opens, so the main chunk holds neither the
   table nor a picture (a test of the production build checks it). Thumbnails are `loading="lazy"`
   and rendered for the active tab only. A card is read with `fetch` from the application's own
   origin; the Content Security Policy is unchanged. A card with no file in a language (the three
   blank role cards in French) uses the English picture. A failed read stops the gesture before any
   placement, drops the assets it took in, and shows `error.cardUnavailable` in the dialog.
7. **The dialog** is a native modal `<dialog>` like the Help dialog (focus trap, Escape, focus back
   to the button), docked to the right at most 40 % wide with a transparent backdrop, so the
   center of the view stays visible. It stays open when cards are added. The keys of the board do
   nothing while it is open (the page is inert), so undo needs it closed.
8. **Credits and notices.** A credit `cards` after the unFIX credit (the link is the publisher's
   home page, `https://unfix.com/`: no official download address of the cards is known, to be
   corrected by the owner). The `THIRD_PARTY_NOTICES` plugin writes the notice of the cards.
9. **Size.** The 161 files weigh 40,649,539 bytes (38.8 MiB), copied unchanged (no optimizer
   installed, none run). The unpacked macOS app grew from 266,284 KB (the package of `main` built
   on the same machine, `release/`) to 306,800 KB, see "Measured". The Git history keeps the files
   forever.

## Measured

- Unpacked macOS app before the cards: 266,284 KB (`du -sk`).
- Unpacked macOS app with the cards: 306,800 KB, that is 40,516 KB more (+15 %). `app.asar` goes
  from 3,469,724 to 44,200,111 bytes (the PNG are stored as they are, the asar does not compress).
  The dmg, the NSIS installer, the AppImage and the deb compress a little, PNG almost not at all, so
  each installer grows by about the same 40 MB.
- The repository grows by 40,649,539 bytes (161 files).

## Choices made without the owner

The box (3), the stateless stack (4), the right-docked dialog (7), the font of the banner (5), the
English picture for the blank role cards (6), the link of the credit (8), the wording of two
scenarios of the spec (diagonal drag, paint order of the export).

## Consequences

- A later picture kind (a logo, a stamp) is a row with an `ImageSpec`, no new pipeline.
- The cards are shown and exported with their attribution; the rights of the cards are to be
  reviewed before the repository goes public (0027).
