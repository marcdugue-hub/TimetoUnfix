# Design: author-undo

## Context

- `shape-patches` (decision 0104) gave the history an outbox (`History::send`, drained into one patch per input), `Input::RemotePatch { patch, seq, t }` applied by `Editor::remote_patch` (`crates/board-core/src/editor_remote.rs`) with no history entry and no rule, and the deferral of a remote operation on a shape held by a gesture (design D7 of that change: kept aside, dropped at the end when the own step wrote the same shape, applied otherwise). Undo and redo already give a patch built from the current document, so an undo never puts back a shape another participant deleted.
- What is left: an undo or a redo still applies the `before` (or `after`) of every operation of its step, overwriting a change another participant made since (a move, a text, a page rename). The owner's decision (issue #235, 2026-12-02): such a step is **skipped**, dropped from its stack, nothing happens to its shapes, and the next undo goes on; one undo is one operation set sent to the others; the local mode is unchanged.
- Coordinator's note (found during `shape-patches`): `Editor::commit_slides` (`editor_slides.rs`) compares the order of the slides with `slides_committed` only when an input recorded a step or travelled; a remote patch does neither, so `slides_committed` keeps the order from before the remote change. The next own step then amends itself with `Op::Slides { before: <stale order>, .. }` (even a step that did not touch any frame, since the order differs from the stale one), and its undo puts back an order nobody holds any more.
- The undo and redo path is `Editor::key_down` (end of `editor.rs`): it reads the page of the next entry, enters that page, calls `History::undo`/`redo`, then applies the page operations. Commands (`Input::Command`) and the MCP live mode use the same keys path; nothing else calls `History::undo`.

## Goals / Non-Goals

**Goals:**

- Mark the own steps a remote change overtook, by explicit keys, at the moment the remote change is applied.
- Drop the overtaken steps on top of a stack before an undo or a redo, in the same press, before any page switch.
- State and test the partial cases (several shapes, a deleted page, a page step, document-level steps, the order of the slides).
- Fix the stale `slides_committed` after a remote patch, with a failing test first.
- Keep the local mode byte for byte: no remote patch, no mark, no skip.

**Non-Goals:**

- The spike's `Input::RemoteShapes` path (the live preview of `src/app/collab/`): it marks nothing (D7).
- Partial undo of a step (taking back only the untouched shapes of a step).
- Telling the user that a step was skipped (no message, no i18n text): the owner's decision says nothing happens to the shape.
- Server, wire format, file format: unchanged.

## Decisions

### D1. Overtaken is marked when the remote change is applied, by keys (not by comparing states)

Each stacked entry (`Stamped` in `history.rs`) gains `overtaken: bool` and `slides_overtaken: bool`. `History::overtake(&Touched)` walks both stacks and sets them. `Touched` is the set of keys a remote apply changed, built by the editor in `remote_op` from each `PatchOp` it applied:

| Remote operation | Keys |
|---|---|
| `put`, `delete`, `order` of shape `s` on page `p` | `Shape(s)`, `PageContent(p)` |
| `group`, `ungroup` of group `g` on page `p` | `Group(g)`, `PageContent(p)` |
| `pageCreate` of `p` | nothing (see below) |
| `pageDelete` of `p` | `PageGone(p)` |
| `pageRename` / `pageMove` / `pageBackground` of `p` | `PageName(p)` / `PagePlace(p)` / `PageBackground(p)` |
| `slides`, `documentColors` | `Slides`, `DocumentColors`, only when the value changed |
| `settings` | `TextSizes` when `text_sizes` changed, `Settings` when anything else changed |
| `properties` | `Properties` when the value changed |

A remote `pageCreate` names no key: page ids are unique per author (decision 0103), so a remote creation of a page an own step created or deleted can only follow a remote deletion of it, which already marked the step by `PageGone(p)`.

An entry is overtaken when one of its keys meets the touched set:

| Own operation | Overtaken by |
|---|---|
| `Create`, `Delete`, `Modify`, `Reorder` of `s` (page of the entry `p`), `PageShape { page: p, .. }` of `s` | `Shape(s)`, or `PageGone(p)` |
| `Groups { before, after }` | `Group(g)` for any `g` that differs between before and after, or `PageGone(p)` |
| `PageCreate` / `PageDelete` of `p` | `PageContent(p)`, `PageGone(p)`, `PageName(p)`, `PagePlace(p)`, `PageBackground(p)` |
| `PageRename` / `PageMove` / `PageBackground` of `p` | the same property of `p`, or `PageGone(p)` |
| `DocumentColors` / `TextSizes` | `DocumentColors` / `TextSizes` |
| `DocumentSettings` (command) | `Settings` or `Properties` (the parts it holds: the frame ratio, the transition and the properties; text sizes are their own `TextSizes` operation) |
| `Slides` | see D4 |

Why keys and not a comparison of the current state with the `after` of the step: derived data the receiver settles itself (connector geometry, legend, frame heights, text growth, slide reconciliation) changes records with no remote change of them, and would make an own step look overtaken. Keys come only from what another participant sent. "Changed the value" for document-level parts avoids that a grid switch by someone else blocks the undo of my text sizes (the `settings` operation carries the whole settings, decision 0104 D2).

The deferred operations of a gesture (decision 0104 D7) mark when they are applied at the end of the gesture; those dropped because the own step wrote the shape mark nothing (the own step is the last writer). An operation applied during a gesture marks the entries already stacked; the step of the gesture is recorded after and is not marked.

### D2. Skipping happens in the same press, before any page switch

`History::drop_overtaken(undo: bool) -> bool` pops every overtaken entry on top of the undo (or redo) stack and drops it: it goes to neither stack, nothing is applied, nothing is sent to the outbox. The editor calls it first in the undo and redo path of `key_down`, before reading `next_undo_page`/`next_redo_page`, so that a skipped step of another page does not switch the page. Then the usual path runs on the first entry that is not overtaken, or does nothing on an empty stack.

