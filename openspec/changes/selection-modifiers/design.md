# Design

## Context

See `proposal.md` for the motivation and `specs/` for the requirements. The state this change builds on:

- **The modifiers are read at the press**, in `pointer_down` (`crates/board-core/src/editor.rs`): after the armed tool and the resize handles, Control forces a lasso, otherwise Alt forces a rectangle, and `Pointing.forced` carries the forced kind to `start_brushing` (`editor_brush.rs`). Shift is read at the press for the background rectangle (`Pointing.shift`) and applied to the selection at the press for a shape (the toggle of a group is computed then, the removal waits for the release). The 4-screen-pixel threshold is `Pointing` before dragging; a forced press released under it is a click on the background.
- **The copies are one function.** `copy_fragment` / `insert_copies` (`editor_copy.rs`) take the closure of the selection, give the copies new ids, remap the groups and the parents, place a Base by the non-overlap rule, take their place in the paint order, select their roots, and record their entry. `Anchor` says where they land (`Offset` for the duplicate shortcut, `Center` for a paste). `nested-copy-resize` made this the one function the change was meant to call.
- **The gesture is the undo step.** `Translating` keeps the snapshot of the moved shapes, the set it moves, the clamp and the guides; `pointer_up` records `Entry::between` (plus the groups when they changed), `key_down` restores the snapshot on Escape. `history.rs` applies recorded ops directly, never a rule.
- **The page draws, the core decides.** `Delta.brush` (`delta.rs`) carries the rectangle or the lasso in document coordinates; `Scene.drawBrush` (`src/app/board/scene.ts`) draws it in screen pixels in a group outside the camera, so it keeps its size at every zoom. The composition palette (`src/app/CompositionPalette.tsx`) reads `CompositionSession.units` and `.groups` from the gateway and sends two commands, Group and Ungroup.
- **Layering** stays as `src/layering.test.ts` and `crates/board-core/tests/layering.rs` enforce it: rules in `board-core`, the page draws and relays, no file library in the core, no shell below the page.

## Goals / Non-Goals

**Goals:**

- One reading of the three modifiers at the press, in one order, that every gesture follows: Control > Alt on a shape > Shift > a plain press.
- A duplicate that reuses the copy function of `nested-copy-resize`, is moved by the existing drag, and is one undo step from its insertion to its drop.
- One Group/Ungroup button in the palette, decided from the session the core already publishes.
- A "+" that the page draws from what the core relays, in the same place as the region it belongs to.

**Non-Goals:**

- No new document setting, no new shape field, no change to `.ttufx`, to the clipboard text or to its version.
- No new i18n string: the button reuses `compose.group` and `compose.ungroup`, the "+" is a drawing.
- No help dialog and no shortcut table for it (see D7).
- No shell-dependent part: nothing goes through the `HostAdapter`, the preload or the Electron main process. No key is added to the native menu.
- No unFIX rule or visual convention: this change touches no shape and no color (`unfix/02-lire-le-schema.md` is only cited by the existing specs).

## Decisions

### D1: The modifiers are read at the press, in this order

`pointer_down` reads the modifiers once, after the armed tool, the text box and the resize handles, and decides the gesture before the hit test:

1. **Control** (with or without Alt and Shift) starts a **lasso**. Shift adds, Alt changes nothing. Control keeps its precedence of decision 0024 and its macOS context-menu cancellation, which lives in the page.
2. **Alt on a shape** starts a **duplicate drag**. Shift changes nothing to it. A press with Alt that hits no shape is a plain press: a rectangle from the background, additive when Shift is also held.
3. **Shift** starts an **additive rectangle**, wherever the press lands. A press with Shift on a shape selects nothing by itself: the shape is toggled when the press is released without a drag, and the rectangle's shapes are added to the selection of before the press when it becomes a drag.
4. **A plain press** keeps today's behaviour: a click selects, a drag on a shape moves, a drag on the background draws a replacing rectangle.

