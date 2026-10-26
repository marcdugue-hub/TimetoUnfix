# 0030 - One reading of the modifiers at the press, a duplicate by drag, one Group/Ungroup button

**Status**: Accepted pending the owner's review of the values listed under "Values chosen by the editor" (change `selection-modifiers`, 2026-10-26). The owner decided before the design (issue #67): Shift + drag starts an **additive rectangle** from anywhere, Control + drag stays the **lasso**, Alt + drag on a shape **duplicates** it, a small "+" tells an additive region, and the composition palette keeps **one** Group/Ungroup button. It replaces the Alt rectangle of decision 0024 and builds on the copy function of decision 0029.

## Context

Since `base-hit-shadows` (decision 0024) the modifiers were read at the press (`pointer_down`), but Alt forced a rectangle from anywhere and Shift only added on the background; a shape pressed with Shift moved or toggled, and there was no way to duplicate by dragging. `nested-copy-resize` (decision 0029) made `editor_copy.rs` the one copy function, so a duplicate by drag had nothing of its own to write.

## Decision 1: the modifiers are read once, at the press, in one order

`pointer_down` (`crates/board-core/src/editor.rs`) reads the modifiers after the armed tool, the text box and the resize handles, and decides the gesture **before the hit test**:

1. **Control** (with or without Alt and Shift) starts a **lasso**, additive when Shift is also held. Control keeps its precedence of decision 0024 and its macOS context-menu cancellation, which lives in the page.
2. **Alt on a shape** starts a **duplicate drag**. Shift changes nothing to it. Alt on the background is a plain press: a rectangle from the background, additive when Shift is also held.
3. **Shift** starts an **additive rectangle**, wherever the press lands. A release under the 4-screen-pixel threshold toggles the unit of the pressed shape instead (`groups`).
4. **A plain press** keeps today's behaviour: a click selects, a drag on a shape moves, a drag on the background draws a replacing rectangle.

`Pointing.forced` becomes the one `Option<BrushKind>` chosen at the press (`None` means the target decides, `Some(Rect)` a press that always brushes, `Some(Lasso)` Control), and the Alt rectangle disappears from the code with its branch. Rejected: keep Alt as a rectangle on top of Shift — two keys for one rectangle, and the duplicate would be unreachable with Alt. Rejected: read the modifiers at the first move — the press already decides the target and the selection, and a mid-gesture change of modifier is what "read at the press" excludes.

## Decision 2: a Shift toggle waits for the release, and the rectangle keeps the selection of before

A Shift press on a shape records the toggle it would do — the shapes of the outermost group, to add or to remove — in `Pointing.toggle`, and changes nothing. A release under the threshold applies it; a drag past it starts the additive rectangle from `Pointing.before` and **drops** the toggle, so no shape of the group was toggled in between. The plain press keeps its immediate selection and its descend on release, because a plain drag must move the pressed shape without a frame of hesitation. `Pointing.deselect` disappears into `Toggle`.

## Decision 3: the duplicate drag is the copy function, then the existing drag, as one step

The press with Alt on a shape stores the set to duplicate, read once: the whole selection when the pressed shape belongs to it, the pressed shape alone otherwise — even inside a group, because a group is carried only when all of its shapes are copied (`clipboard`). At the first move past the threshold the editor:

1. inserts the copies through `editor_copy::insert_copies_of`, a second entry point that takes the set read at the press, closes it with `membership::closure`, builds its fragment with `fragment_of` and calls the same insertion as a duplicate with `Anchor::Offset(0.0, 0.0)` — the same ids, groups, parents, paint order, selection and non-overlap placement, without the 24-unit offset and **without recording its own entry**;
2. starts the existing `Translating` on the copies the insertion selected, from the press point, so the magnet, the guides and the non-overlap clamp behave exactly as for a drag of the selection;
3. keeps the document, the groups and the selection as they were before the insertion, in the new `Duplicating` gesture.

