# Design

## Context

See proposal.md for the motivation and the owner's decisions (issue #194, brief of 2026-11-22). The state this change builds on:

- **The board grey is a constant in four places**: `PAGE_BACKGROUND` in `src/app/BoardPage.tsx` (the page `div` and the board `svg`), `BOARD_COLOR` in `src/app/export/svg.ts` (the background rectangle of an SVG, and through it the PNG and the PDF), `COVER` in `src/app/presentation/PresentationView.tsx` (the cover around a slide), and `GRID_DOT_COLOR` `#c4c4c4` twice, in `src/app/board/scene.ts` (the board pattern) and in `src/app/export/svg.ts` (the export pattern).
- **A page** is `Page { id, name, shapes, groups }` in `crates/board-model`; the gateway gets `PageInfo { id, name }` for every page from `Editor::page_infos` (`crates/board-core/src/delta.rs`).
- **Page operations** (`editor_pages.rs`) record `Op::PageCreate`, `PageDelete`, `PageRename`, `PageMove`; `History::record` stamps an entry with **no page** when it holds only page ops (`is_page_op`), so undoing a rename never switches page; an entry that edits shapes is stamped with the current page, and its undo makes that page current (`next_undo_page`).
- **Document colors** (change `document-colors`, decision 0088): slots on `Document.document_colors`, a reference per field in `Shape.color_refs`; `SetDocumentColors` records one entry of `Op::DocumentColors` plus `Op::PageShape` per rewritten shape on every page, stamped with no page; the open and the paste drop references that do not match.
- **Export of other pages**: the gateway reads every page in one synchronous pass by `switchPage` (change `pages-export`, D1), so the current `PageInfo` is known while each page is read; the presentation PDF does the same per slide. The PDF itself is printed by the shell from the SVGs the page builds (`HostAdapter.exportPdf`, change `presentation-pdf`).
- **The presentation** makes the page of each slide current (`mode.ts`, `switchPage`), so the board behind the cover is already the page of the slide.
- **The page list** (`PageControl.tsx`, `ActionsMenu.tsx`, `navigation.ts` with `ACTIONS`) and the modal `DeletePageDialog.tsx` built on `src/app/board/modal-dialog.ts`.
- The format version is 2 (since `pages-model`); the brief's "stays 1" means "does not change" (spec `document-file`, "Content of the file").

## Goals / Non-Goals

**Goals:**
- The background in the core and the file, so that a session replays natively and an older file reads unchanged.
- One pure function for the dot colour, shared by the board and the export.
- No page-specific drawing code in the export: the export receives the colour as an input.

**Non-Goals:**
- No adaptation of text colours, outlines or shadows to a dark background (brief, out of scope).
- No preview of a page in the page list (it draws none today).
- No background for the cover around a slide (D7), no change to the Export dialog's controls or to the recorded export choices.
- No new HostAdapter function, IPC channel or preload change.

## Decisions

### D1. The model: two optional members of the page

`board-model` gains `Page.background: Option<String>` (serde `background`, skipped when none, lenient: anything but `#` and six hex digits reads as none, upper case read lower) and `Page.background_ref: Option<u8>` (serde `backgroundRef`, skipped when none, lenient: a value outside 1 to 6 is ignored), with the same reader helpers as `ColorRefs` (`slot_ref`). `None` is the default `#f2f2f2`; the constant `DEFAULT_PAGE_BACKGROUND = "#f2f2f2"` lives in `board-model` (data) and is mirrored by the page.

- *Why on the page and not in a document map keyed by page id*: the page is self-contained in `Op::PageCreate`/`PageDelete`, so create, delete, duplicate and their undo carry the background with no extra op; the file already nests what belongs to a page.
- *Why a separate `backgroundRef` and not a `ColorRefs` on the page*: a page has one colour field; a flat member reads plainly in `document.json`.
- *Alternative rejected*: storing only the slot. As in `document-colors` D1, the hex stays the truth for drawing and for a reader that ignores the reference.

### D2. One input sets the background; the core reads the hex from the slot

`Input::SetPageBackground { page: PageId, color: Option<String>, slot: Option<u8>, t }`:
- with `slot`, the core takes the hex from the document's slot and records the reference; an empty or out-of-range slot changes nothing;
- without `slot`, `color` `None` means Default; a `color` that is not a valid hex changes nothing (the page never sends one); a `color` equal to `#f2f2f2` is stored as none (the default), the reference dropped;
- a value and reference equal to the page's adds no step; an unknown page or a gesture in progress changes nothing.
The core normalizes so that the page cannot desynchronize: the page sends a hex already checked by `parseHex` (`src/app/properties/hex.ts`, reused).

### D3. The history: `Op::PageBackground`, stamped with its page

