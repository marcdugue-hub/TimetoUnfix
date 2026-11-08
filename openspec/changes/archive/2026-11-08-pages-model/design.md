# Design

## Context

- The document is `board_model::Document { shapes, settings, next_id, assets, groups, description, language, export, meta }`: one list of shapes. About 400 places in `board-core`, `board-file`, `board-wasm` and `board-model` read `doc.shapes` or `doc.groups`, 174 literals build a `Document { .. }` (86 in `editor_tests.rs`), and about 1,360 lines of `e2e/` seed `{ shapes: [...] }` or read `document().shapes`. The parity fixtures (`crates/board-core/tests/fixtures/*.json`) hold a starting document and an expected final document in that flat form, deserialized as `Document` on both sides and compared with `==`.
- The history (`history.rs`) is a list of `Entry { ops }`; an `Op` is a `Create`, `Delete`, `Modify`, `Reorder` or `Groups` on the shapes of the document. The editor holds the session state (selection, camera, tool, gesture, text box, paste cascade) outside the document (`editor.rs`). The modified marker compares the depth of the undo stack with the saved depth (`undo-redo`, decision 0042).
- Ids come from one counter (`ids.rs`): `issue_id` checks `doc.find`, which looks at `doc.shapes`.
- The codec (`board-file`) may depend on `board-model` only; `board-core` may not use a file library, a clock or a random source (`crates/board-core/tests/layering.rs`). Rules that need a decision (the groups of a file that are inconsistent, the parents to recompute) live in `Editor::open`, not in the codec.
- Opening, saving, Open and Save As go through the `HostAdapter` as bytes; the page never interprets them (decision 0012). See `proposal.md` for the motivation and the owner's decisions (issue #135).

## Goals / Non-Goals

**Goals:**

- A model with pages whose file form is exactly the owner's: an ordered list of pages, each with an id, a name and its shapes; the settings, properties, language, counter and assets at the document level.
- Every existing gesture, rule and test keeps working on "the shapes" with no change of code, because it works on the current page (the spec rule "A gesture acts on the current page only" holds by construction, not by a filter added to each rule).
- The parity fixtures and the 1,360 lines of `e2e/` that seed a flat document stay as they are.
- The riskiest steps are small and each is covered by a test: the swap of the current page, the page recorded in a history entry, the codec.

**Non-Goals:**

- No control, tab, menu, dialog or shortcut for the pages (`pages-ui`), and no new word in `src/i18n/`.
- No export of all the pages (`pages-export`): the export takes the current page, which is what `document().shapes` gives.
- No cross-page drag, no "move to page" command: the clipboard is the way (`pages`).
- No limit on the number of pages, no thumbnail, no page-level settings or background.

## Decisions

### D1. The current page is stored flat; the other pages are parked

`Document` keeps `shapes` and `groups`, and they hold **the content of the current page**. It gets two fields: `pages: Vec<Page>` and `current_page: usize`. `Page { id: PageId, name: String, shapes: Vec<Shape>, groups: Vec<Group> }`, `PageId(pub String)`. Invariants, checked by a debug assertion after every operation that touches pages and by a test:

1. `pages` is never empty and `current_page < pages.len()`.
2. The entry `pages[current_page]` holds the **id and the name** of the current page and has **empty** `shapes` and `groups`; the content of the current page is in `Document::shapes` / `Document::groups`. The other entries hold their own content ("parked").
3. Ids of shapes, groups and pages are unique across `Document::shapes`, `Document::groups` and every `pages[i]`.

A pure method of the model, `Document::switch_to(index)`, swaps the flat content with the parked content of the page at `index` (`std::mem::swap`, O(1) in the size of the pages) and sets `current_page`. Everything that must see every page — the codec, the ids, the duplicate of a page, the page-by-page normalizations of an open — goes through three helpers of the model: `Document::pages_view()` (the full list with the content of the current page filled in, for the codec), `Document::holds_id(&str)` (any shape, group or page, anywhere) and `Document::all_shapes()` (an iterator across the current and the parked pages).

