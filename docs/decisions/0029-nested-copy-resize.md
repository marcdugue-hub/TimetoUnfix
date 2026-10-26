# 0029 - A command on a container carries its whole subtree

**Status**: Accepted pending the owner's review of the values listed under "Values chosen by the editor" (change `nested-copy-resize`, 2026-10-26). The owner decided before the design (issue #66): duplicate, copy, cut and paste take every selected shape **with everything it contains**, at every depth, and a resize scales the subtree of **every container**, not only the children of a Base. It closes the second half of `nested-containment` (decision 0028).

## Context

`nested-containment` (decision 0028) made the tree real: `membership::closure`, `descendants_of` and `children_of` answer which shape holds which, a move and a deletion walk the whole subtree, and the parent of a shape is the topmost container drawn below its center.

Two commands kept their old reach:

- A **copy** took the selection plus the **direct children** of the selected Bases, so duplicating a Crew lost its avatars and duplicating a Turf lost its Crews. A **cut** took the closure, because the deletion would have lost the rest: the same selection gave two different clipboard texts.
- A **resize** scaled the direct children of a Base and left the deeper descendants in place, so resizing a Turf left its Crews outside it.

## Decision 1: the copy is the closure, and the cut is a copy

`Editor::copy_fragment` (`crates/board-core/src/editor_copy.rs`) is now one line over `membership::closure`:

```rust
pub fn copy_fragment(&self) -> Option<Fragment> {
    let selected: BTreeSet<ShapeId> = self.selection.iter().cloned().collect();
    self.fragment_of(&closure(&self.doc, &selected))
}
```

`fragment_of` (local ids `c0`, `c1`… in paint order, the carried groups, the remapped parents) is unchanged, and `duplicate_selection` reads the same fragment. `cut_fragment` and the cut's own WASM binding (`file::cut_text`, `Board::cut_text`) go away: the page's cut handler writes `copyText()` and then deletes the selection, which is the closure (`nested-containment`, decision 4). One function, one reach, no alias to drift.

Rejected alternative: keep `cut_fragment` as an alias of the copy. Two names for one behavior is exactly the asymmetry this change removes.

The clipboard text does not change: it keeps its mark and `VERSION = 1`, one `parent` per shape and its `groups`, under local ids. A copy of a subtree is an ordinary version-1 text, which an older build reads and pastes with the parents among its shapes.

## Decision 2: a pasted parent must be one the copy can have

`insert_copies` inserts the copies in paint order and then keeps a parent only when it is **another copy**, **earlier in the paint order**, and of a **kind that contains**. Anything else — a shape that is not in the copy, one pasted after it, a Post-it, a loop — is dropped, and the copy takes the parent its place gives (`membership::parent_for`), as a created shape does. A kind that cannot be contained never keeps a parent.

This generalizes the one case the codec already handles (`board-file::clipboard::read` drops a parent that is not among the shapes) to what an edited or hand-made text can carry, and keeps the invariant every other rule relies on: a parent is always earlier in the paint order, so a two-shape loop always loses at least one link. The codec is untouched.

## Decision 3: the placement of a group walks the copies' own tree

When the non-overlap rule is on and the group holds a Base, the polygons that move as one rigid body are the outline of every copied Base and **every copy that belongs to one**, at every depth, read from the copies' own `parent` chain (the nearest copied Base ancestor). The offsets found by `placement::place` and the anchor (24 units for a duplicate, the box centre under the pointer for a paste) are unchanged and apply to the whole group, so a copied Base keeps its distance from its Turf and the Turf from its bar.

## Decision 4: a resize is a flat walk with the gesture's factors

`Resizing` (`crates/board-core/src/editor_resize.rs`) keeps one list, `subtree: Vec<Shape>`, taken at the press for a shape whose definition `contains` — a Base, a Turf, every Crew and every Forum — in paint order, **whatever the state of the member scaling setting**. `members` and `rest` and the `is_base` branch of `resize_clamp` disappear.

Every pointer move applies `member_box(shape, start, next, scale)` to each snapshot, where `start` and `next` are the container's boxes and `scale = Scale::between(start, next)`: a shape that can be resized takes both factors and is floored at the minimum of its kind, an avatar (or any other kind with no `resize` part) keeps its box and only its centre follows.

**The flat walk is the recursion.** With one factor pair for the gesture the mapping is affine, so scaling every descendant relative to the container gives exactly the result of scaling a child and then scaling its children by the child's factors. It matters in one place: a container that hits its minimum keeps that size and its own descendants still take the **gesture's** factors and their scaled centres, which is the convention `base-resize` set for a member at its minimum. The rejected alternative — recomputing factors from the floored box at each level — would make a deep tree shrink away from the pointer, which no scenario asks for.

The member resize clamp and the Base footprint clamp read the **scaled** candidate (from the snapshots when the setting is off); the guides ignore the subtree, which the gesture carries; `finish_resize` builds one entry from the snapshot list and `cancel_resize` restores it. The composition commands (`editor_compose.rs`) apply the same rule: `apply_target` scales every descendant when a size changes and the setting is on, a move carries them unchanged, and `footprint_at` builds the sweep's candidate footprint from the same list.

## Decision 5: nothing in the document, the file or the shell

No field in `Document`, no `Settings` field, no change in `board-model` or `board-file`, no format version bump, no i18n string, no toolbar or palette entry, no `HostAdapter` function, no Electron code. The parents and the groups already travel in `document.json` and in the clipboard text. The only page change is the cut handler of `src/app/board/gateway.ts` calling the copy's text.

## Values chosen by the editor

- The duplicate offset stays 24 units right and down and the paste anchor stays the centre of the box that holds all the copies; both apply to the whole group.
- A copy that lies inside a Base but whose centre leaves it takes no parent; a copied root inside another container takes the parent its place gives, so a duplicated Turf may become a child of the Turf it was copied from when the offset leaves its centre inside.
- The 10 000-shape limit of the clipboard is unchanged and now counts the whole subtree of the selection.
- The recomputation of the parents at open (`nested-containment`, decision 3) can reparent the children of an original whose centre falls inside an overlapping copy; the save-and-open scenario places the tree so that its parents come back identical, and the rule itself is unchanged.
- A cut writes the copy's text and then deletes: a clipboard text written by an older build still pastes with its parents, and a text this build writes is read by an older one.
- Nothing here is shell-dependent: no file codec change, no Electron main-process or preload code.
