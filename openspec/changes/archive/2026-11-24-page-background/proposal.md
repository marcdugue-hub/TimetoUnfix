# Proposal

## Why

Every page of a document is drawn on the same fixed board grey, `#f2f2f2` (V1, `unfix/02-lire-le-schema.md`): a workshop that keeps a "today" page and a "target" page, or a page per client entity, cannot tell them apart at a glance, and an export always carries the same grey. The owner decided on 2026-11-22 (issue #194) to let the user choose the background colour of each page, with the default unchanged so that every existing file reads and draws as before.

## What Changes

- **A background colour per page**: an optional field of the page; absent means the default `#f2f2f2`, so older files read unchanged. A background chosen among the document colours (change `document-colors`) references its slot and follows it when the slot changes on Apply.
- **A "Background color…" entry** (fr "Couleur de fond…") in the menu of actions of every page row, between Duplicate and Delete. It opens a small dialog with: **Default** (back to `#f2f2f2`), the three neutrals, the twelve light tones, the filled document colours, and a free colour (the system colour chooser and a `#rrggbb` hex field; an invalid hex is refused with a message). Each change is **one undoable step**; undoing it from another page makes that page current, so that the user sees what was undone.
- **New and duplicated pages**: a created page takes the background of the page that was current when it was created; a duplicated page keeps the background of its original.
- **Where the colour applies**: the editing board; the PNG, SVG and PDF exports when the Background toggle is on (each page with its own colour in an export of all pages, each slide with the colour of its page in the PDF of the presentation; the toggle off stays transparent); the presentation, where a slide shows the colour of its page and the cover around the frame stays the board grey.
- **The grid dots follow the background**: one pure function gives the dot colour from the background, the same contrast ratio as `#c4c4c4` on `#f2f2f2`, darker on a light background and lighter on a dark one; it gives exactly `#c4c4c4` for the default. The board and the SVG export use it.
- **The file**: two optional members of a page in `document.json`, `background` and `backgroundRef`, read leniently; the format version does not change.
- Out of scope: no automatic change of the text colours on a dark background; the page list draws no preview of a page, so nothing shows the background there.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `pages`: each page has a background colour (model, create and duplicate rules, the follow of a document colour) and a background dialog; "Each page row has a menu of its actions" is replaced by "Each page row has a menu of six actions" (OpenSpec cannot drop its scenario that counts five), the page list points to it, and the accessibility requirement counts six actions.
- `grid-snap`: the colour of the dots follows the background of the page through one function.
- `export`: the Background of a file is the background colour of its page, and its grid dots follow it.
- `presentation`: a slide shows the background colour of its page; the cover stays the board grey.
- `document-file`: the background of a page and its reference travel in the file, read leniently, the format version unchanged.
- `undo-redo`: changing the background of a page is one undo step that makes its page current; the Apply of the document colours also carries the backgrounds that follow a slot.
- `i18n`: the new action and the words of the background dialog in both languages.

`document-properties` needs no delta: its Apply requirement keeps its text, and the follow of a background is stated in `pages` and in `undo-redo`. `board-interaction` needs none: the board draws the page it shows, and `pages` says what the board's background is.

## Impact

- `crates/board-model`: `Page.background` and `Page.background_ref`, lenient readers.
- `crates/board-core`: a new input `SetPageBackground`, `Op::PageBackground` in the history (stamped with its page), the inherited background in `createPage`, the backgrounds in the Apply of the document colours, the normalization at open; `PageInfo` carries the background and its slot.
- `crates/board-file`: codec guards (round trip, nothing written for the default).
- `crates/board-wasm` and `src/app/board/gateway.ts`: the input relayed and the background read from the page infos.
- `src/app/board/grid-color.ts` (new, pure), `src/app/board/scene.ts`, `src/app/BoardPage.tsx`, `src/app/export/svg.ts` and `build.ts`, `src/app/pages/ActionsMenu.tsx`, `navigation.ts`, `PageControl.tsx` and a new `src/app/pages/BackgroundDialog.tsx`, `src/i18n/` (fr, en), the e2e hook.
- Desktop: the PDF of the export and of the presentation goes through the existing `HostAdapter` print call with SVGs that now carry the page colour; no new HostAdapter function, IPC or preload change.
- No new dependency.
