# Proposal

## Why

`nested-containment` made the containment tree real at every depth: a Base holds a Turf, a Turf holds its Crews, a Crew holds its avatars and its sentences, and a move or a deletion follows the whole subtree. The commands that act on a whole shape were left at their old reach, with a note for this change: a copy of a Turf carries the Turf alone, a cut carries what its subtree holds while a copy does not, and a resize of a container scales its direct children only, leaving the grandchildren behind. A user who duplicates a Crew loses its avatars and a user who resizes a Turf ends up with its Crews outside it. Issue #66.

## What Changes

- **Duplicate, copy, cut and paste act on a whole subtree.** Every selected shape is copied with everything it contains, at every depth, selected or not: a Crew with its avatars, a Turf with its Crews and their avatars. The copies get new ids, the parents among the copies are remapped, and the parent of each copied root is recomputed at the drop by the rule of `nested-containment` (the topmost container under its center). A shape selected together with one of its ancestors is copied once. Copy and cut now carry the same shapes, so the asymmetry `nested-containment` left behind disappears.
- **One reusable "copy of a subtree" function** in `board-core`, which the next changes (`selection-modifiers`, Alt-drag duplicate; `keyboard-edit`, successive pastes) call instead of rebuilding the set.
- **The placement and the selection after the command generalize** what a duplicated Base does today: 24 units right and down, paste under the pointer, the non-overlap rule pushing a Base — with its whole copied tree — beside the Bases it would overlap, and only the copied containers of the selected units selected.
- **A resize scales the subtree of every container**, not only the children of a Base, when the member scaling setting is on: the descendants' centers and the sizes of the ones that can be resized follow the factors of the box taken at the press, a descendant that is itself a container scales with its own descendants, an avatar or another kind that cannot be resized keeps its size and only its center follows, and nothing goes below its minimum. With the setting off, nothing the container holds moves. The clamps are computed after the scaling, one gesture is one undo step and Escape restores everything.
- **Out of this change:** Alt-drag duplicate and successive pastes (the two later changes that will call the function), any new gesture, any new setting and any change of the file or of the clipboard format.

## Capabilities

### New Capabilities

None: the change completes requirements that `clipboard`, `shape-resize`, `undo-redo`, `document-file` and `selection-composition` already state, and it adds no capability of its own.

### Modified Capabilities

- `clipboard`: a duplicate, a copy, a cut and a paste carry the whole subtree of every selected shape, at every depth, and the paste recomputes the parent of a root that the copy cannot give it.
- `shape-resize`: the scaling with the container applies to every container and to its whole subtree; the document setting and its switch keep their meaning, now read on every container.
- `undo-redo`: a duplicate, a paste and a cut of a subtree are one step with the whole tree, and a resize of a container is one step with every shape it scales.
- `document-file`: a nested tree built by a copy survives a save and an open, with its parents.
- `selection-composition`: "Same width" and "Same height" scale the subtree of every container, as a resize with a handle does.

## Impact

- `crates/board-core/src/editor_copy.rs`: the copied set becomes the closure of the selection, for a copy, a cut and a duplicate; the placement footprint of a group of copies walks the copied tree; the pasted parents are checked against the paint order.
- `crates/board-core/src/copy.rs` (new): the pure "copy of a subtree" function — the closure, the local ids, the carried groups and the remapped parents — called by the editor and by the next changes.
- `crates/board-core/src/editor_resize.rs`, `resize.rs`: the snapshot of a resize takes the whole subtree of a container, `member_box` is applied at every depth, and the clamps of `base-non-overlap` are computed from the scaled tree.
- `crates/board-core/src/editor_compose.rs`: a size command scales the subtree of every container.
- `crates/board-wasm/src/lib.rs`, `src/app/board/gateway.ts`: the cut uses the same text as the copy, so the extra binding of `board-wasm` for the cut disappears; nothing shell-dependent, no `HostAdapter` function, no Electron code.
- No change to `board-model`, to `board-file` (the clipboard text keeps its mark and version 1) or to the `.ttufx` format.
- Tests: `e2e/clipboard.spec.ts`, `e2e/shape-resize.spec.ts`, `e2e/undo-redo.spec.ts`, `e2e/document-file.spec.ts` and `e2e/selection-composition.spec.ts` extended, with the tests that state the old narrow reach rewritten to the new one; `cargo test` for the subtree copy, the impossible parent and the scaled tree. Parity fixtures are regenerated only for a recorded scenario whose behavior this change legitimately alters, and the diff is explained in the commit.
- A decision record in `docs/decisions/` (next free number, 0029) at apply time.
