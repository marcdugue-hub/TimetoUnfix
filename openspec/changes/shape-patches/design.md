# Design: shape-patches

## Context

- The history (`crates/board-core/src/history.rs`) records one `Entry` of `Op`s per step: `Create`, `Delete`, `Modify` (before and after), `Reorder`, `Groups` (whole list before and after), the page operations (`PageCreate` with the whole page, `PageDelete`, `PageRename`, `PageMove`), `PageShape`, `PageBackground`, `Slides`, `DocumentColors`, `TextSizes`, `DocumentSettings`, and `PageShapes` (the whole shape list of the current page, the step of an agent command). Entries are stamped with their page; undo and redo of an entry of another page switch to it. `History::amend_last` adds operations to the last entry after it was recorded (slides, the text growth of a command).
- Some document state changes with no step: the rule switches, grid, snap, guides, shadows (`Settings`), the document properties and language (dialog), the Export choices. Derived data is settled in `take_delta` after every input (connectors, legend, frame heights, slides) and is never a history operation.
- The collaboration spike (decision 0102) added `Input::RemoteShapes { put, delete }` (whole records on the current page, no rule, no step) and a page client (`src/app/collab/`) that sends, every 50 ms, the records the page's deltas changed, during a gesture too, as `put`/`delete` JSON ops. The server stores opaque JSON per shape. Decision 0103 added `Input::SetAuthorSeed`; every id of a seeded session is `<kind>-<seed>-<n>`, groups and pages included.
- Owner's decisions for this change: brief of issue #234 (operations follow `Op`, author and base version, serde; a page with its content is one operation; `PageShapes` split per shape; document-level settings are operations; `apply_remote` returns the usual `Delta`; remote change of a shape under my gesture: last writer wins at the end of my gesture; round trip property native and WASM).

## Goals / Non-Goals

**Goals:**

- One versioned, serialisable patch per recorded step, undo and redo included, produced by the core.
- One core input that applies a remote patch on any page, with no history, no rule, and the usual `Delta`.
- Agent command steps recorded per shape, so that undo never overwrites other people's shapes.
- A tested round trip: the patches of every parity session rebuild its content, natively and in Chromium.

**Non-Goals:**

- The server side: numbering, storing and validating patches, the welcome with a whole document (`sync-server`).
- Switching the page client and the relay from the spike's records to patches, reconnection, the in-flight rule over patches (`sync-server`).
- Roles (owners only for document settings), the selection lock, presence.
- Assets (images) over the network: a later change with its own path and limit.
- Compression or field-level diffs (decision 0102: whole records stay).

## Decisions

### D1. Patch types live in `board-model`; producing and applying them in `board-core`

