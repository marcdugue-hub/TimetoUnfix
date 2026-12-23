## Context

See proposal.md (Why). Issue #349 (epic #341) asks for personal templates: a Templates card on the signed-in Documents page (New template, open, rename, duplicate, delete), Export as template from a page's "..." menu, a single-page template editor without the Pages menu, sharing or presentation tools, snapshots that keep their look whatever the target document's colours and text sizes, copies independent of the source, owner-only access, erasure with the account. Batch decisions: management is online only; deletion is confirmed and permanent; frames are left out of the copy (each frame makes a slide) with the rest kept in place, no slide sequence, no frame creation or presentation control in the editor; the Templates card shows personal templates, server templates appear in the picker (#356).

What exists: the read-only catalogue of #355 (`crates/board-server/src/templates.rs`, routes `/catalogue`, decision 0145, which left `/templates` to this change); `board_file::decode_template` (the one-page rule); `documents::checked_document` (validation and image pipeline shared by the import and the catalogue); `documents::caller` (session, CSRF, origin); the import slot (`max_running_imports_per_owner`) and the free-disk floor; the account deletion in one transaction (`store.rs`, `account.rs`); the Documents page (`src/app/documents/`, its More menu `MoreMenu.tsx`, `rowMenu.ts`); the page menu (`src/app/pages/ActionsMenu.tsx`, seven actions); the online Save of an owner, which builds a `.ttufx` with the board's images fetched from the server (`buildFile` of the gateway); the page tool sets of #345 (`HiddenTools` on `Page`); the document colours (`ColorRefs`, `background_ref`) and text sizes (`Settings::text_sizes`, per-element sizes).

## Goals / Non-Goals

**Goals:**
- Personal templates stored per owner, in their own table, routes and ids, never mixed with boards nor with the catalogue.
- Every stored file checked like an import, plus one page and no frame.
- A listing and a download with the shape of the catalogue's, so #356 reads both alike.
- A snapshot of a page that keeps its look in any document.
- A template editor that reuses the board, restricted to one page and no frame.
- Server and core part applicable and mergeable before the page part.

