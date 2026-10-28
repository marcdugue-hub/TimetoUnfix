# Design

## Context

See `proposal.md` for the motivation. Today, in `crates/board-core`:

- `membership::closure(doc, ids)` returns the ids and everything they contain at every depth (`descendants_of`). `Editor::moving_set` (`editor.rs`) is that closure of the selection; the drag (`start_translating`), the arrow-key nudge (`nudge`), the footprints of the non-overlap clamp (`clamp_parts`) and `reparent_after_move` all start from it. A group drag is the same path, since a click on a group selects every shape of its unit.
- The composition commands have three readers of the subtree: `compose::carried` (the shapes that are neither reference nor target because their container is selected), `translate_unit` (moves a unit's shapes with `closure`) and the snapshot at the head of `Editor::compose` (the shapes the command may change, which also serves the undo entry).
- `closure` is also used by the copy, the paste, the duplicate and the Alt-drag duplicate (`editor_copy.rs`), and `descendants_of` by the resize with member scaling (`editor_resize.rs`) and by the Base toolbar. Those stay as they are.
- `Role` (`board-model/src/definitions.rs`) holds `contains`, `contained` and `hit`. The Base, the Turf, the Crews and the Forums share `contains: true`, so no field tells a Crew or a Forum from a Turf: the family of a definition is "pure data: no rule reads it" for the palette.
- `reparent_after_move` recomputes the parent of the moved shapes whose parent did not move; the history entry of a move is built from the snapshot of the moved shapes (`Entry::between`), so a shape that does not move is not in it.
- Shell: nothing here goes through the `HostAdapter`, the preload or Electron.

## Goals / Non-Goals

**Goals:**

- One function in the core says which shapes a set of moved shapes carries, and every move path calls it: drag, group drag, nudge, alignment commands.
- The rule reads the definition of the moved shape and of each descendant, never a kind key (`shape-definitions`).
- The detached Crews and Forums, and their new parent, belong to the undo step of the move.

**Non-Goals:**

- Duplicate, Alt-drag duplicate, copy, paste and cut: a copy still carries its whole subtree.
- Resize and "Same width" and "Same height": members are scaled by the member scaling switch, whatever they are.
- Deletion: deleting a Crew still deletes its subtree.
- Any change to the document, the file, the clipboard fragment or the page.

## Decisions

### D1. A property of the role: `peer`

The rule is "a Crew or a Forum does not carry Crews or Forums". Both sides of it are the same class of shape, so one boolean on `Role` is enough: `peer`, true for the seven Crews and the ten Forums, false for the Bases, the Turfs, the avatars, the Post-it and the free text. The shape moved is a `peer` and the descendant is a `peer`: the descendant stays. Spelled in the table (a new constant next to `CONTAINER`, for example `PEER`), not derived from `family`, which no rule reads, and not from a kind key (`shape-definitions`: a new kind is a new row). A future kind of the same class is a row with `peer: true`.

Alternative: derive it from `Family::Crew | Family::Forum`. Rejected: `family` is declared "pure data: no rule reads it" and `layering.rs` enforces that rules read the role.

Alternative: two booleans (`carries_peers`, `is_carried_by_peers`). Rejected: no case needs them apart; the brief states one symmetric rule.

### D2. The carried set is computed from every moved root, by walking down and cutting

A new function in `membership.rs`, for example `carried_by(doc, roots) -> BTreeSet<ShapeId>`, returns the roots that exist and what they carry:

- For each root `r`, walk the descendants of `r` from the top. A child `c` of a walked shape `s` is carried unless `r.role.peer && c.role.peer`, in which case `c` and its whole subtree are cut (not carried, not walked from this root). The cut is by the root, not by `s`: below a Turf that a Forum holds, a Crew still stays, because the root is a Forum (D5).
- The result is the union over all roots. A Base or a Turf root cuts nothing, so its Crews, Forums and everything they hold are carried, including a Crew that also has an inner Crew.
- Every selected shape is a root, not only the top ones. A Crew `X` and its inner Crew `C` selected together are two roots: `C` is a root so it moves, and what `C` holds is carried by `C` (`C` cuts its own inner Crews).
- If a Base `B` and a Crew `X` it holds are selected, `B` carries `X` and `X`'s inner Crew `C`: the union holds `C`. That is "a Base keeps carrying its whole subtree".

`moving_set` calls it with the selection, and `nudge`, `start_translating`, `clamp_parts` and `reparent_after_move` keep reading the set it gives. `closure` stays for the copy paths. Alternative: add a flag to `closure`. Rejected: the copy and the move would share a function whose default is the one the owner wants only for the second.

### D3. The shapes left behind and their parent

The shapes left behind by a move are the descendants of a moved root that the walk cut and that are not moved themselves (not in the carried set nor selected). Their parent is stale (it is a moved shape) so they are the only unmoved shapes whose parent is recomputed.

- `reparent_after_move` also processes them, with the same rule as the moved shapes (`parent_for` from the paint order and the center): the topmost container drawn below them whose outline holds their center, or none. That can be the moved Crew itself, when it still lies under the center after a short move: that is the rule, not an error, and it keeps the link only because the moved Crew is still the topmost container there.
- Their position does not change. What they hold is not touched: an avatar inside the inner Crew keeps the inner Crew as parent.
- The history entry of the move is built from the snapshot of the moved shapes. The left-behind shapes join the snapshot with an offset of zero, so that `Entry::between` records their parent before and after. Undo gives the former parent back, redo the new one, in the same step. Alternative: a second entry. Rejected: one gesture is one undo step.
- A move that changes nothing (all offsets zero after the clamp) still records nothing, as today, and so detaches nothing.
- Escape during a drag restores the document as before; nothing is detached before the release.

### D4. Selected shapes always move

The root set is the whole selection, so a selected Crew inside a selected Crew gets the offset of the drag as a moved shape and the left-behind set excludes it. The parent link between the two is kept: the moved inner Crew's parent moved with it (the existing "A shape moved with its parent keeps its parent"), only the unselected inner Crews are detached.

### D5. A Turf held by a Forum or a Crew

A Turf can be the child of a Forum (`shape-lifecycle`, "A Turf created inside a Base with nothing drawn below it is contained by it" and the Forum scenario). The rule applies to the descendants of the moved root, whatever the depth: moving a Forum carries the Turf it holds and the avatars on it, and leaves the Crews and Forums that are anywhere below it, including the ones held by that Turf. This is the simplest reading of "every descendant that is itself a Crew or a Forum stays". Those Crews are detached the same way (D3).

### D6. Composition commands

- `compose::carried` becomes the carried set of D2 for the selection: a shape that a selected container does not carry (an inner Crew under a selected Crew) is a unit of its own, so it may be the reference or a target, and is aligned on the reference. A shape carried through a Base stays carried.
- `translate_unit` and the snapshot of `compose` use the carried set of the unit's shapes. The left-behind shapes of a command are detached like those of a drag, in the same history entry (D3); the moved shapes of a command do not get their parent recomputed, as today.
- "Same width" and "Same height" resize the shapes and scale their members with the existing switch; the snapshot of such a command still reads `descendants_of` through the part of the code that handles the sizes. The carried set of D2 is for the moves only. In the spec, the exception "a Crew or a Forum selected with a Crew or a Forum that holds it is a unit of its own" is written for the alignment commands only.

### D7. The Post-it of the brief is a free text

The brief says a Crew bar "holds an avatar, a Post-it and an inner Crew". A Post-it is the only kind that cannot be contained (`shape-definitions`: it never has a parent) so no Crew carries it. The scenarios use a free text, the other kind that a Crew carries besides the avatars, and a scenario states that a Post-it lying on a Crew bar does not move with it (already true, and kept).

### D8. Alignment guides, grid and non-overlap

They work on the moved set: the box that snaps, the guides and the footprints follow the new moving set, so the left-behind shapes are references like any unmoved shape and the box of a moved Crew no longer includes what stays. No change to those capabilities.

## Risks / Trade-offs

- [A user who relied on moving a Forum with the Crews on it] → That is the point of the change; selecting them all with a rectangle still moves them together (D4). The behavior is in the help dialog only if it lists the drag; check at apply.
- [The detached Crew keeps the moved Crew as parent when it still lies under its center] → That is the existing recompute rule; it is covered by a scenario ("the parent is the moved Crew when it still covers the center") so that the behavior is explicit.
- [A shape that is moved by the clamp of the non-overlap rule] → The clamp reads the moved set, which now excludes the left-behind shapes; the footprint of a Base counts Crews that stay in the Base and the Crew that leaves with a drag stops at contact as before.
- [Existing tests that move a Crew with an inner Crew] → Edited with the same intention, listed at apply (grep the e2e specs, `crates/board-core/tests/` and the parity fixtures); a fixture is regenerated only if a recorded session moves such a Crew.
- [`peer` is a new field of `Role`, serialized to the page] → The generated TypeScript type grows by a field that the page ignores; the layering tests stay green because no rule reads a kind key.

## Migration Plan

None: no document field, no format change. An older file opens and behaves under the new rule at once. Rollback is the revert of the commit.
