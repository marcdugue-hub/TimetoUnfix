# Design

## Context

- Decision 0027 (owner, 2026-10-26) bundles the official cards: `unfix/cartes/en/**` (82 PNG) and `unfix/cartes/fr/**` (79 PNG), eight decks, 740 by 740 pixels, copied into `assets/cards/{en,fr}/<deck>/` with the same file names. The French set lacks the three blank Role Attributes cards (`135-your-role-1.png` to `137-your-role-3.png`, `unfix/cartes/README.md`); the Dutch cards (`nl/`) and the backs (`dos/`) are not bundled. The cards carry the attribution duty of CC BY-NC-SA (`unfix/10-sources-et-limites.md`); the rights are the owner's to review before the repository goes public (decision 0027).
- `image-import` (merged) is the model, and its design (D12) left the pieces for this change. What exists and is called here:
  - `BoardGateway.addImageAsset(bytes)` (the `prepare_image` of `board-wasm`): validates, strips, hashes and stores the bytes in the session, answers `{ assetId, fresh, mime, width, height }`. Called unchanged for a card file.
  - `BoardGateway.placeImages(items, at?)` and the input `PlaceImages` (`crates/board-core/src/input.rs`), `Editor::place_images` and `Editor::place_images_at_view` (`editor_image.rs`), `Layout::{Cascade, Grid}` and `fit_longer_side` (`placement.rs`), `centers()`: one undo step, parent by `parent_for`, paint order by `paint_index(def.layer)`. `Layout::Grid` exists and is covered by `cargo test` only; this change gives it its first caller.
  - `drawImage(box, url, options)` of `src/app/board/image-layer.ts`, whose `ImageOptions.strip` (`{ height, text? }`) is the hook that was left for the cards; `scene.ts` is the only caller on the board, and the export reuses the scene's drawing.
  - `ImageUrls` (blob URL cache keyed by asset id), `sniffMime`, the copy and paste rules (`paste` drops a shape whose definition has `image` and whose asset the session lacks), the codec rules of `document-file` (the assets that a shape names are written; a shape that names an undeclared asset is refused), `readImageFiles` and the test helpers `e2e/helpers/images.ts`.
