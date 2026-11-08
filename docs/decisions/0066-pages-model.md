# 0066 — A document holds pages: the current page flat, the others parked, one history

- **Date**: 2026-11-08
- **Status**: Accepted (owner's brief of issue #135); the interface comes with `pages-ui`
- **Change**: `pages-model` (issue #135, UI batch 2026-11-05)
- **Builds on** 0012 (the codec moves bytes, the page never reads a file), 0013 (the inputs and the
  measures are data of the recorded log) and the history of `undo-redo` (one gesture, one step;
  the modified marker is the depth of the stack). Supersedes the format version 1 of
  `document.json`.

## Context

A diagram of an organization often needs more than one board. The owner decided (2026-11-04)
that a document holds an ordered list of pages, each with an id, a name and its own shapes, with
one history for the whole document, the settings, the properties, the language, the export
choices, the counter of ids and the assets kept once for the document, and a file format
version 2 that still opens version 1. This change is the core and file work only.

## Decisions

1. **The current page is flat, the other pages are parked (D1).** `Document` keeps `shapes` and
   `groups`, which hold the content of the current page, and gains `pages: Vec<Page>` and
   `current_page`. `Page { id: PageId, name, shapes, groups }`. The entry of the current page holds
   its id and name only; the others hold their own content. `Document::switch_to(index)` swaps the
   content in two `mem::swap`; `pages_view`, `holds_id`, `all_shapes` and `all_groups` see every
   page; `page_invariants` checks the three invariants (at least one page and a current page in
   range, an empty current entry, no id held twice), a debug assertion after every change of the
   current page or of the list. Every gesture, rule and test that reads "the shapes" reads the
   current page by construction, so no rule had to learn the pages.
2. **The wire form of a document of one default page is the old one (D2).** `pages` (default: one
   page `page-0`, "Page 1") and `currentPage` (default 0) are skipped when they are the default, so
   a document that never used a page serializes byte for byte as before, and the parity fixtures,
   the `seed` arguments and the hand-written `{ shapes }` documents of the tests read as one page.
   This same serde reading is the migration of a version 1 file: one page "Page 1" with every shape
   and group, the counter untouched.
3. **The file form is version 2 (D3).** `document.json` holds `pages` (`id`, `name`, `shapes`,
   `groups` when any) and then, once, the settings, `nextId`, the assets, the description, the
   language and the export choices; no top-level `shapes`, no current page, so the bytes do not
   depend on the page shown. The manifest says 2. The reader reads the manifest first and
   dispatches: version 1 through the flat form, version 2 into pages with the first current;
   `decode_up_to(bytes, known)` is the reader of a given version, which proves that a version 1
   reader refuses version 2. Refused: a version 2 document without a page, two pages of one id,
   two shapes or two groups of one id anywhere; the checks of kinds and assets cover every page.
   The names are cleaned by the editor at the open, not by the codec. Two real archives written by
   the codec of version 1 are checked in (`crates/board-file/tests/fixtures/v1-*.ttufx`).
4. **The session state of a page (D4).** The camera and the selection of a page are remembered in
   the editor for the session when it is left, never saved; a page never shown, created or
   duplicated starts at the origin at 100 % with nothing selected; a file opens on its first page.
   `Editor::enter_page` is the one function that changes the current page; it drops the text box,
   the last clicks, the measured extents and the paste cascade of the page left and makes the page
   draw again (`reset`).
5. **One history; an entry knows its page (D5).** Four operations carry a whole page or a name or
   a move: `PageCreate`, `PageDelete`, `PageRename`, `PageMove`; the editor applies them on undo
   and redo. The history keeps, beside each entry that edits shapes or groups, the page it belongs
   to (told by the editor at every change of page): an undo or a redo of a step of another page
   enters that page first, with its view. When the current page goes, the page right before it
   becomes current, or the one right after for the first; a page that comes back becomes current.
   A switch is no step, clears no redo stack and does not mark the document.
6. **Six recorded inputs (D6).** `createPage { name? }`, `renamePage { id, name }`,
   `deletePage { id }`, `duplicatePage { id, name? }`, `reorderPage { id, index }`,
   `switchPage { id }`, ignored during a gesture or with a text open, for an unknown page and when
   they change nothing. A name is trimmed, cut at 80 characters (Unicode scalar values) and is
   "Page N" (N its position when the name is set) when empty; the same in French and in English. A
   duplicate issues its ids in a fixed order (shapes in paint order, groups, then the page),
   remaps parents and groups, shares the assets, and is named as given or "<name> copy". Page ids
   come from the one counter (`page-{n}`), skipping any id held.
7. **The page side (D9).** `Delta` carries `pages` (id and name) and `page` (the current id) on
   every delta; `BoardGateway` relays them and sends the six inputs; the scene redraws from the
   reset delta. The test hook drives the six operations; there is no control yet (`pages-ui`).
8. **Assumptions where the brief is silent (D12).** Creating and duplicating make the new page
   current; renaming and reordering keep the current page; the armed tool stays armed across a
   switch; the operations are ignored, not queued, while a gesture runs or a text is open (the
   gateway closes an open text first).

## Consequences

- A file saved by this version cannot be opened by an older build (it says the file comes from a
  newer version); there is no downgrade path.
- The flat-plus-parked form is two representations of the current page: the invariants are a
  debug assertion, a property-style test of 300 random inputs and the replay of the fixture
  `pages`.
- The export takes the current page; exporting every page is `pages-export`.
