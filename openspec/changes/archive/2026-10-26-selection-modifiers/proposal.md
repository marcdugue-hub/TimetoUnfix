# Proposal

## Why

The keys that start a region selection do not follow what people expect from a drawing tool, and there is no way to duplicate a shape by dragging it. Since `base-hit-shadows` (decision 0024) Alt forces a rectangle from anywhere and Control forces a lasso, while Shift only adds on the background: a user who wants to add a rectangle to a selection has to press outside the shapes, and a user who wants a copy of a Crew with its avatars has to select it, press Cmd/Ctrl+D and move it. Issue #67, third change of the UI batch 2026-10-26.

## What Changes

- **Shift + drag, from anywhere** — the background, a shape, the inside of a Base — starts a **rectangle** whose shapes are **added** to the selection, live while the pointer moves. **Shift + click** on a shape still toggles it in the selection. A plain drag on the empty background stays a rectangle that replaces the selection.
- **Control + drag** stays the lasso, from anywhere, replacing the selection; with Shift also held at the press it is added. Control wins over the other keys, and the context menu of macOS is still cancelled. The **Alt rectangle of decision 0024 is removed**.
- **Alt + drag on a shape** (read at the press only) **duplicates** it — the whole selection when the pressed shape is selected, the pressed shape alone otherwise — with its whole subtree, through the copy function of `nested-copy-resize`. The originals stay where they are, the copies are selected and follow the pointer, the Base non-overlap rule treats a copied Base as a created one, Escape cancels the whole gesture, the release ends it, and it is **one undo step**. Alt on the empty background does nothing more than a plain drag.
- **A small "+" next to the pointer** while a rectangle or a lasso that **adds** to the selection runs. It appears when the region gesture starts, disappears when it ends, and is not shown before the press. It is drawn by the page, never by the core and never in the document.
- **One Group/Ungroup button** in the composition palette, replacing the two buttons of `groups`: it shows **Ungroup** when the selection is exactly one group (removing that group, one level) and **Group** otherwise when the selection holds two units or more, with the label and the pictogram following the state. A mixed selection (a group plus another shape) groups; Cmd/Ctrl+Shift+G stays the only way to ungroup there. The keyboard shortcuts of `groups` do not change.
- **The specs that name the old keys are updated** (`board-interaction`, `groups`, `selection-composition`), and so are `clipboard` (a duplicate by drag makes the same copies), `undo-redo` (one step with the insertion and the move, no step when canceled) and `laser-pointer` (the inertness covers the new gestures). The e2e tests that press Alt or hold Shift for a region are rewritten with the same intention.
- **Out of this change**: the help dialog of a later change (no key table is introduced here), any document setting, any change of the `.ttufx` file or of the clipboard text, and any shell-dependent part.

## Capabilities

### New Capabilities

None: the change completes requirements that the existing capabilities state, and it adds no capability of its own.

### Modified Capabilities

- `board-interaction`: "Modifiers force a region selection" is removed; a Shift drag starts an additive rectangle from anywhere, an Alt drag duplicates a shape, and an additive region shows a "+".
- `groups`: a Shift drag starts a rectangle instead of moving or toggling; the palette offers one Group/Ungroup button.
- `selection-composition`: the palette holds one Group/Ungroup button whose state follows the selection.
- `clipboard`: a duplicate made by an Alt drag makes the same copies as the duplicate shortcut, and leaves the clipboard alone.
- `undo-redo`: a duplicate drag is one step with its insertion and its move, and a canceled one adds no step.
- `laser-pointer`: the inert board also ignores the Shift rectangle and the Alt duplicate.

## Impact

- `crates/board-core/src/editor.rs`: the modifiers are read at the press in one place (`Pointing`, the `forced` brush kind goes, a duplicate drag appears); `editor_brush.rs` relays whether the running region adds; `editor_copy.rs` gains an insertion at a zero offset that does not record its own history entry and a way to cancel it; `delta.rs` carries the additive flag of the brush. `history.rs` keeps its operations.
- `src/app/board/gateway.ts` (the brush marker and the composition session), `src/app/BoardPage.tsx` (the "+" overlay), `src/app/CompositionPalette.tsx` (one button instead of two), `src/app/board/scene.ts` (the brush signature includes the marker). No change to `src/i18n/` (the button reuses the Group and Ungroup names, the "+" is a pictogram), to `src/host/`, to `electron/`, to `board-model` or to `board-file`.
- Tests: `crates/board-core/src/editor_tests.rs` and `crates/board-core/tests/` for the press rules and the duplicate drag; `e2e/board-interaction.spec.ts`, `e2e/selection-composition.spec.ts`, `e2e/groups.spec.ts`, `e2e/clipboard.spec.ts`, `e2e/undo-redo.spec.ts` and `e2e/laser-pointer.spec.ts`. Parity fixtures are regenerated only if a recorded session legitimately changes, and the diff is explained in the commit.
- A decision record in `docs/decisions/` (next free number, 0030) at apply time.

This change depends on the merged `nested-copy-resize` (decision 0029): the duplicate drag calls its copy function, which carries the whole subtree of a shape.