At the release the entry is built as **one step**: one `Op::Create` per copy at its final place in the paint order, plus the `Op::Groups` when the insertion changed the groups. Undo and redo apply those operations directly and never search for a place again. Escape restores the stored document — `next_id` travels in the clone — marks every copy id dirty so `take_delta` reports them removed, and sets the order dirty: the document is exactly the one of before the press, ids included. Rejected: insert the copies only at the release — the user would see no copy while dragging.

The non-overlap rule reads the copies as a created Base: with the rule on, the copy of a Base starts beside the Bases it would overlap, then follows the pointer; with the rule off it starts exactly on the original. The two entry points share `creation_entry`, so a duplicate, a paste and a duplicate drag record the same kind of entry.

## Decision 4: one Group/Ungroup button, decided from the session

`src/app/composition.ts` holds the whole rule: **Ungroup** when `units === 1 && groups === 1`, that is exactly one selected group, **Group** otherwise, which is what the palette is shown for with two units or more. `CompositionPalette.tsx` keeps one button whose label, pictogram and command follow that state; its `data-testid` follows the command it sends (`compose-group` or `compose-ungroup`) and its `data-state` names the state, so a test reads it without the pictogram. A mixed selection (a group plus another shape) groups, and Cmd/Ctrl+Shift+G stays the only way to ungroup there. The two shortcuts of `groups` do not change.

## Decision 5: the "+" is drawn by the page, from a relayed flag and the pointer

`Brush` (`crates/board-core/src/delta.rs`) gains `additive: bool` on both variants and a `tip` in document coordinates, filled by `brush_view` from `Brushing.shift` and from the pointer. `Scene.drawBrush` (`src/app/board/scene.ts`) draws, in the same screen-space brush group, two 10-pixel lines 2 pixels wide on a white halo, 12 pixels right and down from the tip, `pointer-events: none`, `data-testid="brush-add"`. The marker exists exactly while `delta.brush` exists and adds: it appears with the region, disappears on release, on Escape and at the end of the mode, and cannot show before a press because no brush exists then. It is not a shape, not a document field, not a step and not in the `.ttufx` file. Rejected: a CSS cursor — it cannot be asserted by a test and would replace the cursor over the whole board. Rejected: a React element in `BoardPage` — the brush is drawn by the scene outside React so that it follows the pointer without a render.

## Decision 6: no shortcut table yet

The brief leaves a table of the keys for the future help dialog "if that is cheap". There is no help dialog and no other reader, so a table would be a dead constant with translations to maintain and no test. The key names live in `board-interaction`, `groups` and `selection-composition`; the change that adds the help dialog will introduce the table with its first reader.

## Decision 7: what does not change

No field in `Document` or `Settings`, no change in `board-model`, `board-file`, the `.ttufx` version, the clipboard text or its version, `src/i18n/` (the button reuses `compose.group` and `compose.ungroup`, the "+" is a drawing), `src/host/` or `electron/`. The duplicate drag writes nothing on the clipboard. Nothing is shell-dependent: no `HostAdapter` function, no native menu label, no dialog, no IPC.

## Values chosen by the editor

- The precedence is **Control > Alt on a shape > Shift > a plain press**: Alt is the only key that duplicates, so it wins over Shift on a shape; on the background, where Alt has no meaning, Shift still adds.
- An **Alt click** is a plain click: it selects the pressed shape (its unit, its descend, its text box where a click would select it) and adds no copy.
- A press with Alt **inside a Base** duplicates the Base, because a Base is hit anywhere inside its outline.
- A **selected group** duplicates with its group; a pressed shape of an **unselected** group duplicates alone, with no group.
- A canceled duplicate drag restores the **whole document**, `next_id` included, rather than deleting the copies one by one.
- The "+" keeps the same size at every zoom (screen pixels), like the brush and the handles.
- A Shift drag no longer moves a selection: the user moves with a plain press. Stated in the spec and called out in the proposal.