`Op::PageBackground { id, before: PageBackground, after: PageBackground }` where `PageBackground { color: Option<String>, slot: Option<u8> }` (a small value type in `history.rs`). It is applied by the editor to the page it names, current or parked (like `Op::PageShape`). An entry made of it alone is stamped with **the page it changes** (a new `History::record_on(entry, page)`), not with the current page and not with none: an undo or a redo from another page makes that page current (spec `undo-redo`), so that the change is seen. `is_page_op` stays false for it.

- *Why switch, when a rename does not*: a name is visible in the page list from every page; a background is only visible on its page's board. Undoing an invisible change would look like a no-op to the user.
- *Why the setting itself does not switch*: the actions of the menu apply to their row's page "whether or not that page is current" (spec `pages`); switching would break that rule.
- *Replay*: a new input variant; recorded fixtures never use it and every page they create has the default background, so they replay unchanged and are not regenerated.

### D4. Create inherits, duplicate copies, the document colors Apply follows

- `create_page` builds the new page with the current page's `background` and `background_ref`; `Op::PageCreate` carries them, so undo and redo need nothing more.
- `duplicate_page` already builds the copy from `page_content(index)` with `..self.copy_of(&original)`; the copy takes the original's two members (a Rust test guards it).
- `set_document_colors` (`editor_document_colors.rs`) also walks the pages: for each slot whose hex changed, a page whose `background_ref` is that slot gets an `Op::PageBackground` with the new hex; for a slot that became empty, the reference is dropped and the colour kept. These ops join the one entry, which keeps its "no page" stamp (the stamping rule checks `Op::DocumentColors` first).
- The open normalization (`document-colors` D9) also drops a `background_ref` whose slot is empty, whose page has no background, or whose hex differs from the slot's; and reads a `background` of `#f2f2f2` with no valid reference as none. No step, not modified.
- A version 1 file and a new document have no background: nothing to migrate.

### D5. The page reads the background from `PageInfo`

`PageInfo` gains `background?: string` and `backgroundSlot?: number` (skipped when none). `BoardPage.tsx` takes the current page's background (or `#f2f2f2`) for the page `div` and the board `svg`, replacing `PAGE_BACKGROUND`. The gateway already republishes the page infos after every input, undo, redo, switch, New and Open, so no new relay is needed. The e2e hook exposes the page infos (it already reads the pages) so tests read `background` and `backgroundSlot`; the scene is read through the board's computed `background-color` and the grid pattern's `circle` fill.

### D6. One pure function for the dot colour

`src/app/board/grid-color.ts` exports `gridDotColor(background: string): string`, pure, no import: WCAG relative luminance of the background; the ratio `R` is computed once from the two constants `#f2f2f2` and `#c4c4c4` (about 1.558); a grey of luminance `(Y + 0.05) / R − 0.05` when `Y ≥ √(0.05 × 1.05) − 0.05` (about 0.179, where black and white text have equal contrast), else `R × (Y + 0.05) − 0.05`; encoded to sRGB, rounded, three equal channels. Values: `#f2f2f2` → `#c4c4c4` exactly, `#000000` → `#2f2f2f`, `#ffffff` → `#cfcfcf`, `#1f1f1f` → `#3f3f3f`. `scene.ts` uses it for the board pattern (fed with the current page's background), `svg.ts` for the export pattern (fed with the exported page's background); both lose their `GRID_DOT_COLOR` constant.

- *Why the contrast ratio and not an OKLab lightness difference*: the same ΔL as today (about 0.14) gives `#090909` on black, nearly invisible; the ratio gives `#2f2f2f`, visible and discreet. The brief allows either.
- *Why a grey and not a tinted dot*: always in gamut, no hue judgement; the dots stay a neutral texture on any colour.

### D7. The presentation: the slide on its page colour, the cover stays grey

The board behind the presentation already shows the page of the slide (it is made current), so with D5 the inside of the frame is drawn on the page's colour with no presentation code. The cover around the frame (`COVER`) **stays `#f2f2f2`** (the brief leaves the choice): the slide keeps a visible edge on screen, and the existing scenario "The outside of the frame is hidden" (pixels of an outside shape are `#f2f2f2`) stays true. *Alternative rejected*: a cover of the page colour, which would hide the frame's edge on a dark page and change an existing scenario.

### D8. The export takes the colour as an input