Reading of "the next undo goes on" (owner's brief): one press drops the overtaken steps and takes back the next valid one, so a press never silently does nothing while valid steps remain. A press that finds only overtaken steps empties the stack and gives no patch (an input that recorded nothing and travelled nowhere gives no patch, decision 0104).

The patch of the press holds the operations of the one step taken back or given again: one undo is one operation set.

### D3. The saved depth after a drop

A dropped entry leaves its effect in the document, so no depth of the stack can claim the saved state any more when the dropped entry was at or below it, or on the redo side of it: `drop_overtaken` sets `saved = usize::MAX` (as `push` does for a step recorded below the saved revision) whenever it drops an entry. The modified flag only matters in the local mode, where nothing is ever dropped.

### D4. The order of the slides: an exception inside a shape step

`Op::Slides` is a whole-list operation added to many shape steps by `commit_slides` (the creation, deletion, paste of a frame, page duplicate). If any other participant's frame creation or reorder overtook such a step, skipping it whole would block the undo of every frame creation as soon as two people draw frames. So:

- An entry whose only operation is `Slides` (a reorder from the Presentation panel) is overtaken by `Slides`, like any document-level step.
- In any other entry, `Slides` sets `slides_overtaken` instead of `overtaken`. Undoing or redoing such an entry applies its other operations and skips the `Slides` operation (`Entry::apply` takes a flag; `History::send` leaves it out of the outbox). The editor's `reconcile_slides` in `take_delta` then drops the frames the undo removed and appends the frames the redo brought back, in the default order, and `commit_slides` takes the result as committed (a travel). The patch carries the resulting order through the document-level comparison of decision 0104 D4.

### D5. The committed order of the slides follows a remote patch

`commit_slides` runs in `take_delta` for every input. A remote patch records no step and does not travel, so today `slides_committed` keeps the old order. Fix: at the end of `Editor::remote_patch`, the order the document holds after reconciliation becomes the committed one, like a travel (applied there rather than through a flag handed to `commit_slides`: the same effect with no new field; `commit_slides` then sees no difference). The operations held aside during a gesture (decision 0104 D7) are shape operations and the delete of the current page only, never `slides`, so the end of a gesture needs nothing more; a page delete applied at the end of a gesture changes the order through the reconciliation, which the gesture's own `commit_slides` already sees in the same input.

Test first (coordinator's note): `board-core` scenario "The next own step records the order of the slides a remote patch left" and `undo-redo` scenario "Undo after a remote reorder of the slides keeps the remote order", seen failing with the current code (the undo gives "A", "B").

### D6. Where the code goes

- Scenario added during apply to the `board-core` delta: "A remote change of a document-level part marks the own step of that part" (the document colours, text sizes and properties keys).
- Scenarios added during apply to the `undo-redo` delta: "A rename of a page another participant renamed since is skipped" and "A move or a background of a page another participant changed since is skipped", so that the page property keys have their tests.
- `crates/board-core/src/history.rs`: `Stamped { overtaken, slides_overtaken }`, `Touched` and `Key` (plain data, `pub(crate)`), `Entry::keys`, `History::overtake`, `History::drop_overtaken`, `Entry::apply` and `send` skipping `Slides` when `slides_overtaken`.
- `crates/board-core/src/editor_remote.rs`: `remote_op` returns the keys it changed (comparing document-level values before and after); `remote_patch` and `follow_gesture` hand them to `History::overtake`.
- `crates/board-core/src/editor.rs`: `drop_overtaken` first in the undo and redo path; `editor_remote.rs`: `remote_patch` ends by taking the reconciled order as committed (D5).
- No new module, no new crate, no new dependency: `layering.rs` and `src/layering.test.ts` do not change. No shell-dependent part: nothing goes through the `HostAdapter`, which does not change. No text shown to the user, so no i18n change.

### D7. `Input::RemoteShapes` marks nothing

The spike client (`src/app/collab/`) sends the records its deltas changed, including records only the sender's settle changed (measured text, derived geometry); marking from them would skip own steps nobody touched. It stays as it is; `sync-server` moves the client to patches, and then the skip applies online. The spike's `live-sync` scenarios do not undo after a remote change of the same shape and keep passing.

### D8. Tests

- Native first (no browser needed): `crates/board-core/tests/author_undo.rs` (`mod common;`, the helpers of `shape_patches.rs`: `remote`, `put`, `drag`, `undo`, `redo`, `patch_of`), one test per scenario of both delta specs, named `<Requirement> › <Scenario>` in a doc line, snake-case function names. Run: `bash scripts/cargo.sh test -p board-core --test author_undo <filter>`.
- E2E: `e2e/author-undo.spec.ts`, two pages of one browser context exchanging patches through the test hook (`patches`, `applyPatch`, the `relay` of `e2e/shape-patches.spec.ts`, moved to `e2e/helpers/patches.ts` if shared), real drags, palette, page menu and Presentation panel gestures, Cmd/Ctrl+Z and Cmd/Ctrl+Shift+Z. These are the undo/redo e2e coverage of the change.
- The whole existing suite (`npm run test:core`, `npm run test:e2e`) guards the local behaviour.

### D9. Choices made without the owner (nobody could be asked)

- One press drops every overtaken step on top and takes back the next valid one (D2).
- A step over several shapes is skipped whole, never partially (keeps one gesture = one step, and the Base/members and membership invariants).
- Redo follows the same rule as undo (symmetric).
- The order of the slides inside a shape step is the one partial exception (D4).
- A remote document-level operation marks only the parts whose value changed (D1).
- `RemoteShapes` marks nothing (D7).
- No feedback to the user when a step is skipped.
- The decision record is written during apply with the next free number (0105 when this was written).

## Risks / Trade-offs

- [A user presses undo and "something else" is undone, because the top steps were skipped] → that is the owner's rule; the skipped step stays visible on the board as the other participant left it.
- [A remote `put` of a shape with no real change (a re-send) skips a step] → patches are built from history entries and only name changed keys; the in-flight rule of `sync-server` filters own echoes before the core sees them.
- [Marking walks both stacks on every remote operation] → stacks are short lists of small entries; keys are computed once per entry when marking (or cached at record time if a measure asks).
- [Settings is one whole value on the wire] → split into `TextSizes` and other settings by comparison; a finer split only if a step needs it.