Why: it keeps the gesture code, the rules, the history, the clipboard and 7,000 lines of tests as they are, so no earlier behavior that reads "the shapes" can read the wrong page; the change is a small set of additions instead of a rewrite of 400 places. A gesture that cannot see another page cannot move, select or collide with it.

Alternatives:

- **`Document { pages }` only, with accessors `doc.shapes()` and `doc.shapes_mut()` taking the current page** (the shape of the file). Rejected for this change: it is the cleaner end state but touches about 400 code lines, 174 literals and the 1,360 test lines for no behavior, in the riskiest change of the batch, and it would make every parity fixture a regenerated one. Nothing in D1 prevents it later: the invariant 2 is the only thing that would go.
- **A `Project { pages: Vec<Document-like> }` type above `Editor`**. Rejected: the settings, counter and assets would be duplicated or shared by reference, and two editors would need one history.
- **The parked content kept in the `Editor`, not in the document.** Rejected: the document would no longer be self-contained (`seed`, `document()`, the fixtures and the codec read it whole).

### D2. The in-memory and wire form of a document stays the old one while it has one default page

`pages` is `#[serde(default = "default_pages")]` and `current_page` is `#[serde(default)]`; both are `#[tsify(optional)]`. `default_pages()` is one page `Page { id: "page-0", name: "Page 1" }`. `pages` and `current_page` are **skipped when serializing** while they equal that default (the one page with the default id and name, current_page 0), so that a document that never used a page serializes **byte for byte as before**. Consequences, each covered by a test: a fixture, a `seed` argument or a hand-written `{ shapes: [...] }` of the e2e reads as one page "Page 1" with no change; the expected documents of the parity fixtures, read the same way, equal what the editor ends with; the generated TypeScript type `Document` gains optional members only, so no existing literal stops compiling. A document with a second page, or with a page renamed, serializes `pages` (the parked content included) and `currentPage`: that is the form `seed` and `document()` exchange, not the file.

This **is** the migration of a version 1 file: the version 1 `document.json` is read by the same serde code, with no `pages`, and gives one page "Page 1" with every shape and group. It uses a fixed id (`page-0`) and does not touch `next_id`, so the counter of a version 1 file is the counter of the document (spec `document-file`, "A version 1 file opens as one page").

### D3. The file form is a separate pair of types in `board-file`

The version 2 `document.json` is `{ pages: [{ id, name, shapes, groups? }], settings, nextId, assets, description?, language?, export? }`, with no top-level `shapes` or `groups` (spec `document-file`). `board-file` gets a private serde pair, `FileDocumentV2` (read) and a borrowing writer built from `Document::pages_view()`, so that the in-memory form of D2 and the file form cannot be confused and the writer is repeatable (struct field order fixed, `groups` skipped when empty as today). The manifest carries `formatVersion: 2`.

Reading dispatches on the manifest version, read before `document.json`: `1` → the flat serde of D2; `2` → `FileDocumentV2` converted to a `Document` (the first page becomes the flat content, `current_page = 0`, the others are parked); a version above the one the reader knows → `FileFormatTooNew` as today. The version the reader knows is a parameter of an inner function, `open_up_to(bytes, known)`; `open` calls it with `FORMAT_VERSION = 2`. That is how the spec scenario "A version 1 reader refuses a version 2 file" is tested (no build of the application knows only version 1 any more).

Checks added to the validation that exists (`InvalidFile`): a version 2 document with no page; two pages with one id; two shapes or two groups with one id anywhere (the existing checks of kinds, assets and declared assets iterate `Document::all_shapes()` so that they cover the parked pages). Names, parents, groups, markers, angles and the legend size are **not** cleaned by the codec: `Editor::open` does it page by page (D8), as it already does for one page.

The README text gains one bullet on `pages`; its first line is unchanged.

### D4. Switching and the session state per page

`Editor` gets `views: BTreeMap<PageId, PageView>` with `PageView { camera: Camera, selection: Vec<ShapeId> }` (session state: not in the document, not saved, not a record). `Editor::enter_page(index)` is the one function that changes the current page, used by `switchPage`, by the operations of D6 and by undo and redo (D5):