The merge of `Pointing.forced` into one `Option<BrushKind>` chosen at the press keeps the branch readable: `None` means the gesture is decided by the target, `Some(Rect)` is a press that always brushes (Shift anywhere), `Some(Lasso)` is Control anywhere. The old Alt rectangle disappears from the code with the branch, not behind a flag.

Alternative rejected: keep Alt as a rectangle and add Shift on top. Two keys for one rectangle would make the duplicate impossible to reach with Alt, and the brief removes the Alt rectangle. Alternative rejected: read the modifiers at the first move. The press already decides the target and the selection, and a mid-gesture change of modifier is what the "read at the press" rule exists to exclude.

### D2: The Shift toggle waits for the release, the rectangle keeps the selection of before the press

A Shift press on a shape records the toggle it would do — the shapes of the outermost group, to add or to remove — and the selection of before the press. It changes the selection only when the pointer is released under the threshold. A drag past the threshold starts the brushing gesture with `before` as its base and drops the toggle: the shapes of the rectangle are added live, and no shape of the group was toggled in between. The plain press keeps its immediate selection (and its descend on release), because a plain drag must move the pressed shape without a frame of hesitation.

Consequence for `Pointing`: `deselect` (a removal applied at the release) generalises to a toggle applied at the release, and `shift` keeps its meaning for the brush's base.

### D3: The duplicate drag is the copy function, then the existing drag

The press with Alt on a shape stores the set to duplicate, read once: the whole selection when the pressed shape belongs to it, the pressed shape alone otherwise — even when it belongs to a group, since a group is carried only when all of its shapes are copied (`clipboard`). At the first move past the threshold the editor:

1. inserts the copies through a new entry point of `editor_copy.rs` that takes the set read at the press — not the selection — builds its closure with `fragment_of`, and calls `insert_copies` with `Anchor::Offset(0.0, 0.0)`: the same ids, groups, parents, paint order, selection and non-overlap placement as a duplicate, without the 24-unit offset, and **without recording its own entry**;
2. starts the existing `Translating` on the copies the insertion selected, from the press point, so the magnet, the guides and the non-overlap clamp behave exactly as for a drag of the selection;
3. keeps, in the gesture, the document as it was before the insertion and the selection of before the press.

At the release the entry is built as one step: one `Op::Create` per copy with its final shape and its place in the paint order, plus the `Op::Groups` when the insertion changed the groups. The insertion therefore never appears alone in the history, and redo does not search for a place again. Undo and redo apply those ops directly.

Escape restores the stored document and selection, marks every copy id dirty — `take_delta` reports an id that is no longer in the document as removed — and sets the order dirty, so the document is exactly the one of before the press, ids included (`Document::next_id` travels in the clone). Nothing else of the gesture survives.

The non-overlap rule reads the copies as a created Base at the insertion: with the rule on, a copy of a Base starts beside the Bases it would overlap and then follows the pointer, which is the placement the duplicate shortcut already has; with the rule off, the copies start exactly on the originals. The drag's own clamp then applies to the copies like any moving selection.

Alternative rejected: insert the copies only at the release. The user would see no copy while dragging, and the gesture would have two different results depending on whether the drop places them; the brief says the copies move with the pointer.

### D4: One Group/Ungroup button, decided from the session

`CompositionSession` already publishes `units` and `groups` from the core (`Delta.composition`, `groups::units` and `groups::selected_groups`). The rule of the button needs nothing more: **Ungroup** when `units === 1 && groups === 1`, **Group** otherwise, that is whenever the palette is shown with two units or more. The page keeps no rule of its own — it picks a label, a pictogram and a command from that pair, as it already picks the eight composition buttons. The element is one button; its `data-testid` follows the command it sends (`compose-group` or `compose-ungroup`) and its `data-state` is `group` or `ungroup`, so that a test can name the state without reading the pictogram. The two keyboard shortcuts are untouched: Cmd/Ctrl+G and Cmd/Ctrl+Shift+G still work, and the second is the only way to ungroup a group selected with another unit.

### D5: The "+" is drawn by the page, from a relayed flag and the pointer

