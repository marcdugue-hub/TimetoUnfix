# 0121 - Escape deselects, holds released after 60 s, no document settings for guests and readers

**Status**: Proposed (owner's decisions of issue #279, 2026-12-07; change `presence-escape`). Follows 0116 (presence), which keeps its history.

## Context

After the run of 2026-12-06 the owner asked for three follow-ups of `presence`: release what one holds without looking for an empty spot of the board, shorten the hold a forgotten selection keeps against the others, and keep the document settings out of reach of guests and readers.

## Decision

- **D1. Escape clears the selection.** On the board, Escape clears the selection like a click on the empty board: one gesture, no undo step, in the local mode and online. It is decided by the core (`board-core`, `key_down`, idle branch), as an ordered choice: an armed tool is disarmed, else a selected text box is cleared, else the selection is cleared. Every earlier meaning of Escape stays first and keeps the selection: canceling a running gesture, closing a dialog, a menu, a list or a field, the text editor, the presentation, the laser pointer (the page stops the key before the board). Online nothing new is sent: the collab client already sends a `select` with no ids when the selection becomes empty, which the server takes as a release. The desktop shell has no Escape accelerator, so the key takes the same path in both products.
- **D2. Hold delay 60 s.** `selection_hold_seconds` defaults to 60 (was 120), in `crates/board-server/src/config.rs` and `board-server.example.toml`.
- **D3. Document settings.** Already true on `main` (change of #271): a page joined as a guest or a reader has no Properties, settings panel or presentation panel button, and the Properties command has no other way in (no shortcut, no context menu entry). The `sharing` requirement now says so and has a reader scenario; owners and co-owners (role owner) keep the dialog.

## Consequences

- Escape pressed only to leave something the page does not catch now also drops the selection; a click gives it back, and the selection is not a document change.
- A participant whose connection is quiet for 60 s loses its holds and its page drops the selection (existing behaviour of `presence`).
