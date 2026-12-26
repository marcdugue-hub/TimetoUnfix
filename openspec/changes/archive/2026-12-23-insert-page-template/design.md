## Context

Two template sources exist on an online server: the read-only catalogue (`GET /catalogue`, `GET /catalogue/<id>`, decision 0145) and the personal templates of each owner (`/templates` routes, `src/app/collab/templates.ts`, decision 0147). Both list the same fields (`id`, `title`, `page`, `elements`, `images`, `sha256`) and download a checked one-page `.ttufx`. The core already has a self-contained snapshot of a page (`board_core::template::page_template`: frames dropped, document colours and text sizes written out, only the images shown) and a copy of a page under new ids (`copy_of` of `editor_pages.rs`, used by `duplicatePage`, with its single `Op` patch and undo). The board pushes an image to the server before placing it (`gateway.share`, `AssetSharing.upload`), and a whole document becomes a board through `POST /documents/import` (`importBoard` of `documents.ts`). Issue #356 asks to use the templates: insert one as a page, start a board from one, copy a server template into one's own.

## Goals / Non-Goals

**Goals:**
- A Templates menu in the File group of a signed-in owner's online board; choosing a template appends it as a page, current, one undo step.
- New board from template and Copy to my templates on the Documents page.
- Everything through existing server routes and checks.

**Non-Goals:**
- No server route, configuration field or schema change.
- No template picker on the desktop or on a local document; no insertion in the template editor (it keeps one page).
- No preview thumbnails, search or sorting choices in the menu or the dialog.
- No insertion at a chosen position: always at the end of the list.
- No import of the template's frames, slide sequence, presentation settings, export choices, title or description.

## Decisions

