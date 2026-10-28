# 0046 — Crews and Forums stay in place when a Crew or a Forum moves

- **Date**: 2026-10-28
- **Status**: Accepted pending the owner's review
- **Change**: `crews-stay-on-move` (issue #110), follow-up of `nested-containment`
- **Builds on** 0044 (the role read by every rule), `nested-containment` (a container carries its subtree)

## Context

A container carried its whole subtree. In practice a big Crew bar or Forum is a backdrop that
smaller Crews and Forums only overlap, and dragging the backdrop dragged everything on it. The
owner wants the backdrop to move alone, with what it holds that is not a Crew or a Forum.

## Decisions

1. **A property of the role, `peer`.** True for the seven Crews and the ten Forums, false for the
   Bases, the Turfs, the avatars, the Post-it and the free text. The rule "a Crew or a Forum does
   not carry Crews or Forums" reads it on the moved shape and on each descendant, never a kind
   key, so a new kind of the class is a new row (`shape-definitions`). It is not derived from
   `family`, which no rule reads. It is data of the table: no document field, format version 1.
2. **One function, `membership::carried_by(doc, roots)`.** Every selected shape is a root and always
   moves. For each root it walks the descendants from the top and, when the root is a peer, cuts
   every peer it meets together with its whole subtree (what an inner Crew holds stays with it).
   The cut is by the root at any depth: below a Turf held by a Forum a Crew still stays. The
   result is the union over every root, so a Crew selected with its inner Crew moves both, and a
   Base selected with a Crew carries the Crew's inner Crew (the Base cuts nothing). `closure`
   stays for copy, paste, cut, duplicate, Alt-drag and delete.
3. **The left-behind shapes join the step of the move.** `left_behind(doc, roots)` is the tops of
   the cut subtrees that no root carries. `Translating` keeps their snapshot apart (`stay`), so
   they never enter the box that the magnet and the guides snap, and `reparent_after_move`
   recomputes their parent like a moved shape's (the topmost container drawn below their center,
   possibly the moved Crew again, or none). Their positions do not change. The history entry is
   built from the moved shapes plus these ones, so one `Modify` holds the new parent and undo and
   redo need no new `Op`. A drag that ends with a zero offset detaches nothing and records
   nothing; Escape restores the document before any parent changes.
4. **Alignment commands read the same rule.** `compose::carried` is built from `carried_descendants`,
   so an inner Crew selected with its Crew is a unit of its own (aligned, possibly the reference);
   `translate_unit` and the move branch of `apply_target` use the carried set. After the command,
   the Crews left in place by a root that actually moved are detached in the same entry (they are
   already in its snapshot). The sizes commands keep `descendants_of`: the member scaling switch
   covers a resize.
5. **A Post-it is not carried, by construction.** It never has a parent, so no Crew carries it. The
   scenarios of the brief that name a Post-it on a Crew use a free text for what moves, and keep a
   scenario that a Post-it lying on a bar does not move.
6. **The drag of a duplicate keeps the whole subtree** (`start_translating_copies`): a copy of a
   Crew carries a copy of its inner Crew.

## Consequences

- Moving a Crew or a Forum over smaller Crews no longer drags them; selecting them all with a
  rectangle still moves them together.
- Existing tests: none needed a change in expectations (see the commit message).
