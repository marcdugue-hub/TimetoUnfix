# 0147 - Personal page templates of the online owners

**Status**: Proposed (decisions of issue #349, epic #341, 2026-12-23; change `personal-page-templates`).

## Context

Issue #349 asks for personal templates on the online server: a card Templates on the signed-in documents page (New template, open, rename, duplicate, delete), Export as template in the "..." menu of a page, a single-page template editor without the Pages menu, sharing or presentation tools, snapshots that keep their look in any document, copies independent of their source, owner-only access and erasure with the account. The batch decisions add: management is online only; a deletion is confirmed and final; frames are left out of a copy (each frame makes a slide) with the rest kept in place, no slide sequence, no frame creation or presentation control in the editor; the card shows personal templates, server templates appear in the picker (#356). The read-only catalogue of decision 0145 left the `/templates` routes to this change.

## Decision

- **Storage** (D1): schema version 9 adds a table `personal_templates` (id, owner, title, page, elements, images, sha256, the checked `.ttufx` bytes, updated) with an index on the owner. The bytes are the file as received; the title column is the authority (a rename changes only it). Images live inside the file: outside the image quota and the media collector, so a template stays whole when its source board goes.
- **Ids** (D2): 22 characters from the random source of board names, compared with the caller's rows only, never a path; told apart from catalogue ids by route.
- **Routes** (D3, `crates/board-server/src/personal.rs`): `GET /templates` (`{ templates: [{ id, title, page, elements, images, sha256, updated }] }`, `updated` descending), `POST /templates` (an empty one-page template), `POST /templates/import` (a `.ttufx` body, its title from the manifest), `GET /templates/{id}` (the bytes, `application/zip`, attachment), `PUT /templates/{id}` (new bytes, the title kept), `PUT /templates/{id}/title`, `POST /templates/{id}/duplicate` (`{ title }`, "Copy of <title>" in the page's language), `DELETE /templates/{id}`; `Cache-Control: private, no-cache`, `nosniff`, `no-referrer`; `/templates/` an empty 404.
- **Checks of a file** (D4), shared by create-from-file and save: the caller (session, CSRF, origin on writes) before the body; the owner's import slot (429 `import-running`); the body read up to `max_personal_template_bytes` (413 `too-large`); the archive bounds of the import (`too-large-unpacked`); `decode_template` (`invalid-file`, `too-new`, `not-one-page`); no shape of `Family::Frame` and no slide sequence (`has-frames`); the document validation and image pipeline of the import (`bad-image`); the count cap (`too-many-templates`) and the free-disk floor (`disk-full`) in the write.
- **Authorization** (D5): every query filtered by the owner; another account's id answers 404 like an unknown one; no session, no CSRF token or a foreign origin: 403 before any lookup or body read; guests, readers and trusted address roles reach nothing.
- **Logs** (D6): `personal-template-created`, `-saved`, `-renamed`, `-duplicated`, `-deleted` (`id`, `bytes`) and `personal-template-refused` (`route`, `reason`); never a title, page name, text, owner id, name or address.
- **Erasure** (D7): `Store::forget_owner` deletes the owner's templates in its transaction.
- **Snapshot** (D8): `board_core::template::page_template` (bound as `page_template` of the binding) makes a one-page document of a page: its name, background and tool set; its shapes without frames, at their places; its groups without frame members (a group left with fewer than two members dropped); its connectors (an end on a removed frame left free where it was); document colours and text sizes written out as drawn; no document colours, default text sizes, no presentation, export settings or description; only the assets its shapes name; titled with the page name. The page builds the file with the images as the online Save does.
- **Frames in the editor** (D9): the session's `frames_allowed` flag (`set_frames_allowed`), off in the editor: a paste leaves the frames out and lands the rest where it would have landed; the Frame tile and the Presentation button are absent; `has-frames` on the server is the last guard.
- **Template editor** (D10): `/?template=<id>` opens the board page in a template mode: no WebSocket, a local session opened from `GET /templates/{id}`, the title from the listing with the word "Template" and the save status in the top bar, the account menu at its end; no page control, Share, Presentation button, Frame tile, Lead button, participants, New, Open, Save As or Properties. It saves one second after the last change of the document (every delta with a patch, undo and redo included), one save at a time, the core's snapshot of its page as the body; a refusal shows "Not saved" and the alert, tried again at the next change or Save (no timed retry); Save and its shortcut save at once, without a file or a dialog. Without a session the sign-in screen; another id the screen "This template cannot be opened." with the theme logo and a link to My boards. Its words follow the browser's language.
- **Page module** (D11): `src/app/collab/templates.ts` is the only module of the page that names `/templates` (`src/layering.test.ts`); the documents page and the page menu get its calls as props.
- **Documents page** (D12): a card Templates between Shared with me and Trash (New template under its heading; each row a link to the editor, its date and a More menu of Rename, Duplicate, a separator and Delete in the danger colour; a confirmation dialog for Delete; "No templates yet." without one); New board and Import a board move into the card My boards. The search field does not filter the card. Managing templates touches no board history.
- **Export as template** (D13): an item of the menu of a page after Tools…, offered only on a page joined to an online board by a signed-in owner (the condition of Share); it exports at once, titled with the page name, and tells the outcome in a polite live region of the board; nothing enters the history.
- **Security**: owner-only routes with session, CSRF and origin; every stored file checked like an import plus one page and no frame; `max_personal_templates` (100) and `max_personal_template_bytes` (5 MiB) in the TOML configuration, refused at 0, documented, so an owner holds at most 500 MiB of templates by default; writes that carry a file take the import slot and respect `min_free_disk_gb`; logs without content; erasure with the account, stated on the privacy page.

## Owner flags (choices the brief left open, taken as hypotheses)

1. Storage as a checked `.ttufx` blob in its own table, images inside it and outside the image quota.
2. The routes above; the listing fields of the catalogue plus `updated`.
3. Another owner's id answers 404, not 403.
4. Caps of 100 templates of 5 MiB per owner; writes share the import slot.
5. A new refusal `has-frames` for a file holding a frame or a slide sequence.
6. The snapshot made by the core in the browser; the editor normalises before each save.
7. The editor saves by itself one second after a change; the Save shortcut saves at once; no Save button of its own (the File group's Save saves the template).
8. The editor shows Export (image), Help and the Display group; it hides New, Open, Save As, Properties, the page control, Share, Presentation and Lead.
9. Export as template exports at once, titled with the page name, with a notice; no naming dialog.
10. Export as template only for a signed-in owner of an online board.
11. The card Templates between Shared with me and Trash, not filtered by the search; "No templates yet." without one.
12. The account deletion dialog and the privacy page name the templates.
13. French words: Modèles, Nouveau modèle, Modèle sans titre, Exporter comme modèle, Supprimer ce modèle ?, Enregistrement…, Enregistré, Non enregistré.
14. No undo requirement for managing templates on the documents page.
15. No timed retry of the autosave.
16. No Page Up / Page Down scenario in the editor.
17. The snapshot scenarios of `document-file` tested in the core, plus one e2e test of the images the page collects.
18. "Deleting the source board keeps the template" is a server test.

## Applied (2026-12-23)

- The binding names are snake case like the rest of the binding: `page_template(page_id)`, `set_frames_allowed(on)`.
- The writes that carry a file (`POST /templates/import`, `PUT /templates/{id}`) take the import slot and check the free disk; `POST /templates` and `/duplicate` check only the count cap.
- `personal-template-refused` covers every refusal after the caller check, with `route` one of `create`, `import`, `save`, `rename`, `duplicate`, `delete`.
- A text that follows a document size gets it as its own `fontSize`; a text at the kind's automatic size stays automatic. A group left with one member is dropped and that member moves to the group's parent.
- The board notice of Export as template is cleared after eight seconds; a refusal is told in the same polite region ("The page could not be exported as a template: <reason>.").
- The template editor keeps the template's tool set but takes the Presentation family out of its palette; the save status appears from the first change ("Saving…" from the change to the end of the save).
- The Save command and shortcut of the editor go through `setSaveHandler` of the gateway; Cmd/Ctrl+O and Cmd/Ctrl+N keep their usual action (their buttons are hidden).

## Consequences

- #356 reads personal templates through `/templates` and the catalogue through `/catalogue`, both with the same listing shape.
- A template is a document of its own: a later change of its source board never reaches it.
- The desktop app shows no Export as template and has no template editor.
