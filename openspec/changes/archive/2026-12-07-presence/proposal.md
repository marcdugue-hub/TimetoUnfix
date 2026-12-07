# Proposal

## Why

A live workshop on an online board (decision 0101) needs the minimum of awareness: who is there, where each one points, and which element someone is working on, so that two participants do not edit the same element at once (issue #240, epic #229).

## What Changes

- **Named cursors**: the pointer of every other participant is drawn over the board, with its name and its own colour, on the page it is on. The page sends its pointer at most once per interval (`cursor_interval_ms` of the server's configuration, 50 ms by default) and the server relays at most one position per participant and interval; positions are never stored.
- **Selection lock (light)**: an element selected by a participant is held by it. The other pages draw a small lock with that participant's name on it and refuse locally every gesture that would change it (move, resize, delete, text edit, style, undo or redo); the server refuses a patch that changes it with the error `held` and gives the board back. The hold ends when its holder deselects, leaves, or sends nothing for `selection_hold_seconds` (120 s by default). The first selection wins. A hold is never saved in the document and is distinct from the owner's lock (`shape-lock`).
- **Present participants**: the top bar of an online board lists the participants as round avatars with initials, in their colours, the participant itself first and marked "(you)".
- **Ephemeral presence**: cursor, selection and participant messages are not patches: they get no sequence number, never enter the history, the store, the snapshots or the logs.
- The local mode (desktop and a page without `?board=`) shows none of it and sends nothing.

## Capabilities

### New Capabilities
- `presence`: the named cursors, the light selection lock, the list of present participants, and the ephemeral presence messages of the server with their limits.

### Modified Capabilities
- `online-client`: the presence comes back after a reconnection, and a page whose connection is lost loses its holds.
- `i18n`: the words of the presence (list, lock, fallback names) in both languages.

## Impact

- `crates/board-server`: new module `presence.rs` (colours, holds, throttle, the `peers` message), `protocol.rs` (messages `cursor`, `select`, `peers`; welcome fields `color` and `cursorMs`), `room.rs` (presence state per participant), `lib.rs` (`receive` routes presence messages outside the patch path, refuses `held`, the hold timeout), `config.rs` and `board-server.example.toml` (two fields).
- `crates/board-core` and `crates/board-wasm`: a session input `SetHeld` (held ids not selectable, steps touching them refused); no change of the document format.
- Page: `src/app/collab/presence.ts` (model, Vitest), `src/app/collab/client.ts` and `protocol.ts`, new folder `src/app/presence/` (cursor layer, participants list, hold badge; no network), `BoardPage.tsx`, `src/i18n/`.
- Tests: `crates/board-server/tests/presence.rs`, `e2e/presence.spec.ts`, Vitest files, `src/layering.test.ts` rule for `src/app/presence/`.
- No `HostAdapter` change; the desktop app is unaffected. Decision record 0116 written during apply.