`Brush` (`delta.rs`) gains `additive: bool` on both of its variants and a `tip` in document coordinates, filled by `brush_view` from `Brushing.shift` and from the pointer. `Scene.drawBrush` extends its signature with the flag and the tip, and draws a small "+" in the same screen-space group as the brush: two 10-pixel lines, 2 pixels wide, dark with a white halo, 12 pixels right and 12 pixels down from the tip, `pointer-events: none`, `data-testid="brush-add"`. The marker is in the page only: it is not a shape, not a document field, not a history entry and not part of the `.ttufx` file. The marker exists exactly while `delta.brush` exists and adds, so it appears when the press passes the threshold and disappears with the brush — on release, on Escape and at the end of the mode; it cannot show before a press because no brush exists then.

Alternative rejected: a CSS cursor. It cannot be asserted by a test and it would replace the cursor over the whole board, including for a replacing region. Alternative rejected: a React element in `BoardPage`. The brush is drawn by the scene outside React so that it follows the pointer without a re-render; a React marker would add one render per move to a gesture covered by the fluidity budget.

### D6: The keys of the specs are the only table

The brief leaves a shortcut table for the future help dialog to be introduced "if that is cheap". There is no help dialog today and no other consumer, so a table would be a dead constant with translations to maintain and no test that reads it. The change does not add one: the key names live in `board-interaction`, `groups` and `selection-composition`, and the change that adds the help dialog will introduce the table with its first reader. This is recorded here so that the later change does not have to guess.

### D7: What does not change

No field in `Document` or `Settings`, no change in `board-model`, `board-file`, the `.ttufx` version, the clipboard text or its version, `src/i18n/`, `src/host/` or `electron/`. The duplicate drag calls the copy function, so no clipboard text is written by it and the clipboard holds what it held before. Nothing shell-dependent: no `HostAdapter` function, no native menu label, no dialog, no IPC.

### D8: Names of requirements and scenarios

- `board-interaction`: "Modifiers force a region selection" is `REMOVED` with a Reason and a Migration, because its Alt scenarios state the removed rectangle and a `MODIFIED` requirement cannot drop a scenario. It is replaced by "Alt and a drag duplicate a shape" and "An additive region shows a plus next to the pointer" (`ADDED`); the Shift and Control scenarios move into "Selecting with a rectangle" and "Selecting with a lasso from anywhere", under their names where the name still says the truth.
- `selection-composition`: the palette requirement is `REMOVED` and `ADDED` under the name "The composition palette serves the selection", because "The palette shows Group and Ungroup when a group is selected with another unit" states the two buttons and a `MODIFIED` block may not drop it. Every other scenario keeps its name; only that one is renamed.
- `groups`, `clipboard`, `undo-redo` and `laser-pointer` are `MODIFIED` with every existing scenario kept and new ones appended, so the test names stay stable.

### D9: The tests edited, and why

- `e2e/board-interaction.spec.ts`: "A rectangle inside a Base selects its members and not the Base" holds **Shift** instead of Alt (the rectangle from inside a Base is now the Shift one); the describe block "Modifiers force a region selection" is split into "Alt and a drag duplicate a shape" (the Alt scenarios rewritten to the duplicate: a drag duplicates, a click selects, a handle still resizes, an armed tool still creates) and the two region requirements ("Selecting with a rectangle" gains the Shift-drag scenarios, "Selecting with a lasso from anywhere" gains the three Control ones). "Shift keeps the previous selection with a modifier" (Shift+Alt on a bar) is rewritten as the Shift-only additive rectangle of "Shift-drag from a shape draws a rectangle and adds", because with Alt held the press now duplicates and the old test can no longer state what it said; the reason goes in the commit.
- `e2e/selection-composition.spec.ts`: "The palette shows Group and Ungroup when a group is selected with another unit" becomes "The palette shows the Group state for a group selected with another unit" (one button); "Group and Ungroup are named in the language" reads the one button in its two states; "The Group button..." and "The Ungroup button..." locators of `groups.spec.ts` keep working because the test id follows the state.
- `e2e/groups.spec.ts`, `e2e/clipboard.spec.ts`, `e2e/undo-redo.spec.ts`, `e2e/laser-pointer.spec.ts`: new scenarios only; no existing test changes meaning.
- Every edited test keeps its intention; no test is skipped, weakened or deleted.

