# Proposal

## Why

The owner runs unFIX workshops and presents with the editor: to talk about a Crew Type, a Forum Type or a Participation Level, they need the **official card** on the board, not a redrawn one. Today the only way is to import a picture by hand. The owner decided (2026-10-26, decision 0027) to bundle the official English and French cards and to add one button that puts them on the board, shown with the attribution that their license asks for.

## What Changes

- **A "Cards" button** in the Notes group of the palette (after the Post-it, the free Text and the legend) opens a modal **dialog** with one tab per deck (eight decks: Crew Types, Forum Types, Base Types, Dependency Breakers, Role Attributes, Participation Levels, Teaming Options, Time Commitments, each with its introduction card) and one thumbnail per card, in the language of the document.
- **A click on a card** puts it on the board at the center of the view (each next one cascaded by 24 units); **"Add the whole deck"** puts the deck in a grid of four columns centered on the view. The dialog stays open until it is closed. One undo step per click and per deck.
- **A new kind `card`**, a row of the table of definitions built on the `image` kind of `image-import`: the card picture is copied into the document as an ordinary asset (the file stays self-contained), the card is 200 units wide by default, resizable keeping its ratio, contained like an image, and drawn with a **thin banner strip under the picture** ("Official unFIX card · © M3K · CC BY-NC-SA", in French "Carte officielle unFIX · © M3K · CC BY-NC-SA", in the language of the document). The banner is drawn by the application, always shown, follows the size and is part of the exports.
- **The cards are bundled**: 82 English and 79 French PNG (740 by 740) copied from `unfix/cartes/{en,fr}/` into `assets/cards/{en,fr}/<deck>/`, loaded on demand (never with the page) and shipped in the packages. A data module, the **catalog**, lists the decks and the cards (number, EN and FR file, EN and FR titles); a unit test keeps it and the files in step.
- The **credits** of the Help dialog get one entry for the official cards (© M3K, CC BY-NC-SA, link); `assets/README.md` records the origin, the attribution and the license.
- The code of `image-import` is **reused, not copied** (owner's instruction, 2026-10-29): the one placement function is extended (a kind, a "stack" cascade that skips the places already taken, a grid, one undo step) and the one picture-drawing function draws the strip it already has a hook for. No second shape pipeline.
- The Dutch cards and the card backs are not bundled; `unfix/` stays read-only.

No breaking change: a document without a card is written exactly as before, and the format version stays 1.

## Capabilities

### New Capabilities

- `unfix-cards`: the Cards button and dialog, the catalog of decks and cards, adding one card or a whole deck to the board, the card shape with its banner, the loading on demand of the bundled files, undo and redo, copy and paste, the export of a card.

### Modified Capabilities

- `image-import`: the placement of images is shared with the cards (a kind, a grid, a cascade that skips taken places); the images keep their behavior.
- `icon-toolbar`: the Notes group of the palette gets the Cards button after the Legend button.
- `shape-definitions`: the table holds 44 kinds (16 hidden), and the kinds that show an asset are two, the image and the card.
- `help-dialog`: the Licenses and credits tab lists eight credits, the official cards being one.
- `desktop-packaging`: the package carries the official cards and their notice, and the packaged app adds a card.
- `i18n`: the Cards button, the dialog, the deck names, the card title and the banner are named in both languages; the counts of kinds and credits move.
- `document-file`: a card travels in the file as a shape that names an asset, and a card that names an undeclared asset is refused.

## Impact

- **Rust**: `crates/board-model` (one row `card`, `ImageSpec` gets a strip, a grid and a stacking flag), `crates/board-core` (`place_images` extended, `PlaceImages` input extended), `crates/board-file` (nothing in the codec: it already writes the assets that a shape names), `crates/board-wasm` (types).
- **Page**: `src/app/cards/` (catalog, lazy URL table, dialog), `src/app/board/image-layer.ts` (the strip), `src/app/board/gateway.ts` (add a card, add a deck), `src/app/paletteGroups.ts` and `Palette.tsx` (the button), `src/app/help/credits.ts`, `src/i18n/` (fr, en).
- **Shell**: no new `HostAdapter` function (the card files are read from the application protocol like the page, `connect-src 'self'` already allows it); the credits link goes through the existing `openExternal`.
- **Assets and packaging**: `assets/cards/` (about 35 MB added to the repository and to each package), `assets/README.md`, `AGENTS.md` and the `unfix-model` skill already carry the exception (decision 0027), `vite.config.ts` (the notice), `electron-builder.yml` (no change expected, `dist/**` is already shipped).
- **Docs**: decision record `docs/decisions/NNNN-unfix-cards.md` written during apply (next free number), with its row in `docs/decisions/README.md`.
- **Tests**: Vitest (catalog, credits), `cargo test` (placement), Playwright (`e2e/unfix-cards.spec.ts`, shared helpers of `e2e/helpers/images.ts`), the packaged smoke.
