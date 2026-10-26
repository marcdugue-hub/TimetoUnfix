# 0028 - Nested containment: what a shape contains follows it

**Status**: Accepted pending the owner's review of the values listed under "Values chosen by the editor" (change `nested-containment`, 2026-10-26). The owner decided before the design (issue #65): the model is nested — a Base, a Turf, a Crew or a Forum is a container, and what is drawn inside it follows it; the parent of a shape is the topmost container drawn below it whose outline holds its center; the Post-it stays free; copy, paste and the scaling of a subtree wait for `nested-copy-resize`.

## Context

Until this change the table of definitions told a shape what it was in the rules with one enum, `Role`, and only a Base carried anything: `Container` (a Base, hit by its outline, owning a footprint), `Member` (a Crew, a Forum, an avatar — hit on its surface, parented to a Base) and `Free` (the Turf, the Post-it, the free text — no parent at all). The model the user draws is nested: a Base holds a Turf, a Turf holds Crews, a Crew holds avatars and a sentence. With the old enum an avatar dropped on a Crew did not follow it, a Turf never gathered the Crews drawn on it, and a free text followed nothing.

`unfix/` states no containment rule between shapes (`unfix/02-lire-le-schema.md`, "Not established"): the nesting is the user's drawing, and the model stays free of constraints.

## Decision 1: `Role` becomes three independent properties, not a fourth variant

`crates/board-model/src/definitions.rs` now holds `HitArea { Outline, Surface }` and

```rust
pub struct Role {
    pub contains: bool,  // the shapes drawn inside it, in front of it, are contained by it
    pub contained: bool, // a parent may be given to it (every kind but the Post-it)
    pub hit: HitArea,
}
```

The rows: the four Bases `{ contains: true, contained: true, hit: Outline }`; the Turf, the seven Crews and the ten Forums `{ contains: true, contained: true, hit: Surface }`; the avatar and the free text `{ contains: false, contained: true, hit: Surface }`; the Post-it `{ contains: false, contained: false, hit: Surface }`.

The three classes the rules need are "contains and is contained", "is contained only" and "neither", and the hit area cuts across them. One enum would need a fourth value and every rule would branch on it to know which property it reads; three fields let every rule read exactly the one it needs, and the generic parent rule reads `contains` and `contained` only. A kind added later needs a row and no rule change: a star, a badge or an image is `contained: true, contains: false`.

Consequences, because several call sites used `Role::Container` to mean "is a Base": the type-change guard of the Base toolbar and the Base toolbar of the page read the Base **family**, not `contains` (a Turf contains too and has no Base toolbar); the hit test, the brushing and the drawing read `hit`; the resize scales the children of a **Base** only, so a Turf or a Crew resized moves nothing it contains (that scaling is `nested-copy-resize`).

## Decision 2: the parent is the topmost container drawn below the center

`crates/board-core/src/membership.rs` is the tree, pure and `cargo test`ed: `parent_for(doc, index, center)`, `children_of`, `descendants_of`, `closure`, `base_owner`, `recompute_parents`. `parent_for` walks the shapes strictly before `index` in the paint order and keeps the **last** one that contains and whose outline holds the center — the ellipse of a Base, the box of the others, the polygon the hit test already uses.

No visited set is needed: a parent always comes earlier in the paint order, so the graph is acyclic by construction and a descendant is always later than its ancestor, never a candidate. "Never the shape itself nor one of its own descendants" is a property of the rule, not a special case; the code keeps an explicit `take(index)` so the property stays visible.

Consequences, stated in the specs and pinned by tests:

- A Turf dropped on a **Crew** does not go into the Crew: the Crew is drawn above the Turf. A Forum can only be in a Base (it is drawn behind the Turf and the Crews). A Base may be in a Base.
- An avatar at the intersection of two Crews follows the one drawn last under its center; moving the other does not move it.

Alternative rejected: store a depth or a path in the document. It would duplicate what `parent` already gives, need a migration, and break the format stability the project keeps.

## Decision 3: when the parent is computed, and never otherwise

Four moments, one rule:

1. **Creation** — on the paint index the new shape will take, after the magnet and after the placement of a Base. A kind that cannot be contained (the Post-it) gets none.
2. **The drop of a move** — every moved shape whose parent did not move with it takes the parent its place gives. It runs before `Entry::between` is built, so the change of parent belongs to the move's single undo step; undo gives the former parent back, redo the new one.
3. **Paste and duplicate** — a copy that can be contained and has no parent among the copies takes the parent its place gives, at any container.
4. **Open** (`Editor::open`) — one forward pass, bottom to top, overwrites the parents of the decoded document, in memory only. The file is written again only at the next save; the format version stays 1 and `parent` keeps its meaning. A `parent` that names an unknown shape, or that does not follow the rule, is replaced without an error.

Never during a resize, and never for the descendants of a container that moves with them.

## Decision 4: a move, a deletion and a footprint walk the closure

- `moving_set` is the selection closed under descent (`closure`): a move carries the whole subtree, at every depth, and a shape selected with one of its ancestors moves once. The magnet, the guides and the non-overlap clamp already work on the whole set by one offset, so no arithmetic changed.
- `delete_selection` deletes the same closure in the same history entry, so a container takes its subtree with it and one undo brings it all back.
- The footprint of a Base is its outline plus every shape whose `base_owner` is that Base, at every depth. It feeds the creation placement, the move clamp, the Base resize clamp, the member resize clamp (which now applies to every shape with a Base ancestor, whatever its kind) and the composition commands.
- The composition carries the closure of the selected containers and skips every carried shape as a reference or a target.

## Decision 5: resize scales the children, copy keeps today's reach

A resize scales the **children** of a Base (one factor pair, floored at the minimum of the kind, avatars keep their size and follow by their center) and leaves the deeper descendants in place: the scaling of a subtree is `nested-copy-resize`. The spec states the known limitation — a Crew inside a resized Turf stays where it is — and a test pins it.

A copy copies the selection plus the **direct children** of the selected Bases, exactly as before, so copying a Turf copies the Turf alone. The **cut** is the exception the deletion forces: it puts on the clipboard every shape it is about to delete (the closure), so that a cut never loses what is nested deeper than a direct child. The page runs the cut as "copy, then delete", so it now asks the core for the cut fragment (`cut_text`); the clipboard format does not change. A test pins both reaches so the asymmetry cannot drift silently.

## Decision 6: the paint order carries the tree

A parent is always earlier in the paint order. That is what makes the rule cheap and acyclic. A later change that adds a z-order gesture would have to move a subtree with its container, or recompute the tree; v1 has none, so the invariant holds for now. A hand-edited file with a cycle cannot loop the walk (`base_owner` and `descendants_of` are bounded) and is repaired at the next open.

## Values chosen by the editor

- The recomputation at open is not an undo step and puts nothing in the history; it changes no position, size, kind, text, fill, style, group or paint order.
- A copy of a container is shallower than a cut of the same container (children versus subtree) until `nested-copy-resize`; both are recorded here and pinned by tests.
- Nothing here is shell-dependent: no `HostAdapter` function, no Electron code, no file codec change.