## Risks / Trade-offs

- **Alt wins over Shift on a shape.** A user who holds both expects either; the duplicate is the more specific key and the additive rectangle is reachable by releasing Alt. Stated in the spec and tested ("Alt and Shift together duplicate").
- **A Shift drag no longer moves a selection.** Until now a Shift-click followed by a drag moved the shapes; it now draws a rectangle. The specs state it and the proposal calls it out; the release is the same, so a user who wants to move uses a plain press.
- **The copy of a Base starts beside the original** when the non-overlap rule is on, before following the pointer. It is the placement of a duplicate, but it can surprise on the first drag; with the rule off the copy starts exactly on the original.
- **One document clone per duplicate drag** is the cost of Escape leaving the document untouched, ids included. It happens once per gesture, not per move; the drag itself stays the existing `Translating` loop.
- **A selected group duplicates as a group, a pressed shape of an unselected group duplicates alone.** The set is read at the press from the selection, so a selected group is duplicated with its carried group (all its children copied), as the duplicate shortcut does; only a pressed shape of an *unselected* group is duplicated alone, with no group.
- **The "+" needs a pointer position in the delta.** `Brush` already crossed the WASM boundary as a view of the gesture, so the two new fields are a view change, not a document or record change; a replay records inputs, not deltas.
- **Parity fixtures.** The two recorded Shift presses in `crates/board-core/tests/fixtures/` are a background rectangle and a click, so no recorded scenario changes. If a replay fails, the cause is a regression to fix, not a fixture to regenerate; regenerating is only allowed for a scenario this spec change legitimately alters, with the diff explained in the commit.

## Migration Plan

Nothing to migrate: the document, the `.ttufx` file and the clipboard text keep their format and their version, and a file written by an older build opens unchanged. Only the gestures change, so the migration is the behavior stated by the specs and the tests that drive it. An older build opening a document saved after this change sees the same shapes, groups and settings; the duplicate drag leaves no trace of its own in the document.

## Choices made during propose

Nobody can answer questions during the run; each of these is the simplest reading consistent with the brief.

- **The precedence is Control > Alt on a shape > Shift > plain.** The brief states only that Control wins; Alt is the only key that duplicates, so it must win over Shift on a shape, and on the background, where Alt has no meaning, Shift still adds.
- **An Alt click is a plain click.** The brief says the drag duplicates; a press released under the threshold duplicates nothing and selects the pressed shape as a click does (its unit, its descend, its text box where a click would select it). It is not a special "do nothing" case.
- **A pressed shape alone is duplicated when it is not in the selection**, even inside a group: the brief says "the shape (or the selection when the pressed shape is selected)". A selected group is duplicated with its group because the set is the selection.
- **A press with Alt inside a Base duplicates the Base.** The pressed shape is the Base (a Base is hit anywhere inside its outline); the brief says "on a shape", and a Base is a shape.
- **The copies of a Base start beside the Bases they would overlap** when the non-overlap rule is on. This is what "the Base non-overlap rule treats a copied Base as a created one" says, and it reuses the insertion unchanged; the copies then follow the pointer.
- **A canceled duplicate drag restores the whole document**, including the id counter, rather than deleting the copies one by one: "leaves the document untouched" covers the ids too.
- **The "+" is drawn by the scene in screen pixels**, in the brush group, from an `additive` flag and the pointer of the brush. The brief allows an overlay element or a cursor; the scene already draws the brush there, and the marker must stay the same size at every zoom.
- **No shortcut table for the future help dialog** (D6).
- **The palette button keeps two test ids**, one per command it sends, so the existing "The Group button of the palette creates the group" and "The Ungroup button of the palette removes the group" tests keep their subject; the state is also exposed as `data-state`.
- **A mixed selection groups** (the button shows Group), because the brief says so; the spec of `groups` then states that the shortcut is the only way to ungroup there.
