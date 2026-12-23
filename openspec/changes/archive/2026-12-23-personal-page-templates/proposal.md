## Why

Workshop facilitators want to keep pages they built and reuse them as starting points (issue #349, epic #341). The server catalogue of #355 (spec `page-templates`, routes `/catalogue`, decision 0145) holds the templates the project owner ships; this change gives each signed-in owner its own templates: made by exporting a page of one of its boards, or from scratch, edited in a single-page editor, and managed from the Documents page. Inserting a template into a board (from the catalogue or from the personal templates) is the next change, #356; this change keeps the shape it will read.

## What Changes

- **Personal templates on the server, in their own routes and id space**: a new table holds, per owner, one-page `.ttufx` files with a title; routes under `/templates` (list, create empty, create from a file, read, save, rename, duplicate, delete), distinct from the read-only `/catalogue` of #355. The listing gives the same fields as a catalogue entry (`id`, `title`, `page`, `elements`, `images`, `sha256`) plus `updated`, and a template downloads as a `.ttufx` file like a catalogue entry, so #356 reads both lists the same way and tells them apart by route.
- **Security**: only the account that owns a template lists, reads or changes it (session, CSRF token, the server's origin on writes; another owner's id answers like an unknown id); every file is checked like an import (archive bounds, codec, document validation, image pipeline) plus the one-page rule of `document-file` and the absence of frames and slide sequence; two new caps in the TOML configuration (`max_personal_templates`, `max_personal_template_bytes`), the import bounds reused for decoding, the owner's import slot and the free-disk floor shared with imports; log lines name an event, a template id and a reason, never a title, a page name, a text or an owner. Deleting an account erases its templates.
- **Export as template**: on an online board joined by a signed-in owner, the "..." menu of a page row gains **Export as template**. It makes a new personal template, titled with the page name, from a snapshot of that page: its editable shapes, groups, connectors, the images they use, its background and its tool set; the colours that follow a document colour and the text sizes that follow the document's sizes are written out, so the template keeps its look whatever document it later meets; the frames and the slide sequence are left out (each frame makes a slide), every other element keeps its place. The template is a copy: later changes of the board, or its deletion, leave it as it is.
- **A single-page template editor**: `/?template=<id>` opens a personal template of the signed-in owner on its one page, with no page control, no Share, no presentation tools (no Frame tile, no Presentation button, no presentation shortcut), no facilitation; every change is saved to the server automatically (a refused save is shown and tried again at the next change or Save); a paste leaves frames out, so the template keeps one page and no frame. Undo and redo work as on a board.
- **Documents page** (managing templates there is not tied to any board history: no undo requirement of its own, owner flag 14): a new **Templates** card lists the owner's personal templates (not the catalogue: the server templates appear in the picker of #356), with **New template** (creates an empty template and opens it) and, per row, the title that opens the editor and a More menu with Rename, Duplicate and Delete; Delete asks for confirmation and deletes for good. **New board** and **Import a board** move into the **My boards** card. The account deletion dialog names the templates.
- **Privacy page**: personal templates are named in what the server keeps, how long, and how they are deleted.
- All new texts in English and French; the Templates card, its dialogs and the template editor wear the server theme like the other online screens.

## Capabilities

### New Capabilities

- `personal-templates`: the personal templates of a signed-in owner on an online server: their configuration and caps, the routes and who may use them, the checks of a template file, the logs, the erasure with the account, Export as template from a page, and the single-page template editor.

### Modified Capabilities

- `documents-page`: the Templates card and its actions (ADDED); New board and Import a board inside the My boards card, the tokens of the new card and dialog, and the account deletion dialog naming the templates (MODIFIED).
- `pages`: the menu of a page row of a signed-in owner's online board holds Export as template (MODIFIED "Each page row has a menu of seven actions", name kept so that its tests keep their names).
- `document-file`: a page exported as a template is a self-contained one-page file (ADDED).
- `privacy`: the privacy page names the personal templates (MODIFIED "The privacy page tells what the server keeps").

## Impact

- Server: `crates/board-server/src/config.rs` (two caps), `store.rs` (schema version 9, table `personal_templates`, the account deletion), a new `crates/board-server/src/personal.rs` (routes, checks shared with `documents::checked_document`), routes in `lib.rs`, `board-server.example.toml`, `deploy/board-server.toml`; tests `crates/board-server/tests/personal_templates.rs`, `config.rs`, `account.rs`.
- Core: a pure snapshot of a page as a template document (`crates/board-core/src/template.rs`), the frames left out of a paste when the session forbids frames; tests `crates/board-core/tests/page_template.rs`; `crates/board-wasm` exposes both.
- Page: `src/app/collab/templates.ts` (the only module that calls `/templates`, `src/layering.test.ts`; written in Part A with its Vitest tests), the Templates card and its menu and dialog in `src/app/documents/`, Export as template in `src/app/pages/ActionsMenu.tsx`, the template editor mode of `src/app/BoardPage.tsx` and `src/app/main.tsx`, the dictionaries `src/i18n/`; the privacy page (`src/app/account/PrivacyPage.tsx`).
- Tests: Vitest for the client module and the layering; e2e `e2e/personal-templates.spec.ts`, updates of `e2e/documents-page.spec.ts`, `e2e/themed-documents-page.spec.ts`, `e2e/account-deletion.spec.ts`, `e2e/privacy.spec.ts`; review screens in `e2e/screens/`.
- Docs: decision `docs/decisions/0147-personal-page-templates.md`, `AGENTS.md` (the `/templates` routes in the Layers section), README (the two caps).
- No HostAdapter function, no desktop change: personal templates are an online feature in this batch.
