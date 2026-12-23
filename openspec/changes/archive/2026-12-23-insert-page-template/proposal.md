## Why

The server catalogue (#355, spec `page-templates`, decision 0145) and the personal templates (#349, spec `personal-templates`, decision 0147) hold one-page templates, but nothing uses them yet: a facilitator cannot add a template page to a board nor start a board from one (issue #356, epic #341).

## What Changes

- **Templates menu in the File group** of an online board joined by a signed-in owner: a Templates button between Export and Help opens a menu with two sections, **Server templates** (the catalogue) and **My templates** (the owner's personal templates). Choosing an entry appends a new, independent page made of that template at the end of the page list and makes it current, in one undo step (redo brings back the same ids). The page keeps the look and the editable contents of the template (shapes, texts, groups, connectors, images, background, tool set) under ids newly issued by the board; its images are sent to the board as an image import does; its frames and slide sequence are left out, and the board's own frames, slides and presentation are untouched. The source template never changes.
- **New board from template** on the Documents page, in the My boards card after Import a board: a dialog lists the same two sections; choosing an entry creates a new board of the caller whose first and only page is that template (no frame, no slide sequence), with the ordinary defaults of a new board (an empty title, the caller its only owner), and opens it with an empty history. Each server template of the dialog also offers **Copy to my templates**, which stores the catalogue file, unchanged, as a new personal template of the caller (its title is the title of the file).
- Neither the menu nor the dialog is offered to guests, readers, an owner of a trusted address without a session, a local or desktop document, or the template editor.
- No new server route: the page reads `/catalogue`, `/catalogue/<id>`, `/templates`, `/templates/<id>`, and writes through the existing import route (`POST /documents/import`), personal template import (`POST /templates/import`) and the board's image upload, so every existing check, cap, quota and authorization applies unchanged.
- English and French texts; the menu and the dialog wear the server theme.

## Capabilities

### New Capabilities

- `page-template-use`: using the page templates of an online server: the Templates menu of a board, who is offered it, inserting a template as a new page, the refusals, and its words and theme.

### Modified Capabilities

- `pages`: inserting a template page as an operation on the pages (ADDED).
- `undo-redo`: inserting a template page is one undo step (ADDED).
- `icon-toolbar`: the File group of a signed-in owner's online board holds Templates between Export and Help (MODIFIED "The top bar is split into a File group and a Display group", name kept).
- `documents-page`: New board from template and Copy to my templates (ADDED); the button among the primary and secondary actions of My boards (MODIFIED "The documents page sets its primary and destructive actions apart", name kept).
- `document-file`: a board file made from a template holds the template's page alone, with an empty title (ADDED).

## Impact

- Core and binding: `crates/board-core/src/editor_pages.rs` (insert a page taken from a template, reusing the copy under new ids of `duplicatePage`), `crates/board-core/src/template.rs` (reused snapshot), `crates/board-io/src/lib.rs` (a template read into the session, a template turned into a board file), `crates/board-wasm/src/lib.rs` (bindings).
- Page: a new `src/app/collab/catalogue.ts` (the only module naming `/catalogue`), `src/app/collab/templates.ts` (reused), `src/app/board/gateway.ts` (the insertion, and `boardFromTemplate` next to `buildFile`, wired in `src/app/main.tsx`), `src/app/topBar.ts`, a new `src/app/templates/TemplatesMenu.tsx`, `src/app/BoardPage.tsx`, `src/app/documents/DocumentsPage.tsx` and a new `src/app/documents/NewFromTemplateDialog.tsx`, `src/i18n/en.ts` and `fr.ts`, a new pictogram `assets/pictos/ui-templates.svg` (Lucide `layout-template`, ISC), `src/layering.test.ts`.
- Server: none (no route, no configuration, no schema change).
- Tests: Rust tests in `board-core` and `board-io`, a layering rule in `src/layering.test.ts`, Playwright `e2e/template-use.spec.ts` and screens for the review screenshots.
- Docs: a decision `docs/decisions/<next free number>-using-page-templates.md` (0148 at proposal time).