- The table of definitions (`crates/board-model/src/definitions.rs`) is the only place that knows a kind; rules read properties, never the key (decision 0028). The `image` row: `Family::Note`, hidden, `Primitive::Rect`, layer 90, contained and not a container, hit on its whole surface, no text, no shadow, not rotatable, resizable, `keep_own_ratio`, `image: Some(ImageSpec { max_side: 400, cascade: 24 })`. The table holds 43 kinds, 28 in the palette.
- The side palette is `Palette.tsx` over `paletteGroups.ts`; the Legend button (`palette-legend`) is the model of a command in the Notes group (an icon button, never pressed). The Help dialog (`src/app/help/HelpDialog.tsx`) is the model of a modal dialog: a native `<dialog>` opened with `showModal()`, tabs, focus trap, Escape, focus back to the opener.
- The language of the document is the language of the window (`gateway.language`, the document's `language` field or else the host locale; `i18n`, `document-file`). Interface text goes through `src/i18n/`.
- `HostAdapter` is the only seam to the shell. The Content Security Policy of the packaged app is `default-src 'none'`, `img-src 'self' blob:`, `connect-src 'self'` (`electron/csp.ts`): the page may read its own files with `fetch` and draw them.

## Goals / Non-Goals

**Goals:**
- Put an official card, or a whole deck, on the board in one gesture, in the language of the document, with the attribution always visible.
- Add as little code as possible: a card is an image with a banner (owner's instruction, 2026-10-29). Every behavior of an image comes from the `image` machinery through the table.
- Keep the page light: the 161 PNG are never in the main bundle and are fetched only when a card is shown or added.

**Non-Goals:**
- No Dutch cards, no card backs, no other official image.
- No search or filter of the cards, no drag from the dialog to a chosen point, no "replace this card by its other language", no editing of the banner text or hiding of the banner (it carries the attribution).
- No new `HostAdapter` function, no new IPC, no menu entry, no keyboard shortcut for the button.
- No unFIX rule: a card is a free picture; the product lets the user do anything (`openspec/config.yaml`). The unFIX content of the cards is cited by path (`unfix/cartes/README.md`, `unfix/12-ce-que-les-cartes-precisent.md`), never copied into specs.
- No lossy optimization of the PNG.

## Decisions

### D1. Reuse map: what is called, what is extended, what is new

| Need | Existing piece (`image-import`) | What this change does |
|---|---|---|
| Store the card picture as a document asset | `BoardGateway.addImageAsset(bytes)` → `prepare_image` | **Called unchanged** (a card PNG goes through the same sniffing, strip and hash; a card of the two languages with equal bytes would be one asset). |
| Create the shapes, one undo step, parent, paint order, selection | `Editor::place_images` | **Extended**: it places the kind named by the input (default `image`), the box of the kind gets a strip (D3), the layout gets a third variant (D4). |
| Place at the center of the view | `Editor::place_images_at_view`, `Input::PlaceImages` | **Extended** with `kind` and `layout`. |
| Grid of several images in one step | `Layout::Grid`, `centers()` | **Called** (first caller); the numbers come from the definition. Already covered by `cargo test`; one test is added for the card sizes. |
| Draw the picture | `drawImage(box, url, { strip })` | **Extended**: the strip hook gets its drawing (D5). |
| Load the picture for the board | `ImageUrls`, the scene's image source | **Called unchanged** (the card asset is an ordinary asset). |
| Copy, paste, duplicate, save, open, export | rules keyed on `definition.image`, `Shape.asset`, `drawImage` | **Nothing changes**: they read the property, and the card row has it. Tests are added, the code is not. |
| Resize keeping the ratio | `ResizeSpec.keep_ratio: Some(r)` (fixed ratio per kind, as the stars) | **Called**: the ratio of a card is fixed by the row (D3). `keep_own_ratio` is not needed. |
| Tests | `e2e/helpers/images.ts`, `e2e/helpers/editor.ts` | **Shared**: the new spec imports `readShapes`, the assets reader and the pixel helpers; one helper file `e2e/helpers/cards.ts` adds only what is card specific (open the dialog, add a card, the catalog). |
| New | | The catalog, the lazy URL table, the dialog, the banner text and its fit, the stack cascade rule, the assets and their credits entry. |

No rule of `image-import` needed a copy. `keep_own_ratio` (a ratio read from the picture at the start of a resize) is not used by a card: all cards are square, so the card box has one fixed ratio.

### D2. The kind `card`: one row, no new pipeline

A row `card` in `definitions.rs`, a copy of the `image` row except: `key: "card"`, `name_key: "kind.card"`, `keep_own_ratio: false`, `keep_ratio: Some(1.0 / 1.07)` and `image: Some(ImageSpec { max_side: 200.0, cascade: 24.0, strip: 0.07, stack: true, grid: Some(GridSpec { columns: 4, gap: 24.0 }) })`; the `image` row gets `strip: 0.0`, `stack: false`, `grid: None`. The table goes from 43 to 44 kinds, 16 of them hidden. The layer stays 90 (the paint layer of the images, below the Post-it), contained by the topmost container under its center, contains nothing, no footprint, hit on its whole surface, no text, no shadow, not rotatable, no legend heading. The card keeps its size when its Base is scaled (the branch that tests `keep_ratio.is_none()` already skips it). No rule reads the key `card` or `image`.

`ImageSpec` new fields are data of the table, as `max_side` and `cascade` are: `strip` (the height of the banner as a fraction of the height of the picture), `stack` (a cascade that skips the places already taken, D4) and `grid` (the columns and the gap of a grid placement, `None` for a kind that has none).

### D3. The box: the picture plus the strip, a fixed ratio

The owner's numbers are "200 by 200 units by default" and "a thin banner strip under the image (about 7 % of the card height)". The simplest reading that keeps the picture whole and square is: **the picture is 200 by 200 and the strip is added under it**, 14 units high (7 % of the picture), so the box of the shape, which is what is selected, moved, aligned and exported, is **200 by 214**. The strip is part of the box and follows every resize: the box ratio is fixed at 200:214 (`keep_ratio: Some(1/1.07)`, the way the stars keep a square), the picture takes the top `h / 1.07` and the strip the rest. A corner drag keeps the ratio, the minimum width is 24 (the height follows the ratio, 25.68). This is a choice made without the owner (the brief can also be read as a 200 by 200 box with the picture squeezed to 200 by 186); it changes three numbers of the row if the owner prefers the other reading.

`place_images` computes the picture size as today (`fit_longer_side(740, 740, 200)` → 200 by 200), then the box height as `h * (1 + strip)`. The cell of a grid is the box. The natural size of the PNG is read by `prepare_image`, so a replaced card of another size would still give a longer side of 200.

### D4. Placement: one click, one deck

Both gestures call `BoardGateway.placeImages` after `addImageAsset`, with new optional fields on the input `PlaceImages`: `kind` (the key of the kind to create, default `image`; an unknown kind or a kind without `image` places nothing) and `layout` (`"cascade"` default, `"stack"`, `"grid"`).

- **One card**: `layout: "stack"`. The first card is centered on the center of the view. The anchor is shifted by `cascade` (24) right and down for as long as a shape of the same kind has its center on it (within 0.01 unit), so three clicks give centers at `c`, `c + 24`, `c + 48`, and a card that the user moved away leaves its place free. The rule is stateless (it reads the document), so it survives undo, redo and replay, and a pan between two clicks starts a new stack at the new center. The images keep `"cascade"`: importing the same PNG twice still stacks both at the center (existing scenarios), the stack rule is a property of the kind (`stack`) and not of the image.
- **A deck**: `layout: "grid"`, the items in the order of the catalog (introduction first), 4 columns and a 24 unit gap from the definition, the grid centered on the center of the view (`centers()` as written). All the cards are selected, one undo step. A deck is not stacked on a former deck: it is a block placed at the center, as the brief says.
- The picture bytes of a deck are read one after the other (at most 20 files); the placement happens once, after the last, so a read error leaves the document untouched (D6).

The core still hashes and parses nothing and has no clock (`layering.rs`); the input names assets the session already holds. The log carries `PlaceImages` with `kind` and `layout` as any input; an old log (no field) replays as before, so **no parity fixture is regenerated**.

### D5. The banner: drawn by the application, from the one drawing function

`drawImage(box, url, { strip })` draws the picture on the top `h / (1 + strip)` of the box and, when `strip` is given, a rectangle on the rest with the text. `scene.ts` passes the strip when the definition of the shape has `image.strip > 0` (`{ height, text }`, the text from `t('card.banner')`, the language of the window at draw time), so the board and the export draw the same thing and a change of language rewrites the banner without touching the document. The strip is a neutral light grey (`#e6e6e6`, distinct from the board `#f2f2f2`) with a thin top line, the text in `#404040` in Inter, centered, on one line. **Fit**: the font size is the smaller of 60 % of the strip height and the size at which the line fits the width minus two paddings of 4 units, estimated from the length of the text (an average advance of 0.55 em); never below 4 units. No measure of the DOM is needed, so the export (which draws off screen) gives the same line. The banner is part of the card, so it has no test id of its own beyond `data-part="card-banner"`, and no setting hides it.

The English text is "Official unFIX card · © M3K · CC BY-NC-SA" and the French one "Carte officielle unFIX · © M3K · CC BY-NC-SA" (`card.banner`). The card picture is chosen at add time (D6); the banner follows the language at every draw. A document opened in the other language therefore shows the picture it was given and the banner of its window, and the file stores neither.

### D6. Loading on demand, from the application protocol

- **Files**: `assets/cards/{en,fr}/<deck>/NNN-name.png`. They are copied from `unfix/cartes/` byte for byte (`cp -p`), with no tool run on them: `oxipng`, `optipng` and `zopflipng` are not installed on the owner's machine. If one is available when the apply step runs, a lossless pass (`oxipng -o 4 --strip safe`) is allowed and its saving is written here and in `assets/README.md`; a lossy pass never is. Largest file today: under 400 KB.
- **URL table**: `src/app/cards/urls.ts` holds `import.meta.glob('../../../assets/cards/**/*.png', { eager: true, query: '?url', import: 'default' })`, mapping a path to the hashed URL Vite emits (in `dist/assets/` for the build, the files themselves in dev). It is a module of its own that the dialog loads with `import('./urls')` the first time it opens, so the main chunk holds neither the table nor a card; the page requests no card before the dialog is opened, and the dialog requests only the thumbnails of the shown tab (`<img loading="lazy">`, rendered for the active tab only).
- **Adding**: the gateway receives a card id, resolves its URL for the language of the document, `fetch`es the bytes (`connect-src 'self'` already allows it; no change of the policy), calls `addImageAsset` and `placeImages`. A failed fetch or an asset refused by `prepare_image` aborts the whole gesture before any placement and shows the alert `error.cardUnavailable` in the dialog's own message line, with no shape and no undo step.
- **Fallback**: a card whose catalog entry has no file for the language (the three blank role cards in French) uses the English file in both the thumbnail and the shape; the banner stays French. The catalog says it with `fr: null`.
- **Package**: `dist/**` is already in `electron-builder.yml` `files`, so the PNG travel in `app.asar` with no change of the packaging configuration. The package grows by the size of `assets/cards/` (about 39 MB on disk before compression by `du`, about 35 MB of data, as decision 0027 says; the dmg, the NSIS installer, the AppImage and the deb add what their compression saves, little on PNG). `THIRD_PARTY_NOTICES` gets a block for the cards (origin, copyright, license, link), written by the same Vite plugin as the other notices.

### D7. The catalog: one data module, one unit test

`src/app/cards/catalog.ts` exports `DECKS: Deck[]`, in the order of `unfix/cartes/README.md`: Crew Types, Forum Types, Base Types, Dependency Breakers, Role Attributes, Participation Levels, Teaming Options, Time Commitments. A `Deck` is `{ id (the directory name), names: { en, fr }, cards: Card[] }`; a `Card` is `{ number: number | null (null for the introduction), file (the file name, equal in both languages), en: boolean, fr: boolean, titles: { en, fr } }`, with the titles of the README tables. 8 decks, 82 cards (8 introductions and 74 cards: 7, 10, 4, 20, 19, 6, 4, 4). The catalog is typed data, imported by the dialog and the gateway, free of any value import from the core (`src/layering.test.ts`).

`src/app/cards/catalog.test.ts` (Vitest, Node) checks: every file a card claims exists under `assets/cards/<lang>/<deck>/`; every PNG found under `assets/cards/` is claimed by a card; the counts (82 EN, 79 FR); the numbers are unique within the catalog; the titles are non-empty in both languages; the order of the decks. Because the test reads the disk and the catalog is hand-written data, a card added or removed on one side fails it.

### D8. The dialog

`src/app/cards/CardsDialog.tsx`, a native `<dialog>` opened with `showModal()` exactly like the Help dialog (focus trap, Escape, focus back to the Cards button, board inert, no undo step for opening or closing), but **not centered**: it is docked to the right edge, at most 40 % of the window wide (and at least 320 units), so that the center of the view, where the cards land, stays visible and un-dimmed (`::backdrop` is transparent). The structure: a title, the close button, a tab list with one tab per deck (the deck name in the language of the document; the other language as the tooltip), a panel with a scrolling grid of thumbnails (one button per card, with the card title as its accessible name and tooltip, `data-testid="card-<deck>-<number or cover>"`), and the "Add the whole deck" button (`cards-add-deck`) under the grid. The tabs use the same arrow-key pattern as the Help dialog. The dialog stays open after an add; the focus stays on the pressed button. A message line (`role="status"`) shows the unavailable-card alert. The Cards button is `palette-cards`, an icon button of the Notes group after the Legend button, never pressed; its pictogram is the Lucide `layout-grid`-family icon or the closest card-like glyph, stored in `assets/pictos/` with its row in `assets/pictos/README.md` (ISC, never an Office icon).

The first tab is selected every time the dialog opens (as the Help dialog). The dialog does not take over an open text edit: pressing the button ends the edit as any press on the palette does.

### D9. Strings, credits

- `src/i18n/`: `toolbar.cards` ("Cards" / "Cartes"), `cards.title` ("unFIX cards" / "Cartes unFIX"), `cards.close`, `cards.addDeck` ("Add the whole deck" / "Ajouter tout le jeu"), `cards.deckLabel` (the accessible name of the tab list), `card.banner`, `kind.card` ("Card" / "Carte"), `error.cardUnavailable`; the deck names and the card titles are catalog data in both languages (they are the names the cards print, `unfix/cartes/README.md`; unFIX terms of the English names stay English in French where the French cards keep them, `i18n`).
- `src/app/help/credits.ts`: one entry `cards` after `unfix`: name "Official unFIX cards", source "unFIX / M3K (© M3K)", license "CC BY-NC-SA", link `https://unfix.com/`. The existing test (`credits.test.ts`) that reads `assets/README.md` for each license also checks the row. The link is the site of the publisher (the same as the unFIX credit): no official download address of the cards is known to the project, which is recorded here for the owner to correct.
- `assets/README.md`: a row `cards/` (origin `unfix/cartes/{en,fr}/` taken from the unFIX training material; author unFIX / M3K; license CC BY-NC-SA; bundled; the Microsoft Office pictograms printed on the cards, decision 0027) and its attribution text.

### D10. Shell-dependent parts, through the HostAdapter

None. The card files are application files, read by the page from its own origin (`app://` in the desktop app, the dev or preview server in the web build), as the fonts and the WASM file are. The only host call is the existing `openExternal` of the credits link. The Content Security Policy does not change (`img-src 'self' blob:` already draws the thumbnails and the board pictures, `connect-src 'self'` already lets the page read a card). The unit test of the policy (`electron/csp.test.ts`) stays as it is.

### D11. Undo, redo, copy, save

- One click is one `PlaceImages` input, so one history entry (`creation_entry`, the entry of a paste); one deck is one entry. Undo removes the cards and selects nothing (editor rule), redo brings them back. The asset stays in the session after an undo and the save drops the assets that no shape names (`document-file`), so an undone card leaves no file in the archive.
- A copied card pastes as a card (the kind and the asset travel in the clipboard text); a card pasted into a window whose document does not hold the asset is dropped silently, as an image is (`image-import`, "Copy, paste and duplicate keep the image"). This is inherited, not written.
- Save and open: `document.json` holds `kind: "card"` and `asset`, the archive holds the PNG under `assets/<sha256>.png`. A document without a card is unchanged and the format version stays 1.

### D12. Tests

- Vitest: the catalog (D7), the strip fit function (`image-layer` or a new `banner.ts` pure function: text, width, height → font size), the credits (eight, in order, the cards entry reads `assets/README.md`).
- `cargo test`: the `card` row (44 kinds, 16 hidden, only the image and the card show an asset), `place_images` with `kind: card` (box 200 by 214), `Stack` (skips taken places, ignores other kinds and a card elsewhere), `Grid` with the card boxes (4 columns, 24 gaps, centered), one history entry per call, an old log replaying as before; the layering test keeps passing.
- Playwright (`e2e/unfix-cards.spec.ts`, one test per scenario, name `<Requirement> › <Scenario>`): shares `e2e/helpers/images.ts` and `editor.ts`; the existing specs `shape-definitions`, `icon-toolbar`, `help-dialog`, `i18n`, `document-file` and `legend` are edited where a count moves (44 kinds, 16 hidden, eight credits, the new button), each with the same intention and the reason in the commit.
- Packaged smoke (`e2e-packaged/`): open the dialog, add a card, read its banner.

### D13. Decision record

During apply: `docs/decisions/NNNN-unfix-cards.md` (next free number; the next one after the highest in `docs/decisions/README.md`), with its row in the index. It records D1 (reuse), D3 (box), D4 (stack), D6 (loading, package) and refers to 0027 for the bundling itself.

## Risks / Trade-offs

- [The box is 200 by 214, not 200 by 200] → recorded as a choice (D3); a three-number change of the row if the owner prefers the other reading.
- [About 35 MB more in the repository and in every package] → accepted by the owner (decision 0027), loaded on demand, lossless optimization if a tool is available (D6), size written in `assets/README.md`; a clone is slower, the Git history keeps the files forever (a later removal does not shrink it).
- [The licenses of the cards are to be reviewed before the repository goes public] → decision 0027 states it; the banner and the credits carry the attribution; the apply step touches no `unfix/` file.
- [The pictograms printed on the cards come from the Microsoft Office icon library] → the cards are shipped as images, the application never reuses those pictograms (decision 0027, 0004); stated in `assets/README.md`.
- [161 tiny JS modules if the glob were lazy] → the table is one eager glob inside one lazily imported module (D6), one chunk of 161 strings.
- [A deck of 20 cards read in sequence is slow on a slow disk] → 20 reads of at most 400 KB from the application files; the gesture is one input at the end. If the apply step measures more than a second in the packaged app, the reads move to `Promise.all`.
- [The stack rule reads the whole document at each click] → it looks at the shapes of one kind within one point; a document has a few hundred shapes.
- [A banner of 14 units is small at low zoom] → it is drawn at its size and fits the strip, the user can enlarge the card; it is always there, which is the point (the attribution).
- [The banner text estimate (0.55 em per character) is not a measure] → it is conservative for Inter on this string; a Playwright scenario checks that the text stays inside the strip at the default size and after a resize.
- [`openExternal` link for the credit is the publisher's home page] → noted for the owner (D9).

## Choices made without the owner (the run is autonomous), to review

1. The box is 200 by 214 (picture 200 by 200 plus a 14 unit strip), D3.
2. The stack of repeated clicks is stateless and skips the places taken by a card, D4; the images keep their own cascade.
3. The dialog is docked to the right, un-dimmed, so that the center of the view stays visible, D8.
4. The tab shows the deck name in the language of the document, the other language in its tooltip, D8.
5. A card with no file in the French set (three blank role cards) shows the English picture with the French banner, D6.
6. Undo, redo and the other keys of the board do not act while the dialog is open (the Help dialog rule); the user closes it to undo.
7. The credits entry links to `https://unfix.com/` and sits right after the unFIX credit, D9.
8. The font is Inter, color `#404040`, strip `#e6e6e6`, D5.
9. The files are copied unchanged; a lossless pass only if a tool is installed, D6.

## Open Questions

- The exact pictogram of the Cards button (any ISC or MIT glyph of Lucide or Tabler that reads as a card or a deck; the apply step picks one and writes its row).

## Choices made during apply

The run was autonomous; these choices were made when the code met the design and are recorded in
`docs/decisions/0055-unfix-cards.md`.

- **Reuse map as built.** `Editor::place_images` takes the kind (its public signature gained one
  argument, `tests/images.rs` only names `image`), `Layout` gained `Stack`, `Input::PlaceImages`
  gained the optional `kind` and `layout` (a new `PlaceLayout`), `ImageSpec` gained `strip`, `stack`
  and `grid` (`GridSpec`). Called unchanged: `addImageAsset`, `ImageUrls`, the copy, paste, codec and
  SVG export rules. Extended: `drawImage` (the strip), the PNG export (the picture in the top of the
  box and the banner as SVG after it: without it a card was stretched over the whole box), the
  scene (it passes the strip and redraws the cards when the language changes). New: `banner.ts`, the
  catalog, `urls.ts`, the dialog, `addCard` and `addDeck` of the gateway.
- **Banner font and floor.** The strip uses the system font stack of the legend and not Inter, so
  that the export needs no embedded font; the font size has no floor of 4 units, because the spec
  says the text stays inside the strip at every size, and a card of 24 units cannot hold 41
  characters at 4 units. The padding is 2 % of the width so that the fit scales with the card.
- **Corner drags.** A corner handle of a fixed-ratio box follows the diagonal (rule of the core for
  every kind with a ratio). The two scenarios that said "100 pixels to the right" and "doubles the
  width" now drag along the diagonal (100 right and 107 down, 200 right and 214 down), which gives
  the sizes the scenarios always announced (300 by 321 and 400 by 428).
- **Paint order of the export.** The card has the layer 90, below the Post-it at 100, so the scenario
  "a Post-it and a card over it" could not hold; it now says the card comes after the Crew bar and
  before the Post-it in the file, as on the board.
- **Dev server and the `?url` modules.** `vite dev` serves each `import.meta.glob(..., { query:
  '?url' })` entry as a module request whose path is the PNG path. The dev tests that count
  requests ignore the `?url` modules (the real pictures are images and `fetch`), and the build test
  (`e2e/unfix-cards-build.spec.ts`, a production build served by `vite preview`) checks the real
  output: 161 files, none named in the first chunk.
- **Thumbnails.** The buttons are drawn at once and their pictures after the table of addresses
  has loaded, so a test never sees an empty tab.