1. save the camera and the selection of the page being left under its id;
2. `doc.switch_to(index)`;
3. restore the view of the page entered (default: `Camera::default()`, empty selection), keeping only the selected ids the page still holds;
4. clear what belongs to the page the user left: `text_box`, `last_click`, `last_handle_click`, `extents`, `asked`, `paste_repeat`, `editing` (it is `None` already: the operation is refused while a text is open);
5. mark everything dirty: `reset = true`, `order_dirty = true`, `dirty` = the shapes of the page entered. The `Delta` then makes the page forget what it drew and draw the page.

The armed tool and the settings are not touched. `switchPage` is ignored when `gesture` is not `Idle` or a text is open, when the id is unknown, or when it is the current page. A page that is left keeps its remembered view for the session even after it is deleted (an undo of the deletion gives it back); the map is dropped at `seed` and `open`.

### D5. One history; an entry knows its page

`Entry` gets `page: Option<PageId>`. `History` is told the current page by the editor (`history.set_page(id)`, called by `enter_page` and by the page operations) and stamps every recorded entry whose ops edit shapes or groups, so the ~60 call sites of `history.record(...)` do not change. Page operations are four new `Op` variants that carry the whole page and its index, so they are self-contained and reversible by value:

| Op | Forward | Backward |
|---|---|---|
| `PageCreate { page: Page, index }` | insert the page at `index` and make it current | remove it |
| `PageDelete { page: Page, index }` | remove it | insert it at `index`, make it current |
| `PageRename { id, before, after }` | set the name | restore |
| `PageMove { id, from, to }` | move in the list | move back |

(`PageCreate` and `PageDelete` mirror `Create` and `Delete`; a duplicate is a `PageCreate` of the copy.) Entries of page operations have `page: None`. The current page is kept by **the same rule everywhere** a current page disappears (deletion, undo of a creation or a duplication, redo of a deletion): the page right before it in the list, or the page right after it when it was the first; and a page that comes back by an undo or a redo of a creation, a duplication or a deletion becomes current. `PageRename` and `PageMove` keep the current page (a move updates `current_page` so that it names the same page).

Undo and redo of an entry with `page: Some(p)` where `p` is not the current page: the editor first calls `enter_page` for `p` (D4: the view and the selection of `p` come back), then applies the entry; the existing undo code then removes from the selection the ids the step made vanish. An entry whose page no longer exists cannot occur: a page is removed only by a step that is on the same stack, above the entries of that page, so undoing in order brings the page back before its entries are undone (this is the proof the tests check, with a session that edits a page, deletes it, and undoes twice).

`Entry::between` and the other builders are unchanged. Group operations (`Op::Groups`) read `doc.groups`, which is the current page's: the entry stamped with the page is enough, because `enter_page` ran first.

Why not a page id inside each `Op`: it would change every constructor of an `Op` (about 40) and let one entry hold ops of two pages; one entry is one gesture, and a gesture runs on one page.

Alternative: one history **per page**. Rejected by the owner (one history for the document, as for the other settings) and it would make "undo the last thing I did" depend on the page.

### D6. The six inputs and their rules

New `Input` variants, with `t` like all the others, serde camelCase tags `createPage`, `renamePage`, `deletePage`, `duplicatePage`, `reorderPage`, `switchPage`:

- `CreatePage { name: Option<String> }`, `RenamePage { id, name }`, `DeletePage { id }`, `DuplicatePage { id, name: Option<String> }`, `ReorderPage { id, index }`, `SwitchPage { id }` (ids are strings; `index` is a number of the list, clamped).
- All six are ignored while `gesture` is not `Idle` or a text is open. An unknown id is ignored. Nothing is recorded for an operation that changes nothing.
- `clean_page_name(raw, position) -> String` (`board-core/src/pages.rs`, public for the tests): trim (Unicode whitespace), keep the first 80 characters (Unicode scalar values, `chars().take(80)`, not bytes and not grapheme clusters), and for an empty result return `default_page_name(position)` = `"Page {position}"`, a function of `board-model` because the version 1 migration needs the same string. The position is 1-based, taken at the moment the name is set.
- `createPage`: the page is appended; its default name uses its position; it becomes current (`enter_page`), the view is the default one. Id: `issue_page_id` = `page-{n}` from the counter, repeated until `holds_id` is false, so the first created page of a migrated document skips `page-0`.
- `deletePage`: refused when it is the only page. Removes the page (the current page's content is read from the flat fields when it is the current page); applies the neighbor rule of D5.
- `duplicatePage`: copies the page (the flat content when it is the current page, the parked content otherwise): ids are issued in a fixed order, shapes in paint order first, then groups in list order, then the page id (so a replay gives the same ids); `parent` and `group` of the copies and `parent` of the copied groups are remapped to the new ids; assets are shared; the copy is inserted right after the original and becomes current. The name is the one given or `"{name} copy"` (English, because the core holds no interface text and the page sends the translated name as data; the cleaning rule applies). A page that holds a legend gives a page that holds a legend (the legend is a shape like the others and its size is a function of its page).
- `reorderPage`: `index` is clamped to the last position; the move is a no-op (nothing recorded) when it leaves the page where it is.
- The default name "Page N" is spelled the same in French and in English, so the core holds it as a constant of the model and the spec's "in the language of the document" is satisfied for both languages without a dictionary in the core. If a third language ever spells it differently, the page would send the name as it does for the copy; no code of this change prevents that.

### D7. Gestures need no change; two places need care

Everything that reads `doc.shapes` reads the current page (D1). Two session caches hold shape ids of a page and are cleared by `enter_page`: the paste cascade (`paste_repeat`) and the text extents. The `Duplicating` gesture keeps a clone of the whole `Document` for Escape: it now includes the parked pages (a clone of a few vectors at the first move of an Alt-drag); page operations are refused during a gesture, so restoring that clone cannot lose a page.

The legend: `ShowLegend` finds "the legend" among `doc.shapes`, so it is the legend of the current page; the rows are derived from the same shapes. `settle_legend` runs for the page entered by `enter_page` only if a test shows a parked legend can be stale (it cannot: a parked page does not change).

The non-overlap rule, the guides, the snap, the membership and the selection read the current page's shapes by construction (spec `pages`, "A gesture acts on the current page only", a guard scenario each).

### D8. Opening and seeding work page by page

`Editor::open` and `Editor::seed` run the normalizations that exist (groups, language, angles, markers, marker places, parents, legend size) **once for each page**: `for i in 0..pages.len() { doc.switch_to(i); normalize...; }` then `doc.switch_to(0)`, so the code of the normalizations is unchanged and cannot see another page. After it, the names of the pages are cleaned by `clean_page_name` (the codec does not), `current_page` is 0, and `views`, `history` and the session are fresh.

### D9. `Delta`, the binding, the gateway and the hook

`Delta` gets `pages: Vec<PageInfo>` (`PageInfo { id: String, name: String }`, camelCase, `Tsify`) and `page: String` (the id of the current page), written on every delta (a few strings; the 8 ms budget of `board-core` is unaffected and a test of the baseline keeps checking it). `Board.document()` returns the form of D2. `BoardGateway` exposes `pages()`, `currentPage()` and one method for each of the six inputs, sending the recorded input like every other command. The scene already redraws from a `reset` delta, so a switch needs no new drawing code. `e2e-hook.ts` gets `pages()` (the list and the current id) and the six operations as thin calls to the gateway: the brief says create and switch are enough, but the scenarios of `pages` and `undo-redo` need the four others, and each is one line. The hook is behind `?e2e=1` as today.

### D10. Tests, order and the fixtures

- Rust tests live in `crates/*/tests/*.rs` (not in `src/`), so that a test commit touches only test files (`tdd-check.sh` counts `crates/*/tests/` as tests and `crates/*/src/` as implementation).
- A new item the tests name (an `Input` variant, a field, a function) is first added as the smallest stub that compiles (`todo!()`, a no-op match arm, a field with its default) in the test commit, declared with a `Stub:` line, as the protocol allows.
- The **parity fixtures are not regenerated**: they seed version 1 documents and replay through the default page (D2). One **new** fixture, `pages.json`, is recorded with `UPDATE_FIXTURES=1 npx playwright test e2e/replay-fixtures.spec.ts --project=chromium -g "pages"`; its starting document is a version 1 document and its log creates, renames, duplicates, reorders, switches, undoes across pages and deletes a page. `crates/board-core/tests/replay.rs` already replays every file of the directory.
- A **real version 1 archive** is made once, at the first task, with the codec **as it is before the change** (a throwaway `cargo test`/`example` run from a scratch directory, never committed), and checked in as `crates/board-file/tests/fixtures/v1-*.ttufx` (three shapes, a group, and a second one with a language, a description, a title, a counter and one asset). The migration tests open them.
- `e2e/helpers/files.ts`: `readTtufx` returns `document` with a flat view of the first page added (`shapes` and `groups` of the first page) when the file is version 2, so that the existing tests that read `readTtufx(...).document.shapes` keep reading what they read; `manifestOf` keeps writing version 1 by default (hand-built files exercise the migration) and takes `{ formatVersion: 2 }`; a `buildTtufxV2` helper builds a version 2 document from pages.
- The existing scenarios that say "the manifest has the format version 1" move to 2 (the delta of `document-file`); the tests that assert it are edited with the same intention in a test commit of their own, with the reason in the message, before the codec is changed.

### D11. Shell-dependent parts

Nothing goes through the `HostAdapter` that did not before: Open, Save and Save As still move bytes. No new function of the adapter, no IPC channel, no preload change, no menu entry, no packaging change. The change is **touchy** because it changes what a file is and every gesture reads a model that changed: the gate runs `--desktop`, and the desktop smoke opens and saves a file of two pages in the real shell.

### D12. Assumptions where the brief is silent

- Creating and duplicating a page make it current (an editor where the new page opens somewhere else would be odd; `pages-ui` can still show it in its tab). Rename and reorder do not change the current page.
- Undo and redo of a rename or a reorder do not switch page (they edit no shapes); undo and redo of a creation, a duplication or a deletion do (D5).
- The armed tool stays armed across a switch; the selected text box, the paste cascade and the drawn-text extents are dropped.
- The operations are ignored (not queued) while a gesture runs or a text is open; the UI of `pages-ui` ends the edit first, as every other palette command does.
- A page name keeps characters, not grapheme clusters: an emoji made of several scalar values may be cut in the middle at the 80th. Accepted: the limit is a guard, not a typographic rule.
- The default page id is `page-0` and a migrated document never changes the counter.

## Risks / Trade-offs

- [The flat-plus-parked form is two representations of one page, and an operation that forgets to go through `switch_to` could leave content in the wrong place] → The three invariants of D1 are checked by a debug assertion after every page operation and by a property-style test that runs a pseudo-random sequence of the six operations, undos and redos (a small generator with a fixed seed in the test, no new dependency) on a seeded document and compares the result of `pages_view()` with a straightforward model (a `Vec<Page>`) kept by the test; the replay fixture runs the same through WASM.
- [Undo across pages is new behavior in the history, the heart of the change] → The tests of D5 are written first and cover: a step on another page, a step on a page that was deleted and brought back, a creation undone from another page, and a long pseudo-random session; `Entry` stamping is the only change to the call sites (none).
- [The version 2 codec: a writer that drops a field or a reader that accepts a bad file] → The round trip is tested for a document that uses every optional field the document holds (description, language, export, assets, groups, settings) on several pages; the invalid cases of the spec are one test each; the two real version 1 archives are checked in; saves are compared byte for byte.
- [`pages` skipped when default may hide a bug where a renamed page `Page 1` is lost] → A test renames the only page and serializes; `PartialEq` of the default is by value of the whole page.
- [The 1,360 lines of e2e and 7,000 of core tests read the flat form; a hidden dependency on a single page could stay unseen] → They are not edited; the full `npm run test:e2e` and `npm run test:core` are the proof, plus the new guard scenarios for the second page.
- [`Delta` carries the page list on every input] → A few short strings; the baseline test of `board-core` (8 ms at the 95th percentile) still runs.
- [A session cache that keeps ids of a page after a switch (`extents`, `asked`, `paste_repeat`, `text_box`, `last_click`)] → Listed in D4 step 4 and each has a guard scenario or a unit test.
- [A third language spells "Page" differently] → See D6; the constant is in one place.
- [Parked pages are cloned by the `Duplicating` snapshot and by `Document::clone` in the editor tests] → Small vectors; no measurable cost at the baseline size.

## Migration Plan

- Format: version 2 is written from the first save after the change; version 1 files open as one page and are untouched until saved. A user who saved with the new version cannot open the file in an older build (it shows the "newer version" alert); there is no downgrade path and none is planned (a pre-1.0, owner-only format).
- Order of the apply step (details in `tasks.md`): fixtures first (real version 1 archives, made with the old codec); then the model and the names; ids across pages; the six operations in the core with their undo steps; the codec and the glue; the binding, gateway, hook and the Playwright tests; the new parity fixture; the decision record; the full gate with `--desktop`.
- Rollback: revert the change; files saved in version 2 stay readable only by this change.

## Notes of the apply step

Decision record: `docs/decisions/0066-pages-model.md`. Where the apply step differs from the plan:

- **The page of an entry is kept by the history, not as a field of `Entry`** (D5). `Entry { ops }`
  is built literally in 26 places of `board-core`; the history stores each entry with its page in a
  private `Stamped` record, stamped at `record` from the page the editor tells it
  (`History::set_page`, called by `enter_page` and at a seed or an open), and exposes
  `next_undo_page` and `next_redo_page`. The behavior is the one of D5; no builder changed.
- **The page operations are applied by the editor.** `Op::apply` does nothing for the four page
  operations; the editor reads the entry before the undo or the redo (`History::next_undo`,
  `next_redo`) and applies them itself (`apply_page_ops`), because they need the session (the views
  and the current page).
- **The codec functions are `decode` and `decode_up_to`** (the plan said `open` and `open_up_to`);
  the codec of this repository names its reader `decode`.
- **Reading a version 2 file reuses the lenient readers of the document**: the `document.json`
  is read as a JSON value, `pages` is taken out and read as pages, and the rest is read as a
  document with no shape, so the readers of the export choices, the numbers and the alignments are
  the same for both versions. A version 1 file drops any `pages` or `currentPage` key it holds.
  The ids held twice are refused for both versions.
- **A seed starts on the first page too**, and a document handed over with no page or a current page
  out of range reads as the first page (`settle_pages`): the plan said so for the open; the seed
  follows the same rule so that the hook and the fixtures cannot leave the editor on an invalid
  page.
- **The glue module of the binding is public** (`pub mod file` in `crates/board-wasm/src/lib.rs`),
  so that `crates/board-wasm/tests/pages_file.rs` (task 7.4) reaches `open_bytes` and `save_bytes`
  natively; nothing else of the binding changed.
- **The Vitest cases of the hook (8.5) were not written**: the hook functions are one-line calls of
  the gateway, which needs a browser; the Playwright tests of `pages.spec.ts` and the others drive
  every one of them.
- **`readTtufx` adds the flat view of the first page as non-enumerable properties**, so that a test
  that rebuilds an archive from what it read writes only the file form, and `toEqual` ignores it.
- **The page operations close an open text in the gateway** (`endEdit`) before they are sent, as a
  press on any other control does; the core still ignores them while a text is open.
- **Undo of a creation follows the rule of the neighbor**: the page right before the removed page
  becomes current, which is the page that was current before the creation when the page was created
  from the last page (the scenario of the spec), and the page before it otherwise.
