# 0027 - The official unFIX cards are bundled

**Status**: Accepted (owner, 2026-10-26); reviewed by the owner on 2026-12-02, kept when the repository went public (0099). Amends 0004.

## Context

Decision 0004 said that the official unFIX images are documentation only and are not bundled. The owner, who runs unFIX workshops, wants a button that puts the official cards on the board for presentations (change `unfix-cards` of the UI batch 2026-10-26). A card shown on the board has to be the official image: redrawing the cards would not be the same object for the people who see them.

## Decision

- The official cards in English and French (`unfix/cartes/en/**` and `unfix/cartes/fr/**`: 82 and 79 PNG images of 740 by 740 pixels, eight decks) are copied into `assets/cards/en/<deck>/` and `assets/cards/fr/<deck>/` and shipped in the application. The Dutch Base Types and the card backs (`dos/`) are not. `unfix/` stays read-only.
- Every card shown on the board carries a **thin banner drawn by the application** under the image (not baked into it): "Official unFIX card · © M3K · CC BY-NC-SA" ("Carte officielle unFIX · © M3K · CC BY-NC-SA" in French). It follows the size of the card, appears in the exports and cannot be switched off, because it carries the attribution.
- The credits of the help dialog list the cards with their license; `assets/README.md` records their origin.
- Every other official image (the diagrams of `unfix/images/`, the Miro export) stays documentation only and is never bundled.

## Risks the owner accepted

- The pictograms printed on the cards appear to come from Microsoft Office's icon library, whose license is limited to Microsoft applications (see 0004). The cards are shipped as images and the application never reuses those pictograms.
- The share-alike and non-commercial conditions of CC BY-NC-SA apply to the cards, not to the application code (a separate work, 0004). The project stays free and non-commercial.
- The repository is private. **Before it goes public** the status of the cards (and of `unfix/`, 0004) has to be checked again: going public exposes the files and the whole history.
- The cards add about 35 MB of images to the repository and to each package; they are loaded on demand, not with the page.

## Consequences

- `AGENTS.md`, `assets/README.md` and the `unfix-model` skill carry the exception.
- A unit test of `unfix-cards` keeps the catalog and the files of `assets/cards/` in step.
