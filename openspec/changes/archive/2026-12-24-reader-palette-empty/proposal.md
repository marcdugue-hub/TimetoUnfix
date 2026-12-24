# Proposal

## Why

Issue #383 (part of #343), a follow-up of #345 (change `page-tool-sets`). During that batch a desktop reader kept the Legend and Cards buttons of the palette, because neither creates anything for a reader. The owner reviewed the choice: a reader does not need them, and a palette holding one group of two buttons is noise on a page meant to be read.

## What Changes

- A page joined to an online board as a reader is offered **no palette button at all**: no Legend button, no Cards button, no tile, no Import image button. The palette is **not drawn** for a reader: no Facilitation tools group left alone, no empty panel.
- Everything else a reader has today stays: switching pages, zoom and pan, the zoom cluster with the laser pointer toggle and the Hand tool button as it shows them today, selecting existing elements as today. A reader still **sees** an existing legend and the cards already placed on the board; only the two buttons go.
- Guests and owners are unchanged: the tool sets of `page-tool-sets` still decide what they are offered, the Legend and Cards buttons included.
- The coordinator decision of 2026-12-23 ("readers keep the Legend and Cards buttons", design D4 of `page-tool-sets`) is reversed by the owner. The existing tests of that decision are rewritten to assert the buttons are absent; no other assertion is weakened.
- Review screenshots of the reader's board, in English and French, themed.

## Capabilities

### New Capabilities

### Modified Capabilities

- `icon-toolbar`: "A reader is offered no creation tool" drops the sentence that keeps the Legend and Cards buttons and its scenario "A reader keeps the Legend and Cards buttons"; the palette of a reader is not drawn; two guard scenarios fix what a reader keeps and what a guest keeps.
- `review-screenshots`: the reader board screens are declared.

`pages` needs no delta: its tool-set requirement already says a reader "SHALL be offered no family whatever the columns" and points to the `icon-toolbar` requirement. `legend` and `unfix-cards` describe nobody as a reader using their buttons (their only "reader" is the person who reads the board), so they need no delta either.

## Impact

- `src/app/paletteGroups.ts` (a reader gets no group), the comments of `src/app/Palette.tsx` and of `BoardPage.tsx`; no change in the Rust crates, the server or the file format.
- Tests: `src/app/paletteGroups.test.ts` and `e2e/page-tools-online.spec.ts` are rewritten; new guards in the same e2e file; a new screen test `e2e/screens/reader-board.screen.ts` and two entries of `e2e/screens/screens.ts`.