### D1. Reading a template into the session (binding, `board-io`)
`board_io::take_template(editor, bytes) -> Result<TakenTemplate, TemplateError>` decodes the bytes with `board_file::decode_template` (default import bounds), applies `page_template` to its one page (so the look is written out and frames are dropped, whatever the template's own document colours), takes in each asset it names through the image pipeline (`prepare_image`, which keeps the asset id when the bytes are unchanged; a changed id refuses the template as `bad-image`), and keeps the self-contained page as the session's pending template. It returns the asset ids to share and the page name. No shape and no step is added. Bound as `take_template(bytes)`; a later `discard_taken_template()` drops the pending page and the assets it added that no shape uses.

### D2. Inserting the page (core, `editor_pages.rs`)
A command `insertTemplatePage` appends `copy_of(pending page)` at the end of the list through `insert_page`, recording one `Op::CreatePage` step like `duplicate_page_body` does, so undo, redo (same ids) and the patch need nothing new. The slide sequence is not touched (the snapshot has no frame). The command does nothing while a gesture or text edit is open, or without a pending template; the pending page is cleared after use.

### D3. The gateway flow
`gateway.insertTemplate(bytes)`: `take_template`; on refusal show the alert "The template could not be inserted: <reason>."; otherwise `share` each asset (upload to the board, as an image import does; a refusal maps through `serverReason`, then `discard_taken_template` and the alert); then send `insertTemplatePage`. The reasons reuse the image and template reason words (`quota`, `bad-image`, `too-new`, `invalid-file`, `not-one-page`, `unavailable`).

### D4. A board file made from a template (`board-io`)
`board_io::template_file(bytes) -> Result<Vec<u8>, TemplateError>`: `decode_template`, `page_template`, an empty title (the defaults of New board, owner decision), encoded with `board_file::encode` with the assets it names. Bound as `template_file(bytes)` and reached by the documents page through a function `boardFromTemplate(bytes)` of `gateway.ts`, next to `buildFile`, wired in `src/app/main.tsx` as the Download of the documents page is. Copy to my templates does not use it: it sends the catalogue file unchanged (D7).

### D5. The catalogue module (`src/app/collab/catalogue.ts`)
The only module of the page that names `/catalogue` (rule added to `src/layering.test.ts`): `readCatalogue(fetcher, csrf)` (`{ version, templates }`) and `readCatalogueFile(fetcher, csrf, id)` (bytes), with the `call` helper and refusals of `documents.ts`. It has no unit test of its own: the e2e scenarios of the menu and the dialog drive it against a real server, and the layering rule keeps the route in this module. `templates.ts` already reads personal templates (`readTemplates`, `readTemplate`, `importTemplate`). The menu, the dialog and the gateway get these calls as props from `BoardPage.tsx` and `DocumentsPage.tsx` (decision 0147, D11).

### D6. The Templates menu (`src/app/templates/TemplatesMenu.tsx`)
A command `templates-button` (label `toolbar.templates`, icon `ui-templates`, Lucide `layout-template`, ISC) joins `FILE_COMMANDS` handling between Export and Help, rendered only when the page is joined online with a confirmed owner role and an owner session (the condition of Export as template and Share), never in the template editor. Pressing it fetches both lists (each time it opens, no cache) and shows a `role="menu"` with two `role="group"` sections labelled by their headings, items `role="menuitem"`; Escape and a press outside close it and focus returns to the button. It uses the classes and tokens of the documents More menu, so it follows the server theme.

### D7. The Documents page (`NewFromTemplateDialog.tsx`)
A secondary button New board from template after Import a board in My boards opens a modal dialog (the dialog tokens of the page) with the two sections; each entry is a button named by its title; each server row adds a secondary button "Copy to my templates". Choosing an entry: read the bytes, `boardFromTemplate(bytes)` (D4), `importBoard`, then open the board as New board does. A copy: read the catalogue bytes and send them unchanged with `importTemplate` (the server checks them as any personal template import and takes the title of the file), then refresh the Templates card and show the notice in a polite live region of the dialog.

### D8. Undo
Insertion is one step (D2). New board from template opens a board whose history is empty (a fresh join); Copy to my templates and the dialog touch no history (documents-page, "Managing documents is not an undo step").

### HostAdapter
Nothing goes through the HostAdapter: the feature is online only (server routes through `src/app/collab/`); the desktop shell shows no Templates button.

## Security

- No new route and no new attack surface on the server: reading uses the owner-only `/catalogue` and `/templates` routes (session, CSRF token, 403 for guests, readers and signed-out browsers; another owner's template answers 404). Writing uses `POST /documents/import`, `POST /templates/import` and the board's image upload, which keep every check: session, CSRF and origin before the body, body and unpacked size caps, codec and document validation, shape cap, image pipeline, image quota, import slot, template count cap and free-disk floor. A tampered page cannot bypass them: the server checks what it receives, not what the page claims.
- The page reads a template with the bounded template decoder and the image pipeline before using it, so a file the server would refuse is refused in the browser too, and the core never trusts its asset ids.
- Page operations from guests and readers stay refused by the server (spec `pages`, "Page management is offered only for a confirmed capability"); hiding the button is a convenience, not the guard.
- An inserted page counts against `max_shapes_per_document` like any created page (the server refuses the patch beyond the cap) and its images against the owner's quota.
- No log line is added; template titles and page names stay out of server logs as before.

## Risks / Trade-offs

- [The insertion sends images one by one before the page] → a refused image leaves earlier uploads stored but unreferenced; the media collector of the server reclaims them, as for a refused image import.
- [Each opening of the menu fetches both lists] → a small cost per opening, in exchange for always-fresh lists and no cache invalidation.
- [The catalogue template can hold frames] → they are dropped (owner decision), the rest keeps its place; a template whose whole content is a frame gives an empty page.
- [A new board from a template has an empty title] → it is listed as "Untitled board" until renamed, as New board.

## Migration Plan

None: no stored format, no configuration, no schema changes.

## Owner flags (choices the brief left open, taken as hypotheses)

1. A new capability `page-template-use` holds the menu and the insertion; the catalogue spec `page-templates` is not modified.
2. No server work: insertion, new board and copy use existing routes (D3, D7).
3. The Templates button sits between Export and Help, with the icon Lucide `layout-template`.
4. Menu entries are named by the template title, else the page name (catalogue) or "Untitled template" (personal); an empty section reads "No templates"; the lists are fetched at each opening.
5. The inserted page is appended at the end of the page list, current, framed on the origin at 100 %, named with the template's page name.
6. The look of a template is kept by the core snapshot `page_template` (colours and sizes written out), as for Export as template.
7. A new board from a template gets an empty title ("ordinary new-board defaults"), not the template's title.
8. Copy to my templates lives in the dialog New board from template only (the Templates card stays personal-only) and stores the catalogue file unchanged, frames and title included (a copy; the brief drops frames only for insertion and new boards). Review cut: no file rewrite for the copy, so no title fallback.
9. The dialog lists the same two sections as the menu; it has no Cancel but a Close button.
10. A refused insertion shows the board's alert "The template could not be inserted: <reason>."; images are shared before the page is placed.
11. French words: Modèles, Modèles du serveur, Mes modèles, Aucun modèle, Nouveau tableau depuis un modèle, Copier dans mes modèles, Fermer.
12. The core scenarios of `pages` and `document-file` are tested in Rust (`board-core`, `board-io`); the screens and gestures in Playwright.
13. Review cuts to fit the apply in one part (about 2 h 30): no Vitest file for `catalogue.ts` (covered by e2e and the layering rule), no refactor task shared with `duplicate_page_body`, the French and theme scenarios written as guards with the Green that adds the words (the dictionaries must hold both languages at once), the press outside the menu specified but not tested on its own.
14. The refused insertion is tested with a catalogue template holding an image under a small `admin_quota_bytes` (A is the first owner, the admin of `startSignedIn`), so that the template itself is not stopped by the quota before the test.

## Choices made at apply

- A1. `template_file` takes `now` and `app_version` besides the bytes (`template_file(bytes, now, app_version)`): the codec writes them in the manifest and the core reads no clock, as `save_bytes` and `encode_document` do. The page reads within `board_io::TEMPLATE_BOUNDS`, the server's default import bounds (10 000 entries, 256 MiB unpacked).
- A2. `BoardPage.tsx` imports `readCatalogue` and `readCatalogueFile` itself, as it already imports the calls of `templates.ts` for Export as template and the template editor, rather than taking them as props from `main.tsx`; the menu itself (`TemplatesMenu.tsx`) makes no network call and gets a `load` function and an `onChoose` callback.
- A3. The menu sits in a fixed popup under the Templates button, with the classes of the documents More menu (`documents-menu-list`, `documents-menu-item`, separator) plus a heading per section (`h2`) and the muted "No templates" line; the focus moves to its first item once the lists are read.
- A4. The documents page gets New board from template's calls as one prop `fromTemplate(csrf)` (`readCatalogue`, `readCatalogueFile`, `readTemplate`, `boardFromTemplate`) wired in `main.tsx`; the personal list comes from the existing `templates(csrf).read`. A refused creation shows "The board could not be created from the template: <reason>" in the dialog, the reason worded as a refused import (`importReason`).
- A5. The binding `template_file(bytes, now, app_version)` is a free function, like `encode_document`; a refusal is a `JsError` whose message is the code, which `boardFromTemplate` turns into `{ refused }`.
- A6. After a copy the documents page remounts the card Templates (a `key` counter) so that it reads its list again; the notice names the catalogue entry by its title, else its page name, read again from `/catalogue` (the import answers only an id). The notice and a refused copy share the polite live region of the dialog.

## Open Questions

None blocking.
