# Proposal

## Why

A diagram of an organization often needs more than one board: the Base as it is, the Base as it should be, a detail of one Crew. Today a document is one list of shapes, so the user opens several windows and several files. The owner decided that a document holds several **pages** (issue #135, decisions of 2026-11-04). This change is the **core and file work only**: it rewrites the shape of the document in the Rust core and in the `.ttufx` file, with no interface. The tabs, menus and dialogs come with `pages-ui`, which cannot start before this change is merged.

This is the riskiest change of the batch: it touches the document type that every gesture, the history, the clipboard, the codec and the parity fixtures read.

## What Changes

- The document holds an ordered list of **pages**, each with an id, a name and its own shapes (and its own groups). The settings (grid, snap, guides, rules, shadows), the properties (title, author, description), the language, the export choices, the id counter and the assets stay at the level of the document. There is always at least one page. Shape ids, group ids and page ids come from the one counter of the document and are unique across the whole document.
- A page name is free text, trimmed, at most 80 characters; an empty name falls back to "Page N" (N the position of the page); two pages may share a name.
- Six recorded inputs: `createPage`, `renamePage`, `deletePage`, `duplicatePage`, `reorderPage`, `switchPage`. Deleting the last page is refused. A duplicate copies the shapes with new ids and is named "<name> copy" (translated by the page, which sends the name as data).
- **One history for the whole document.** Create, rename, delete, duplicate and reorder are each one undo step; an entry that edits shapes records its page, and undoing or redoing an entry that belongs to another page makes that page current and gives back the selection it had. **Switching page is not an undo step.**
- The camera and the selection are remembered per page, for the session, and never saved. A new page starts framed on the origin at 100 %. A file opens on its first page.
- Containment, selection, the clipboard, the legend, the non-overlap rule and every gesture act on the **current page** only; a shape never belongs to two pages. A paste always issues new ids.
- **BREAKING (file format)**: the format version of the manifest and of `document.json` becomes **2**: `document.json` holds `pages` instead of `shapes` and `groups`. A version 1 file still opens: it is migrated in memory to one page named "Page 1" holding every shape, and the file is not touched until the next save, which writes version 2. An application that knows only version 1 refuses a version 2 file (existing rule). Saves stay repeatable.
- The modified marker follows the history (every page operation but switching marks the document; undo back to the saved state clears it).
- The recorded sessions of the parity fixtures seed version 1 documents and replay unchanged through the migration. A new fixture records a session with pages.
- The gateway and `Delta` carry the page list and the current page; the board draws the current page only; the e2e hook gets a minimal access to the page operations. No user-facing control (that is `pages-ui`).

## Capabilities

### New Capabilities

- `pages`: the list of pages of a document, the names, the six operations and their refusals, the per-page camera and selection, the unique ids across pages, the rule that a gesture acts on the current page only.

### Modified Capabilities

- `board-core`: a session with pages replays identically natively and in Chromium; a version 1 starting document replays unchanged; the board draws the current page only.
- `document-file`: format version 2 with `pages`; the migration of a version 1 file; a version 2 file is refused by a version 1 reader; the pages travel in the file and reopen as saved; the parents are recomputed on every page; saves stay repeatable.
- `undo-redo`: page operations are undo steps; switching is not; undoing a step of another page switches to it; the modified marker with pages; the legend step wording.
- `shape-lifecycle`: ids are unique across the pages; creation, membership and deletion work on the current page.
- `selection-composition`: the selection, select-all, the rectangle, the lasso and the composition commands work on the current page; the selection is kept per page.
- `groups`: a group lives in one page; grouping and ungrouping act on the current page; group ids are unique across pages.
- `clipboard`: copy, cut, paste and duplicate act on the current page, and a copy pastes into another page with new ids; the one-legend rule is per page.
- `legend`: a page holds at most one legend and lists the symbols of its own page.

## Impact

- `crates/board-model`: `Page`, `PageId`, the document fields `pages` and `current_page` (design D1), the constant of the default page name.
- `crates/board-core`: a `pages.rs` module (names, the six operations, the per-page session state), the six `Input` variants, new history operations and the page of an entry, ids unique across pages, `Delta.pages` and `Delta.page`, page-aware undo and redo.
- `crates/board-file`: the version 2 writer and reader, the version 1 migration, the README text, the check of ids across pages; a real version 1 archive checked into `crates/board-file/tests/`.
- `crates/board-wasm`: the glue of `file.rs` and the binding; the generated types.
- `src/`: `BoardGateway` (page list, current page, the operations), the scene draws the current page after a switch (`reset`), `e2e-hook.ts`; `src/i18n/` gets the words that `pages-ui` will need only if this change shows one (it shows none: the default name is "Page N" in both languages and the copy suffix is sent by the page).
- `e2e/helpers/files.ts` reads and builds archives of both versions; `e2e/helpers/editor.ts` reads the current page.
- Shell: nothing goes through the `HostAdapter` and no window, dialog or menu changes; the change is still **touchy** (file handling, and a gesture-wide model change): the gate runs with `--desktop`.
- Documentation: a decision record `docs/decisions/0066-pages-model.md` and its row in `docs/decisions/README.md`, written during apply; `docs/prd.md` is untouched.
- No new dependency; layering tests stay green.