New module `crates/board-model/src/patch.rs`: `Patch { v: u32, author: Option<String>, base: u64, ops: Vec<PatchOp> }` and `PatchOp`, plain data with `serde` (and `tsify` under the `ts` feature, like `Shape`). Data only: no logic but `PATCH_VERSION = 1`. A later server can deserialise a patch against the model types (decision 0102's "validate every record against `board-model`") without depending on the editor. Producing a patch from history entries and applying one to a `Document` live in `crates/board-core/src/patch.rs`; the session-aware part (current page, view, selection, deferral) in `crates/board-core/src/editor_remote.rs`. No new crate, no new dependency: `layering.rs` and `src/layering.test.ts` do not change.

Alternative rejected: deriving `Serialize` on `history::Op`. `Op` carries `before` states that a receiver must not trust (its state differs), and `PageShapes` must not exist on the wire.

### D2. Wire format, version 1

JSON object, members in camelCase, operations tagged by `op` (`#[serde(tag = "op", rename_all = "camelCase")]`):

```json
{"v":1,"author":"ab","base":12,"ops":[
  {"op":"put","page":"page-1","shape":{"id":"postIt-ab-3","kind":"postIt","x":10,"y":20,"w":200,"h":200},"index":2},
  {"op":"delete","page":"page-1","id":"postIt-ab-1"},
  {"op":"order","page":"page-1","id":"base-ab-0","index":0},
  {"op":"group","page":"page-1","group":{"id":"group-ab-4"}},
  {"op":"ungroup","page":"page-1","id":"group-ab-2"},
  {"op":"pageCreate","page":{"id":"page-ab-5","name":"Ideas","shapes":[],"groups":[]},"index":1},
  {"op":"pageDelete","id":"page-ab-5"},
  {"op":"pageRename","id":"page-1","name":"Board"},
  {"op":"pageMove","id":"page-1","index":1},
  {"op":"pageBackground","id":"page-1","color":"#ffffff","slot":null},
  {"op":"slides","ids":["frame-ab-7"]},
  {"op":"documentColors","colors":[...]},
  {"op":"settings","settings":{...}},
  {"op":"properties","properties":{"title":"Retail","author":null,"description":null,"language":"fr"}}
]}
```

- `put` holds the whole shape after the change (decision 0102: whole records); `index` (its place in the paint order of the page) is written for a shape the step created or restored, left out otherwise.
- `settings` holds the whole `board_model::Settings` (rules, grid, snap, guides, shadows, frame ratio, transition, text sizes); `properties` the whole `DocumentProperties` plus the language. Whole states, last writer wins, like a shape.
- `author` is left out without a seed; `base` is the sequence number of the last remote patch the session applied, 0 at the start (the welcome's number is given by `sync-server` through the same input, D6).
- A remote patch whose `v` is not 1 is ignored whole. A JSON that does not deserialise is refused by the binding before it reaches the core (the server validates first in `sync-server`).
- `Delta` gains `patch: Option<Patch>`, left out when none.

### D3. Where a patch comes from: the outbox of the history

`History` keeps an outbox of what it applied since the last drain: `record`, `record_on` and `record_unpaged` push the entry (forward) with its page, `undo` pushes it backward, `redo` forward, `amend_last` pushes the amended operation alone. `clear` (seed, open) empties it. At the end of `take_delta`, after the derived data is settled, the editor drains the outbox and builds the patch (`patch::build`) from the touched keys, reading the document **as it is now**:

- each shape touched by an operation (`Create`, `Delete`, `Modify`, `Reorder`, `PageShape`) on its page: present now → `put` with the current record (with `index` when the operation created it forward, or deleted it backward), absent now → `delete`; a `Reorder` → `order` with the current index;
- `Groups`: the ids in the symmetric difference or changed between before and after → `group` (present now) or `ungroup`;
- `PageCreate` forward / `PageDelete` backward → `pageCreate` with the page as it is now (the current page's shapes and groups are read from the document's working lists) and its index; the opposite → `pageDelete`; `PageRename` → `pageRename`, `PageMove` → `pageMove`, `PageBackground` → `pageBackground`, each with the current value;
- `Slides`, `DocumentColors`, `TextSizes`, `DocumentSettings` are not translated: the document-level state is compared instead (D4).

Reading the current state rather than the `after` of the operations makes undo and redo safe after remote changes (spec `undo-redo`: a shape another participant deleted is not put back, because a `Modify` that found no slot leaves it absent) and gives one operation per key even when a step touches a shape twice. Operations are emitted in the order of the outbox, deduplicated per key (last wins), page creations before shape operations, page deletions after them.

Derived data (connector geometry, legend, frame heights, slide reconciliation) is not sent when it was not part of an entry: every receiver settles it in its own `take_delta` after a remote apply, from the same content, deterministically.

### D4. Document-level state: compared per input

Before each input other than `PointerMove` and `Wheel` (which cannot change it), the editor snapshots `settings`, `properties()` and `language`, `document_colors` and `presentation` (small values); after `take_delta` it compares them and adds one `settings`, `properties`, `documentColors` or `slides` operation per part that changed, with the whole state after. This covers the steps (`TextSizes`, `DocumentSettings`, `DocumentColors`, `Slides`), their undo and redo, and the changes with no step (switches, dialog), with one code path. Export choices are a per-user choice and are not sent. `TextMeasured` and `TextFitted` after an open change shapes with no step: not sent (each participant measures the same seeded document); `TextFitted` after a command amends the step and is sent (D3).

### D5. `Op::PageShapes` is removed: a command's step is per shape

`record_command` records, instead of `PageShapes { before, after }`, a sequence of per-shape operations that turns `before.shapes` into `doc.shapes` exactly: `Delete` for each shape gone (in descending index of the before list, so each index is the position at removal), `Modify` for each shape changed, then, walking `after` from index 0 with a simulated id list, `Create { index: i }` for a new id and `Reorder { from, to: i }` for an id out of place. Applied backward in reverse order, the operations give back the exact before list (spec `undo-redo`, "A command is one undo step", unchanged); with remote shapes in between, they touch only the command's shapes. `Groups`, `Slides` and `DocumentSettings` operations stay as they are. The variant `Op::PageShapes`, its arms and its test go away. The existing command fixtures keep replaying: they compare documents and history counts, not operations.

### D6. Remote apply: `Input::RemotePatch { patch, seq, t }`

A new input, recorded in the log and replayed like any other (so fixtures can hold it). The editor:

1. ignores a patch whose `v` is not 1;
2. sets its base version to `seq`;
3. for each operation, unless D7 keeps it aside, applies it with `patch::apply_op(doc, op)`, a pure function of `board-core` on `Document` (usable by a server later without an editor): shape operations on the named page (the working lists `doc.shapes`/`doc.groups` when it is current, `pages[i]` otherwise); `put` replaces in place or inserts at `index.min(len)` or on top; `delete` removes; `order` moves; `pageCreate` inserts at `index` and keeps the current index pointing at the same page; `pageDelete` of a parked page removes it; of the current page, the editor runs the same switch as `delete_page` (previous page, or next when first) without a step; of the only page, nothing; `pageMove`, `pageRename`, `pageBackground`, `slides`, `documentColors`, `settings`, `properties` write their value;
4. marks the current page's touched ids dirty and the order dirty, removes deleted ids from the selection, and returns `take_delta()` (which settles the derived data; its outbox is empty, so no patch).

No rule runs, no history entry, no counter of ids changes (seeded ids never collide, decision 0103; `ids::issue` skips held ids anyway).

`Input::RemoteShapes` stays as it is (D9).

### D7. A remote change during a gesture: kept aside, last writer at the end

While `gesture` is not `Idle` or `editing` is set, the editor accumulates the **held** ids: the selection, the editing id, and every id made dirty by an input of the gesture so far. A remote `put`, `delete` or `order` of a held id, and a `pageDelete` of the current page, go to a `deferred` list instead of being applied; the others apply at once. When an input ends the gesture (the gesture is `Idle` and nothing is open after it), the editor drops each deferred operation whose shape the step just recorded touched (the own step will be numbered after the remote one by the server, so it is the last writer, and every participant ends with it) and applies the others (a canceled gesture, or a held shape the step did not change, such as a selected shape that did not move). This is the brief's "the remote change wins at the end of my gesture, last writer wins", read with the server's order: a gesture that changed the shape writes last; a gesture that did not leaves the remote change in place.

Consequence: the whole record wins, so a remote text change of a Post-it I am moving is lost for everyone when my move ends (decision 0102 keeps whole records; field-level patches are out of scope). A remote delete of a shape I move comes back with my `put`, like the spike's "a change after a delete brings the shape back".

### D8. Round trip test, native and WASM

- Native: `crates/board-core/tests/shape_patches.rs` reads every parity fixture (the loader of `replay.rs` moves to `tests/common`), replays the log on editor A collecting `delta.patch`, then applies the patches with consecutive `seq` to editor B seeded with the same starting document, and compares `content(A)` and `content(B)`. `content` (test helper) folds the working lists into the current page, then keeps the pages (id, name, background, shapes, groups) in order, `presentation`, `document_colors`, `settings`, `properties()` and `language`; it drops `next_id`, `current_page`, `export`, `assets` and the session.
- WASM: the hook gains `patches(): Patch[]` (every patch of the deltas since the last seed or `clearLog`) and `applyPatch(patch, seq)` (through `BoardGateway`, the only importer of core values). `e2e/replay-fixtures.spec.ts` gains one test per fixture: seed, replay, read the content and the patches, seed again, apply the patches, compare the content (the same folding, in TypeScript, in `e2e/helpers`).
- Two-page e2e scenarios open two pages in one browser context and hand the patches from one to the other with `page.evaluate`; no server is needed in this change.

### D9. What happens to `RemoteShapes` and the spike's wire format

- Decision 0102's adjustments, as this change takes them: **operation format** whole records kept (`put` carries the whole shape); **validation** made possible by typed patches in `board-model` (D1), done by `sync-server`; **remote applies and the rules** unchanged, no rule on a remote apply (D6); **ids** groups and pages now travel, with the seeds of decision 0103; the selection lock stays with its change.
- `Input::RemoteShapes`, `src/app/collab/` and `crates/board-server` are **not changed** here: the spike client keeps sending whole records of the current page every 50 ms and the spike's `live-sync` scenarios keep passing. `sync-server` replaces the spike's `put`/`delete` frames by patches (`{"t":"patch","patch":…}` numbered by the server, the welcome carrying a whole document and its sequence number given to the core by an `Input::RemotePatch`-like seed), moves the in-flight rule of `pending.ts` onto patch keys, and then either deletes `Input::RemoteShapes` or keeps it as the transient preview of a gesture in progress (sent at 50 ms, never stored, never numbered). That choice belongs to `sync-server`, with a measure.
- No shell-dependent part: nothing goes through the `HostAdapter`, which does not change.

### D10. Choices made without the owner (nobody could be asked)

- Settings toggles and document properties travel online like the other document-level state (the brief lists document properties and settings); restricting them to owners is the server's job later.
- Export choices do not travel (a per-user dialog choice written into the local file).
- `base` starts at 0 and is only moved by remote patches in this change.
- The decision record is written during apply with the next free number (0104 when this was written).

### D11. Choices made during apply (nobody could be asked)

- **Places in the paint order** (D3 refined): an inserted shape (`Create` forward, `Delete` backward) carries the place its history operation gave it, and a `Reorder` becomes an `order` with its `to` (forward) or `from` (backward), instead of the shape's current index. These operations are kept in the order of the outbox (not deduplicated), so that a step that inserts and reorders several shapes replays the same list changes in the same order on the receiver; reading the current index and sorting failed for some reorders. A plain `put` of a shape already put in the patch is left out (both carry the current record); any other repeated key keeps its last operation.
- **A canceled gesture holds nothing** (D7): after Escape the gesture is `Canceled` until the release, but its shapes are back where they were, so the operations kept aside are settled at once (the spec's "the user then presses Escape").
- **What a remote patch held back adds**: the shapes a remote patch touched during a gesture do not join the held ones (only the inputs of the gesture itself do).
- **The Chromium round trip** compares the description and the language but not the title and the author, which live in the manifest of a file and not in the document JSON the hook reads; the native round trip compares all three.
- **Remote apply of a `pageCreate` whose id the document holds** changes nothing (no id held twice).
- Task 9.1 (the fixture loader moved to `tests/common/fixtures.rs`) is committed with the test of 9.2: the TDD check refuses a `refactor` commit that touches test files.

## Risks / Trade-offs

- [Whole-record last writer wins loses a concurrent change of another field of the same shape] → accepted by decision 0102; field patches only if a measure asks for them.
- [The document-level snapshot runs on every non-pointer input] → small values; pointer moves and wheel are skipped.
- [A derived data computed differently by two receivers] → every settle is deterministic from content (the parity fixtures already prove it across native and WASM); the round trip test covers it for every fixture.
- [Splitting `PageShapes` changes the history of commands] → the command fixtures and the `undo-redo` command scenarios guard the exact before and after.
- [Deferral holds the selection: a remote change of a selected shape waits while I drag something else] → bounded to the gesture; applied at its end when my step did not touch it.
- [Two formats coexist until `sync-server`] → the spike client is untouched and its tests guard it; the patch is produced alongside, unused by the client.
