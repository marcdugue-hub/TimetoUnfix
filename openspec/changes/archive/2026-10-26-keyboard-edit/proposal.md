# Proposal

## Why

Three editing commands of a drawing tool are still missing: there is no way to select the whole document with a key, the arrow keys do nothing, and pasting the same copy three times at the same place stacks the copies exactly on top of each other, so the user cannot see that anything happened. Issue #68, fifth change of the UI batch 2026-10-26.

## What Changes

- **Select all** — Cmd+A on macOS, Ctrl+A elsewhere: every shape of the document becomes the selection, in paint order, as one selection change. It adds no undo step, so a Delete right after it removes the whole document in one step. Every group is then a selected group, because the selection holds all of its shapes. While a text is open the browser's own select-all of the text applies; in laser mode, with a native dialog open or with the focus in a text field the command does nothing to the board. The key is added to the **Edit menu** of the desktop app after Paste, with its accelerator shown and not registered, so a menu click presses the key in the page (decision 0017).
- **Arrow keys move the selection** — 1 document unit per press, 10 with Shift; with the magnet of `grid-snap` on, one grid step (20) per press and ten steps with Shift. The move is the same as a drag: the subtree of a container follows, the Base non-overlap clamp and the member clamps apply (a press that would overlap stops at contact, or moves nothing), the alignment guides do not apply, and the parent is recomputed as at the drop of a drag. **Each press is one undo step.** No effect with an empty selection, during a gesture, while a text is open, in laser mode, or with the focus in a text field.
- **Repeated paste cascades** — when the user pastes the same clipboard content again with the pointer at the same place (the paste center equals the center of the previous paste of that content), the copy lands 24 document units further right and down than the previous one, cumulatively (24, 48, …). The memory holds one content and one place and resets when the clipboard content changes, when the paste center moves, when another content is pasted, or when another command changes the document. The cascade belongs to the paste alone: Cmd/Ctrl+D keeps its own 24-unit offset and neither reads nor changes the cascade.
- **The specs that own these gestures are updated**: `board-interaction` (select all, the arrow keys), `clipboard` (the cascade), `undo-redo` (a press is one step, select all is none), `grid-snap` (the step the magnet gives the arrow keys), `desktop-shell` (the Edit menu entry). The e2e tests of the affected files gain the scenarios of each requirement.
- **Out of this change**: no new document setting, no change to `.ttufx`, to the document format or to the clipboard text and its version, no new shape, no help dialog or shortcut table, and no change to `unfix/`.

## Capabilities

### New Capabilities

None: the three commands complete behavior that the existing capabilities own.

### Modified Capabilities

- `board-interaction`: adds "Selecting every shape with the keyboard" and "The arrow keys move the selection".
- `clipboard`: adds "Pasting the same copy again cascades".
- `undo-redo`: an arrow press is one undo step (in "One gesture is one undo step"); select all is not a step (in "Selection, camera and settings are not undo steps").
- `grid-snap`: adds the step the magnet gives the arrow keys.
- `desktop-shell`: adds Select All to the Edit menu.

## Impact

- `crates/board-core`: `key_down` (`editor.rs`) reads Cmd/Ctrl+A and the four arrow keys; a nudge reuses `start_translating` and the non-overlap `TranslateClamp` without the guides and without the magnet, and records one `Entry::between` per press; `editor_copy.rs` keeps the memory of the last paste (content, center, count) and offsets the next paste at the same center.
- `src/app/board/gateway.ts`: relays the two new key families and cancels their browser default; a new pure module `src/app/board/keyboard-events.ts` decides whether the board owns a key (no text field, no control, no dialog), next to the existing `clipboard-events.ts`.
- `electron/`: `keys.ts` (the `selectAll` command), `menu-template.ts` (the Edit menu entry after Paste), `labels.ts` (English and French), with their tests.
- `src/i18n/`: no change — the menu words live in `electron/labels.ts`, the shell's own table, and the three commands show no other text.
- Tests: `crates/board-core/src/editor_tests.rs` for the rules that need no browser; `src/app/board/keyboard-events.test.ts` (Vitest) for the page guard; `e2e/board-interaction.spec.ts`, `e2e/clipboard.spec.ts`, `e2e/undo-redo.spec.ts`, `e2e/grid-snap.spec.ts` and a desktop spec for the menu entry; `electron/keys.test.ts`, `electron/menu-template.test.ts`, `electron/labels.test.ts`. Parity fixtures are replayed unchanged: no recorded session presses Cmd/Ctrl+A, an arrow key or a repeated paste; a failure is a regression to fix, not a fixture to regenerate.
- A decision record in `docs/decisions/` (0031) at apply time.

This change depends on the merged `selection-modifiers` (decision 0030): select all must respect the groups it made the unit of the selection, and the arrow keys move a selection that may hold groups and their descendants.
