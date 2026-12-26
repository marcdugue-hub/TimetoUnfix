# Proposal

## Why

The documents page shows its sections as white cards on the page background (change `themed-documents-page`, issues #309 and #310), but the privacy page still sets its text straight on the page background, so the two online pages a visitor moves between do not look alike (issue #335).

## What Changes

- The privacy page wears the card treatment of the documents page: the page on the alternate background colour (`--ttufx-color-background-alt`), and each of its eight sections (What is stored, What it is used for, Where, How long, Backups, Cookies, Deleting your data, Contact) a card with the surface colour, the border colour, the card radius and the card shadow of the tokens.
- The logo and the title "Privacy" stay above the cards, on the page background.
- Tokens only: no new raw colour, radius or shadow, and no new token. Text, links and the order of the sections stay as they are.
- The cards hold in the neutral default theme and in the example theme of `deploy/theme/`, every text on a card at WCAG AA (4.5 to 1), and at a phone width (390 pixels) without horizontal scrolling.
- Visual check before merge: the existing screen `privacy` (1280×800, default and themed) and a phone-width capture of the same page in both looks.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `privacy`: a new requirement, "The privacy page shows its sections as cards", for the look of the page; the facts, the texts and the links of the existing requirements do not change.

## Impact

- `src/app/theme/screens.css`: the rules of `.privacy-page`, `.privacy-section` and its heading (tokens only, checked by `src/app/theme/screens.test.ts`).
- `src/app/account/PrivacyPage.tsx`: unchanged unless a wrapper class is needed (design D1 says none is).
- `e2e/privacy.spec.ts`: three new tests; no existing test changes.
- Online page only: no desktop shell, no `HostAdapter`, no server, no Rust, no undo step (the page has no gesture).
