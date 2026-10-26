# 0031 - Select all and the arrow step in the core, the paste cascade in one memory, one page guard for the keys

**Status**: Accepted pending the owner's review of the values listed under "Values chosen by the editor" (change `keyboard-edit`, 2026-10-26). The owner decided before the design (issue #68): Cmd/Ctrl+A selects every shape and is no undo step, the arrows move the selection by 1 and 10 document units (20 and 200 with the magnet), each press is one undo step, and the same copy pasted again at the same place cascades by 24 units.

## Context

The editor had no select-all key, no keyboard move, and a paste always landed exactly on the pointer, so the same copy pasted twice was invisible. `selection-modifiers` (decision 0030) had just made the modifiers read at the press and the duplicate by drag, and `nested-copy-resize` (decision 0029) had made `editor_copy.rs` the one copy function, so the new commands had building blocks and no rule of their own to write.

## Decision 1: select all is a key of the core, on the selection it owns

`key_down` (`crates/board-core/src/editor.rs`) takes `a` with `mods.accel` and neither Shift nor Alt, and sets the selection to the ids of `doc.shapes` in paint order. It clears the selected text box (a box belongs to one shape), records nothing, and changes neither the document, the camera nor the armed tool. The delta already publishes the selection, the composition counts and the group outlines computed from it, so the page draws every group outline with no rule of its own: a group whose shapes are all selected is a selected group. The core ignores every key while a shape is open for editing, so Cmd/Ctrl+A then stays the browser's select-all of the text. Rejected: a `role: 'selectAll'` in the Electron menu (it acts on the page's text, not on the board) and a selection built in the page (the selection is a field of the editor).

## Decision 2: one arrow press is one clamped step, through the drag's clamp and none of its pointer logic

Four keys map to a unit vector (`arrowleft`, `arrowright`, `arrowup`, `arrowdown`). The step is 20 with the magnet of `grid-snap` on (200 with Shift) and 1 otherwise (10 with Shift), in document units whatever the zoom. `Editor::nudge` reuses `start_translating` for the closure of the selection, builds the same `TranslateClamp::new(clamp_parts(moving))` as `translate` when the non-overlap rule is on, applies the accepted offset, calls `reparent_after_move` as the drop of a drag does, and records one `Entry::between`. It never calls `translate`: no guide is drawn and the magnet never snaps the result, because the magnet gives the distance here, not a target. A press the clamp leaves under `NUDGE_EPSILON` (1e-4 document units) over the whole offset moves nothing, reparents nothing and records nothing, so the redo stack survives; the same is true of an `Entry` with no operation, which `History::record` drops. A held key is a press per repeat, so each repeat is a step. Rejected: one `Translating` held across presses (the brief asks one step per press) and a synthetic pointer `translate` (it would apply the guides and the magnet and divide by the zoom).

## Decision 3: the paste cascade is one memory in the editor, dropped by a delta that shows another change

`Editor` gains `paste_repeat: Option<PasteRepeat>` — one slot: the fragment, the document point of its centre and how many times it was already pasted there. `paste_fragment` compares the fragment (`Fragment` derives `PartialEq`) and the centre; on a match it adds one to the count and places the copies at `Anchor::Center(center + 24 * times)`, otherwise it starts the memory again at `times: 0`. The non-overlap placement of a group that holds a Base then runs as always from that centre, and the paste records its one entry as always. `handle` drops the memory after an input that is neither a paste nor one of the two measurements the page answers with (`TextMeasured`, `TextExtent`, excluded because the page measures the text of a pasted shape right after the paste) when the delta it produced reports a changed or a removed shape or a new paint order: exactly "another command changed the document". A camera move, a selection change, a tool or a setting changes no shape and leaves the cascade alone; a pointer move changes the centre the next paste compares with. The duplicate (Cmd/Ctrl+D) never reads nor writes the memory: it keeps its own 24-unit offset, and being another command it drops the memory like any other. Rejected: the memory in the page keyed by the clipboard text (the page owns no placement rule and cannot see the commands that change the document) and one slot per content (the brief says another content resets the memory).

## Decision 4: one page guard for the keys the board owns, next to the clipboard one

`src/app/board/keyboard-events.ts` holds `isBoardKey(key, accel)` and `boardOwnsKeyEvent(target, key, accel)`, next to `clipboard-events.ts` and for the same reason: the rule needs no browser, so it has a Vitest test. The board owns Cmd/Ctrl+A and the four arrows on the board, and never in an `input`, a `textarea`, a `select`, a `contenteditable`, a `button`, a `[role="menuitemradio"]`, a `[role="dialog"]` or a `[data-text-ui]` control (the text toolbar and the link field). The gateway asks the guard after the editing early return, cancels the browser default when the board owns the key and relays it as it relays the others; a key the guard refuses is not sent to the core at all, so an arrow in the language menu moves between its entries and an arrow in the link field moves the caret. The keys are compared lowercased because the gateway relays `event.key` in lowercase. Rejected: the rule in the core (it sees `key` and `mods`, never the focus) and an inline condition in the gateway (untestable without a browser).

## Decision 5: the Edit menu entry presses the page's key

`electron/keys.ts` gains `selectAll` → `{ keyCode: 'A', modifiers: [accel] }`, `electron/menu-template.ts` puts it in the Edit menu right after Paste, with its accelerator shown and not registered, and `electron/labels.ts` names it "Select All" and "Tout sélectionner". The click presses the key in the focused window (decision 0017), so the command has one path, runs once and adds no undo step. Nothing of this change goes through the `HostAdapter`, the preload or the IPC: no file is touched, no dialog is shown, and the page learns nothing new from the shell.

## Decision 6: what does not change

No field in `Document` or `Settings`, nothing in `board-model` or `board-file`, no `.ttufx` version bump, no change to the clipboard text or its version, no change to `src/host/`, the preload, the laser mode (it already consumes every key) or `src/i18n/` (the only new words are the menu's, in the shell's own table). Parity fixtures are replayed unchanged: no recorded session presses Cmd/Ctrl+A, an arrow key or a repeated paste.

## Values chosen by the editor

- A press the clamp leaves under **1e-4 document units** over the whole offset is no movement: it records nothing and keeps the redo stack. The clamp stops at contact by bisection and leaves a fraction of a unit (a few 1e-7 for a one-unit press), which would otherwise become a step of 4e-7 units.
- A press that a diagonal gesture would leave free on one axis and blocked on the other still moves on the free axis (the clamp returns the accepted offset of the segment); the arrows are single-axis, so this is the clamp's own behaviour and not a new rule.
- **Alt and Control change nothing** to an arrow press; only Shift does.
- A **held arrow key is one step per repeat**, the literal reading of "each press is one undo step".
- The **parent is recomputed after each press**, as at the drop of a drag.
- The **cascade offset is added to the centre the pointer gives**, before the non-overlap placement, so a cascade of Bases still lands beside the Bases it would overlap.
- The cascade **resets on a camera move** between two pastes, because the comparison is made on the document point.
- **Select all clears the selected text box**; it keeps the armed tool and the camera as they are.
- The **page guard also covers buttons, menus and dialogs**, although the brief names only text fields and dialogs: the language menu, the zoom menu and the toolbars already navigate with the arrows.
- The existing test `Paste creates the copied shape at the pointer` **legitimately changed**: it pasted the same copy at the same document point at two zoom levels, which the cascade now offsets; it pastes at a different document point per zoom, which keeps its subject (the conversion of the pointer).
