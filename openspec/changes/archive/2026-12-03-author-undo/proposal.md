# Proposal: author-undo

## Why

In a shared document, undo and redo must touch only the author's own gestures (owner's decision, 2026-12-02, issue #235). Since `shape-patches` (decision 0104) the history records only local steps and undo gives a patch, but an undo still writes back the `before` state of its step even when another participant changed the same shape since: the other participant's work is silently overwritten for everyone. A suspected defect found during `shape-patches` adds to it: after a remote patch changes the order of the slides, the editor keeps the old order as the last committed one, so the next own step can record a stale order and its undo can put back an order nobody has any more.

## What Changes

- Undo and redo skip an own step that another participant has changed since: the step is dropped from its stack, nothing happens to its shapes, and the same press goes on with the next step below (or above, for redo). A skipped step gives no patch.
- The rule for partial cases: a step over several shapes is skipped whole when any of them was changed by another participant; a step on a page another participant deleted is skipped; a page creation or deletion is skipped when another participant changed that page or anything on it; a document-level step (slide reorder, document colours, text sizes, settings of a command) is skipped when another participant changed that part of the document.
- The slide order inside a shape step is the one exception to "skipped whole": when only the order of the slides was changed by another participant since the step, the step is taken back for its shapes and leaves the order of the slides as it is now (the reconciliation drops or appends the frames that came and went).
- After a remote patch, the editor takes the order of the slides it holds as the committed order, so that the next own step records the right `before` and its undo never puts back an old order.
- Local mode is unchanged: alone in a document (no remote patch), no step is ever skipped and every existing undo and redo test stays green.
- The spike's `Input::RemoteShapes` path is not covered (it marks nothing); `sync-server` moves the client to patches.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `undo-redo`: a new requirement for skipping an own step another participant changed since (with its partial cases, redo included, and the slide order exception); "A remote patch is never an undo step" no longer lets an undo overwrite a shape another participant changed after the own step.
- `board-core`: a remote patch tells the history which own steps it overtook, and leaves the committed order of the slides equal to the order the document holds.

## Impact

- `crates/board-core/src/history.rs`: each stacked entry can be marked overtaken; the keys of an entry; dropping the overtaken entries on top of a stack before an undo or a redo; the saved depth becomes unreachable when an entry is dropped.
- `crates/board-core/src/editor_remote.rs`: the keys a remote operation changed (applied at once or settled at the end of a gesture) are handed to the history; `slides_committed` follows a remote change.
- `crates/board-core/src/editor.rs` (the undo and redo path) and `editor_slides.rs`.
- Tests: `crates/board-core/tests/author_undo.rs` (new), `e2e/author-undo.spec.ts` (new, two pages of one context exchanging patches through the test hook, like `e2e/shape-patches.spec.ts`).
- No change to the wire format, the file format, the `HostAdapter`, the server, the spike client or the i18n dictionaries. No new crate, no new dependency.
