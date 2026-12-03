# Proposal: shape-patches

## Why

The online mode (decision 0101) relays per-shape operations, but the collaboration spike (decision 0102) only sent whole shape records of the current page, read from the deltas of the page: groups, pages, slides, document settings, undo and redo across pages, and commands that rewrite a page do not travel, and a remote change of a shape under the user's drag is applied in the middle of the gesture. The next changes of the epic (#228: the sync server, persistence, roles, the selection lock) need one exchange format that the core produces and applies itself, so that what travels is exactly what the history records (issue #234).

## What Changes

- Every recorded step of the editor (gesture, command, undo, redo) produces a **patch**: a versioned, serialisable list of per-shape and per-page operations, with the author seed of the session and the base version (the last board sequence number the session applied). The delta of the input that made it carries it.
- Document-level state (settings and rules, document properties and language, document colours, the order of the slides) changes as operations of the patch too, whether or not the change is an undo step.
- A page created with its whole content (a created or a duplicated page) is one operation.
- **BREAKING (internal)**: the step of an agent command no longer replaces the whole shape list of the current page (`Op::PageShapes` is removed): it records one operation per created, changed, deleted or reordered shape, so that its undo and its patch never overwrite shapes another participant changed.
- A new core input applies a remote patch: no history entry, no rule, only the view work (the usual `Delta`), on the current page or on a parked one.
- A remote change of a shape held by the user's gesture in progress (dragged, resized, open for editing) waits for the end of the gesture; the user's own step, later in the server's order, is the last writer.
- Round trip: applying the patches of each recorded parity session to a copy of its starting document gives the same content, natively and in Chromium.
- The spike's `Input::RemoteShapes` and its wire format (`put`/`delete` of whole records) stay unchanged in this change for the live preview of the spike client; the `sync-server` change switches the relay and the page client to patches (design D9).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `board-core`: adds the patch of a recorded step, its versioned wire format, the remote apply, the remote change during a gesture, and the round trip property.
- `undo-redo`: undo and redo of an own step produce a patch; a remote patch is never a step, and undo of an own step leaves the shapes others changed.
- `agent-commands`: the step of a command is recorded and sent per shape, never as the whole page.
- `pages`: page operations travel as patch operations (a page with its content is one operation), and a remote page operation never switches the current page except to leave a deleted one.

## Impact

- `crates/board-model`: new module `patch` (data only: `Patch`, `PatchOp`, serde, `ts` types).
- `crates/board-core`: `history.rs` (outbox of applied entries, `Op::PageShapes` removed), `commands/apply.rs` (per-shape step), new `patch.rs` (entry to patch) and `editor_remote.rs` (remote apply, deferral during a gesture), `input.rs` (`Input::RemotePatch`), `delta.rs` (`patch` member).
- `crates/board-wasm`: types regenerate; no new export beyond the input and the delta member.
- `src/app/e2e-hook.ts`: reads the patches a session produced and applies one; `e2e/replay-fixtures.spec.ts` gains the WASM round trip.
- No change to the file format, the `HostAdapter`, the server, the spike client or the i18n dictionaries. No new crate, no new dependency.