`SvgInput` gains `backgroundColor: string` (the page's colour or `#f2f2f2`) used by the background rectangle and by `gridDotColor` for the pattern; `BOARD_COLOR` stays as the default. The gateway puts the background of the page it reads into the `ExportSource` of each page (whole drawing, selection and frame: the current page; all pages: each page in the synchronous pass; presentation PDF: the page of each slide in its pass). The PNG is rasterized from that SVG and the PDF printed from it, so both follow with no code of their own. A document whose pages all have the default writes the same bytes as before (the existing export tests are the guard).

### D9. The background dialog: modal, applies on the first choice

A new `src/app/pages/BackgroundDialog.tsx`, built like `DeletePageDialog` on `modal-dialog.ts` (focus kept inside, board silent, Escape closes), opened by the new action `background` of `ACTIONS` (placed after `duplicate`, so the keyboard paths to Rename and Duplicate are unchanged). Contents: the Default swatch (`page-background-default`), the three neutrals and the twelve light tones in the five-column grid of the fill picker (swatch test ids `color-<hex>` as in `ColorPalette`, scoped by the dialog's `page-background-dialog`), the Document colors row (`doc-color-<slot>`) when a slot is filled, the free colour (`page-background-custom`, a native `<input type="color">`) and the hex field (`page-background-hex`), and a Close button.

- **One choice, one step**: a swatch press, the `change` event of the colour input (fired when the system chooser is confirmed, not the `input` events while it is dragged) and Enter in the hex field each send one `SetPageBackground` and close the dialog. The e2e tests drive the colour input with Playwright's `fill()`, which fires `input` and `change` as the chooser does (as `document-colors` D6).
- **Native colour chooser**: Chromium opens it (web build and Electron, decision 0017); **nothing goes through the HostAdapter**.
- *Why modal and not a popover*: the dialog holds a text field and a native chooser; a modal dialog gives the focus trap, the silent board and the Escape rule of the existing page dialogs at no cost. *Alternative rejected*: a sub-menu inside the menu of actions, where a text field breaks the menu's keyboard model.
- *Why the choice closes the dialog*: the result shows at once on the board (or on the other page), and a second choice is one more action away; one choice per opening keeps "one gesture, one step" obvious.
- After closing, the focus returns to the row of the page (the "..." button's row), the list stays open, as after the delete confirmation.

### D10. Existing tests that the spec change alters

The menu of actions now holds six actions. OpenSpec refuses a MODIFIED requirement that drops a scenario, and the scenario "The menu of actions lists five actions" can no longer hold, so `pages` REMOVES "Each page row has a menu of its actions" and ADDS "Each page row has a menu of six actions" with the same rules, the scenario "The menu of actions lists six actions" and the unchanged "Escape closes the menu of actions only"; "The page list shows every page and a create row" is MODIFIED only to point to the new name. The tests follow, each edit in its own `test` commit that names the spec change: the describe of `e2e/pages-ui.spec.ts` renamed with its "five" test renamed "six"; "The roles and the names are exposed" (six menu items); "The menu of actions follows the language" in `e2e/i18n.spec.ts` (six words); `navigation.test.ts` (six actions, the wraps at index 5); and the keyboard paths that walk the menu past Duplicate (one more down arrow). No test is weakened.

### D11. Decision record

The apply step writes `docs/decisions/NNNN-page-background.md` (the next free number, 0089 at the time of this proposal) and its row in `docs/decisions/README.md`, with D1, D3, D6, D7 and D9.

## Risks / Trade-offs

- [The undo of a background switches page while a rename's does not] → stated in the spec (`undo-redo`) with its reason; an e2e scenario covers it.
- [A text colour that does not read on a dark background] → out of scope by decision of the owner; the user picks the text colour.
- [The cover around a slide stays grey on a dark page] → a choice the brief allows (D7); changing it later is one constant.
- [The export of a document with default pages must not change] → the existing export, PNG pixel and PDF fill tests stay green unchanged; parity fixtures are not regenerated.
- [Six actions shift keyboard paths in existing tests] → D10: edited openly, never weakened.
- [The touchy part: PDF and full screen go through the shell] → the PDF scenarios are desktop tests (`e2e-desktop/export-pdf.spec.ts`), run with `npm run test:desktop` (`gate.sh --desktop`); the shell code itself does not change.

## Migration Plan

No migration: an older file has no `background`, which is the default; a file written by this version opens in an older version with the default grey on every page (the two members are ignored and dropped by its next save). Rollback is a revert of the change.

## Choices made during apply

- **Seeding in e2e tests.** Pages with a background are seeded through the hook (`seed`), which
  passes the document through the same serde reader as a file, rather than through a built file
  and `openFile`; the file path has its own tests in `e2e/document-file.spec.ts`.
- **The focus of the dialog when no swatch is pressed** (a free colour not in the palette, or a
  reference to a slot that is gone): the hex field takes it.
- **The layout of the swatches.** The dialog shows the three neutrals on a row and the twelve light
  tones in the five columns below them; there is no row of strong tones to align them under.
- **The content of the dialog exists only while it is open**, so that its swatches (`color-*`,
  `doc-color-*`) never meet those of a colour picker of the page in a test locator.
- **The decision record** is `docs/decisions/0089-page-background.md`.
- **One more test edited by the six actions** (design D10): `The page control and its list are
  accessible › The colors meet WCAG AA` counts six enabled actions.