**Non-Goals:**
- Inserting a template into a board, and the picker that shows server templates (#356).
- Templates on the desktop app, through the HostAdapter or the command line.
- Sharing a personal template with another owner, live collaboration on a template, versions or trash of templates.
- Publishing a personal template to the catalogue (spec `page-templates`, "Nothing publishes to the catalogue").
- Searching templates in the search field of the Documents page.

## Decisions

### D1. Storage: one table, the checked file as stored bytes

Schema version 9 adds `personal_templates (id TEXT PRIMARY KEY, owner_id INTEGER NOT NULL, title TEXT NOT NULL, page TEXT NOT NULL, elements INTEGER NOT NULL, images INTEGER NOT NULL, sha256 TEXT NOT NULL, bytes BLOB NOT NULL, updated INTEGER NOT NULL)` with an index on `owner_id`. The bytes are the checked `.ttufx` file as received: the download gives them back unchanged (like `/catalogue/<id>`), the listing reads the other columns without decoding. The title column is the template's title: a rename changes only it, and the manifest title inside the bytes is ignored (the listing is the authority; #356 reads the title from the listing). Images live inside the file, not in the `media` table: they do not count against the image quota, are never collected by the media collector, and a template stays whole when its source board is removed (independence). Alternative rejected: a template as a row of `documents` with a kind flag, edited through a room: it would share the board id space and routes, which the brief of the batch excludes, and would drag links, owners, versions and trash along.

### D2. Ids

22 characters from the same random source as board names, in the table's own primary key; the routes compare the request's id with the caller's rows only, so an id never builds a path and never reaches `documents` nor the catalogue. A catalogue id (`[a-z0-9-]{1,64}`) and a personal id may look alike; they are told apart by route (`/catalogue/…` vs `/templates/…`).

### D3. Routes (`crates/board-server/src/personal.rs`)

- `GET /templates`: `{ templates: [{ id, title, page, elements, images, sha256, updated }] }`, `updated` descending.
- `POST /templates` (empty body): a new template, empty title, the document of `board_model::Document::default()` (one page "Page 1"), encoded by `board_file::encode`.
- `POST /templates/import` (`.ttufx` body): a new template; title from the manifest, trimmed and cut to `max_title_chars`.
- `GET /templates/{id}`: the bytes, `application/zip`, `Content-Disposition: attachment; filename="<id>.ttufx"`.
- `PUT /templates/{id}` (`.ttufx` body): replace bytes and derived columns, keep the title.
- `PUT /templates/{id}/title` (`{ "title" }`), `POST /templates/{id}/duplicate` (`{ "title" }`, the page sends "Copy of <title>" in its language as the board duplicate does), `DELETE /templates/{id}`.
- Every answer: `Cache-Control: private, no-cache`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`. `/templates/` answers an empty 404.

### D4. Checks of a file (shared with the import)

In order, before anything is stored: the caller (`documents::caller`, with the origin check on writes) before the body is read; the import slot of the owner (`ImportSlot::take`, 429 `import-running`); the body taken as `axum::body::Body` and read with `axum::body::to_bytes(body, max_personal_template_bytes)`, as `documents::import` does (413 `too-large`, never holding more; no `Bytes` extractor, which would read the body before the caller check); `archive_bounds` against `max_import_entries` / `max_import_unpacked_bytes` (`too-large-unpacked`); `decode_template` (`invalid-file`, `too-new`, `not-one-page`); no shape whose definition is of `Family::Frame` (read from the table of `board-model`, never the key) and an empty `presentation` (`has-frames`); `documents::checked_document` (validation with `max_shapes_per_document`, every image through the pipeline unchanged, `bad-image`); the count cap (`too-many-templates`) and the free-disk floor (`disk-full`) inside the write. The same function serves create-from-file and save, so they never drift.

### D5. Authorization

Only the owner row's account: every query filters by `owner_id = caller`. Another account's id and an unknown id both answer 404 `not-found` after the caller check, so ids do not leak. Missing session, missing CSRF token or a foreign `Origin` on a write: 403 `forbidden` before any lookup and before the body is read. Guests and readers have no session; `trust_address_roles` gives no access (address roles never create a session), as for the catalogue.

### D6. Logs

`personal-template-created`, `-saved`, `-renamed`, `-duplicated`, `-deleted` with `{ id, bytes }` (no `bytes` for rename and delete), and `personal-template-refused` with `{ route, reason }`. Never a title, page name, text, owner id, name or address (the same rule as `account-deleted`).

### D7. Erasure with the account

`Store::forget_owner` gains `DELETE FROM personal_templates WHERE owner_id = ?1` in its transaction (the one that already deletes the sessions and `document_owners` rows); the `account-deleted` log line is unchanged.

### D8. The snapshot of a page (`crates/board-core/src/template.rs`)

A pure function `page_template(doc: &Document, page: &PageId) -> Document` in the editor crate (it needs the document colours and the text-size families of `document_colors.rs` and `text_family.rs`; `board-model` stays data only and the server never snapshots): one page with the id, name, background and tool set of the source page; its shapes in paint order without frames (shapes of `Family::Frame`, by definition, never by key); its groups, each without frame members, a group left with fewer than two members dropped; its connectors, an end attached to a removed frame left free at the point it had; every colour that follows a slot written as its colour with the reference removed, the page background likewise; every text element given the text size it is drawn at; no `document_colors`, default `text_sizes`, no `presentation`, no `export`, no `description`; the settings, language and `next_id` copied; assets reduced to those the kept shapes name; `meta.title` = the page name. `board-wasm` exposes it on the session (`pageTemplate(pageId)`), returning the document; the page builds the file with `buildFile` and the images as the online Save does (waiting for images still loading, the same alert when one is missing). The template editor applies the same function to its own page before each save, so a stored template is always self-contained.

Alternative rejected: the server builds the snapshot from the room's document. It would need the colour and text-size logic of the editor in the server, which `layering.rs` forbids (`board-server` never uses `board-core`), and it would still need the images.

### D9. Frames in the template editor

The core session gains a `frames_allowed` flag (session state, default true). When false, a paste leaves out the frames of the clipboard (and the members of the slide sequence) and pastes the rest at its place; the Frame tile is hidden by forcing the Presentation family off in the editor's palette (whatever the template's stored tool set, which is kept for #356); the presentation shortcut and the Presentation button are absent. The server's `has-frames` check is the last guard.

### D10. The template editor

`main.tsx` routes `/?template=<id>` (not under `window.ttufx`) to `BoardPage` in a template mode: no WebSocket, a local core session seeded from `GET /templates/{id}` (decoded with the codec through the gateway, as Open does), the title from `GET /templates`. Hidden: the page control and its list, the Share button, the Presentation button, the Lead button and the list of participants, the New, Open, Save As and Properties commands of the File group. Shown: the palette (the template's Owner column, Presentation forced off), the Display group, Undo/Redo, Export (image), the account menu with My boards, and in the top bar the title with the label "Template" and the save status. Autosave: one second after the last change that marks the document as changed, one request at a time (a change during a save schedules the next), body = `buildFile(page_template(current document))`; every refusal or network failure shown as "Not saved" with the alert, and tried again at the next change or Save (no timed retry: owner flag 15). The Save shortcut and the Save command save at once through the same request, download nothing and keep the browser from its dialog. Without a session: the sign-in screen (spec `owner-auth`); a 404: the screen "This template cannot be opened." with the theme logo, like the trash screen.

### D11. The page module

`src/app/collab/templates.ts` is the only module of the page that calls `/templates` (as `links.ts` for the link routes), built on `call` of `src/app/collab/documents.ts`, `fetch` as a parameter; `src/layering.test.ts` gains `describe('The template routes of the page')` (only `app/collab/templates.ts` names `/templates`), and the rule "names the documents routes in src/app/collab/documents.ts only" excludes `app/collab/templates.ts` as it excludes `versions.ts`, since its `${id}/title` and `${id}/duplicate` match that rule's pattern. It is written and tested in Part A (no screen uses it there). The Documents page, the page menu and the editor receive its functions as props from `main.tsx` / `BoardPage.tsx`; `src/app/documents/` and `src/app/pages/` make no network call.

### D12. The Documents page

A `TemplatesCard` in `src/app/documents/` after "Shared with me", reusing `MoreMenu.tsx` and `rowMenu.ts` with the items Rename, Duplicate, separator, Delete, and the confirmation dialog of the page's existing dialogs (tokens of `themed-dialogs`). New board and Import a board move from above the cards into the header of the My boards card. The Templates card is not filtered by the search field (Non-Goals). Managing templates there touches no board history, so it has no undo requirement of its own (owner flag 14).

### D13. Export as template in the page menu

`ActionsMenu.tsx` gains the item when its host passes an `exportTemplate` callback: `BoardPage` passes it only when the page joined an online board as owner with a session account (the condition of `canShare` without the Share dialog). The message is a polite live region of the page, as the other notices of the board. Nothing enters the history.

### HostAdapter

Nothing goes through the HostAdapter: personal templates are an online feature; the desktop app shows no Export as template and has no template editor.

## Security

- **Who may read and write.** A personal template is reachable only by the account in its `owner_id`: every route needs the owner session and its `X-CSRF-Token`, and the writes also the server's `Origin` (403 `forbidden` before any lookup or body read); another account's id answers 404 like an unknown id; guests, readers and trusted address roles reach nothing. No route shares a template, and none writes the catalogue.
- **Limits in the TOML configuration.** `max_personal_templates` (100) and `max_personal_template_bytes` (5 242 880), both refused at 0, documented in `board-server.example.toml` and `deploy/board-server.toml` (the "every field documented" checks cover them); the decode reuses `max_import_entries`, `max_import_unpacked_bytes` and `max_shapes_per_document`; the titles `max_title_chars`; the writes take the owner's import slot (`max_running_imports_per_owner`) and respect `min_free_disk_gb`. The disk an owner can hold in templates is at most `max_personal_templates × max_personal_template_bytes` (500 MiB by default), stated in the README beside the image quota.
- **Validation like an import.** Body cap before reading, archive bounds before inflating, the bounded decode and the codec's file rules, one page, no frame and no slide sequence, the document validation of imports and the image pipeline of uploads with bytes unchanged (D4), the same function for every route that stores a file.
- **Logs without content.** Events, ids, sizes and reason codes only (D6); a test asserts that a title, a page name, an owner name, address and id never appear.
- **Erasure.** Templates go with the account in its deletion transaction (D7); the privacy page says so.

## Risks / Trade-offs

- [Autosave sends the whole file at each change] → one save per second at most, one in flight, templates capped at 5 MiB; acceptable for a single owner editing one page.
- [A template write waits for an import of the same owner] → retried after 5 seconds; imports are rare.
- [Templates hold images outside the image quota] → their own caps bound them; stated in the README.
- [The manifest title inside a downloaded template can differ from its listing title after a rename] → the listing is the authority (D1); #356 reads the title there.
- [A template made before a later tool family] → the tool set is read leniently, as for pages.

## Migration Plan

Schema version 9 adds an empty table; an older server ignores nothing it relies on (no rollback of the schema: the previous image version opens a version 9 database, as earlier versions did with added tables). No data migration.

## Owner flags

Choices made beyond the brief, to confirm or overturn at review:

1. **Storage as a checked `.ttufx` blob in its own table** (D1), images inside the file and outside the image quota.
2. **Routes** `/templates`, `/templates/import`, `/templates/{id}`, `/templates/{id}/title`, `/templates/{id}/duplicate` (D3); listing fields of the catalogue plus `updated`.
3. **Another owner's id answers 404**, not 403 (D5).
4. **Caps**: 100 templates of 5 MiB per owner; writes share the import slot.
5. **New `has-frames` refusal** for a file holding a frame or a slide sequence.
6. **Snapshot in the core, in the browser** (D8); the editor normalises before each save.
7. **Template editor saves automatically** one second after a change; the Save shortcut saves at once; no Save button.
8. **Editor shows Export (image) and the Display group**, hides New, Open, Save As, Properties, page control, Share, Presentation, Lead.
9. **Export as template exports at once**, titled with the page name, with a notice; no naming dialog.
10. **Export as template only for a signed-in owner of an online board** (absent locally and for trusted address roles).
11. **Templates card placed between Shared with me and Trash**, not filtered by search; empty text "No templates yet."
12. **The account deletion dialog names the templates** (MODIFIED text); the privacy page names them.
13. **French words**: Modèles, Nouveau modèle, Modèle sans titre, Exporter comme modèle, Supprimer ce modèle ?, Enregistrement…, Enregistré, Non enregistré.

Cuts made at review (scope the brief does not ask for, to confirm or overturn):

14. **No "Managing templates is not an undo step" requirement**: the Documents page is a separate page with no board history; a guard test of it in two tabs was cut.
15. **No timed retry of the autosave**: a refused or unreachable save shows "Not saved" and is tried again at the next change or Save, instead of a 5-second retry loop that had no scenario.
16. **No Page Up / Page Down scenario in the template editor**: on a one-page document the keys already do nothing (spec `pages`); the guard was cut.
17. **The `document-file` snapshot scenarios are tested in the core only** (`crates/board-core/tests/page_template.rs`), plus one e2e guard for the images the page collects; the four other e2e guards were cut.
18. **"Deleting the source board keeps the template" is a server test**, not an e2e test through the Trash.

## Open Questions

None blocking. Whether guests may later use personal templates is left to #356.

## Apply notes

Choices made while applying Part A, which the design did not settle:

- **Binding names.** `board-wasm` exposes `page_template(page_id)` and `set_frames_allowed(on)` in snake case, as every other method of the binding (`full_delta`, `mark_saved`), not `pageTemplate` / `setFramesAllowed`.
- **Task 7.5 folded into the Green of 7.4.** The binding has no test of its own; a separate `feat` commit after the `feat` of 7.4 would break the rule that two implementation commits never follow each other without a test commit.
- **"A one-page file becomes a personal template" was committed with the Red of 4.1**, not 3.1: its download of `/templates/<id>` needs the read route of 4.2. "The list gives the fields of each template" (2.1) compares `sha256` with the bytes sent, which the read requirement then shows are the bytes `/templates/<id>` gives.
- **Writes that carry a file** (`POST /templates/import`, `PUT /templates/<id>`) take the import slot and check the free disk; `POST /templates` (empty) and `/duplicate` (a copy of a stored file) check only the count cap, as the spec reads ("a write that carries a file").
- **The refusal log** (`personal-template-refused`) covers every refusal after the caller check (file checks, caps, slot, disk, `bad-title`, `not-found`), with `route` one of `create`, `import`, `save`, `rename`, `duplicate`, `delete`; a 403 before the caller check is not logged (no owner is known then).
- **`/templates/` answers an empty 404** even with a web root (tested in "The server deletes a template for good").
- **Text sizes in the snapshot.** A text that follows a size of the document gets it as its own `fontSize`; a text at the kind's automatic size (no document size, no own size) stays automatic, so that a fitted text keeps fitting.
- **Groups in the snapshot.** A group left with fewer than two members is dropped and its remaining member moves to the group's parent; a shape whose parent was a frame loses that parent.
- **Paste in the template editor.** Without the frames, the rest of a clipboard lands where it would have landed with them (the centre of the paste is shifted by the difference of the two boxes), and the session keeps `frames_allowed` across opens.
- **Empty template file.** `POST /templates` encodes `Document::default()` with the save time of the server (ISO 8601, computed without a date crate) and the server's package version as the app version.

Choices made while applying Part B:

- **Order of the tasks.** The editor (11.1, 11.2) was applied before the More menu of the card (10.5, 10.6): the scenarios of the card that end in the editor ("Pressing a template opens it in the template editor", "New template opens an empty template and lists it", "The owner renames a template", "The owner duplicates a template") were committed with the Red of the editor or after its Green, so that each Green made its Red pass.
- **"The menu of a signed-in owner's online page holds Export as template".** The scenario's two pages "Today" and "Target" make Target the last page, whose Move down is disabled against the "all enabled" of the scenario: the test has a third page "Detail", as the scenario of the seven actions.
- **Scenarios already holding.** "The More menu of a template lists its actions", "The template More menu works from the keyboard", "New template leads the Templates card", "The deletion of a template wears the danger colour", the MODIFIED "The board sections are cards on the page background" and the MODIFIED "Confirming deletes the account" held once the card's Greens were in: committed as guards with their scratch edits.
- **Keyboard of the menu of a page.** `actionKey` takes the number of the menu's actions, so that End and the wrap reach Move down in a menu of eight.
- **Board notice.** The outcome of Export as template is a polite live region at the bottom of the board (`board-notice`), in the board's language, cleared after eight seconds; a refused export is told there too.
- **Template editor.** The save status shows from the first change ("Saving…" from the change to the end of the save, then "Saved" or "Not saved"); the refusal of a save is the alert of the File group. The title, "Template", the status and the alert follow the browser's language; the board keeps the document's language. Cmd/Ctrl+O and Cmd/Ctrl+N do nothing there, through the commands the toolbar hides (fix run 1); the presentation shortcut is not turned off (the Presentation family is out of the palette and its button is hidden).
- **i18n test of 9.2 not extended.** The words of Export as template are checked in both languages by the e2e tests; `src/i18n/i18n.test.ts` changed only where an existing list or text of the MODIFIED requirements had to follow (the account deletion text, the privacy keys).
- **Screens.** Six pictures, English and French of `documents-templates`, `template-editor` and `template-export-menu`, each with the default look and the example theme.

Fixes of the independent review (fix run 1):

- **Body read after the session.** Rename and duplicate take the raw body and read it with `to_bytes` only once `caller()` passed, up to `max_title_chars` × 6 + 64 bytes (a JSON escape spends at most six bytes on a character); a longer body is `bad-title`. New scenario "A template route refuses before reading a body".
- **New and Open in the template editor.** The gateway receives the commands the toolbar hides (`setHiddenCommands`, the test ids of their buttons) and skips New and Open from the keyboard. Save As still saves the template through the save handler. New scenario "The New and Open shortcuts do nothing in the template editor".
- **Duplicate and the free disk.** `duplicate_personal_template` checks the room for the size of the copied file in its write transaction (507 `disk-full`), as a new template does. New scenario "A duplicate below the free-disk floor is refused"; the requirement names the duplicate.
