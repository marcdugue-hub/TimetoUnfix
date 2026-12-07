# Proposal

## Why

After the run of 2026-12-06 the owner asked for three small follow-ups of `presence` (issue #279, epic #229, decision 0116): a participant who wants to release what it holds has to find an empty spot of the board to click, a forgotten hold blocks the others for two minutes, and the document settings must stay out of reach of guests and readers.

## What Changes

- **Escape deselects.** Escape on the board clears the selection, in the local mode and online, as a click on the empty board does: one gesture, no undo step. Online it releases the holds of the selection (the page sends a `select` with no ids, as for the click). Escape keeps its current meaning first wherever it already has one: canceling a running gesture, closing a dialog, a menu, a field, the text editor, the presentation or the laser pointer, disarming an armed tool, and clearing a selected text box.
- **Hold delay 60 s.** The default of `selection_hold_seconds` becomes 60 (was 120), in the server's configuration, its example file and the `presence` spec.
- **No document settings for guests and readers.** `main` already hides the Properties button, the settings panel button and the presentation panel button from a page joined as a guest or a reader (spec `sharing`, change of #271), and the Properties command has no shortcut and no entry of the context menu. The change states it for every command and adds the missing reader scenario as a regression test. Owners and co-owners (role owner) keep it.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `board-interaction`: a new requirement, Escape clears the selection after the meanings Escape already has.
- `presence`: Escape releases the held elements; the hold delay defaults to 60 seconds.
- `sharing`: the document settings requirement names every way to the Properties dialog and gets a reader scenario.

## Impact

- `crates/board-core/src/editor.rs` (`key_down`, the idle branch of Escape) and its tests; no new input, no format change.
- `crates/board-server/src/config.rs`, `crates/board-server/board-server.example.toml`, `crates/board-server/tests/config.rs`.
- `e2e/board-interaction.spec.ts`, `e2e/presence.spec.ts`, `e2e/guest-links.spec.ts`.
- No `HostAdapter` change, no page module change expected (the gateway already forwards Escape to the core and the collab client already sends the emptied selection). Decision record 0121 written during apply. The desktop shell has no Escape accelerator: same key path as the browser.
