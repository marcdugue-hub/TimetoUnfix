# Proposal

## Why

Today only a Base carries members: a Crew, a Forum or an avatar has the Base for parent, and everything else is free. So an avatar dropped on a Crew does not follow the Crew when it moves, a Turf never gathers the Crews drawn on it, and a free text never follows anything. The model the user draws is nested — a Base holds a Turf, a Turf holds Crews, a Crew holds avatars and a sentence — and the editor SHALL behave that way: what is drawn inside a shape follows it. Issue #65.

## What Changes

- **Containers are data, not a special case.** The definition of a kind says whether it contains the shapes drawn inside it — the four Bases, the Turf, the seven Crews and the ten Forums — and whether it can be contained — every kind except the Post-it, which stays an annotation layer that follows nobody. Avatar, free text and the kinds later changes add (stars, badges, teaming circles, Base markers, images) are contained by a row of the table, with no rule change. A container is itself contained: a Crew in a Turf in a Base.
- **The parent of a shape is the topmost container drawn below it** (earlier in the paint order) whose outline contains its center, never the shape itself nor one of its descendants. An avatar at the intersection of two Crews follows only the one that is higher in the stack under its center; moving the other does not move it. Because a Forum is drawn behind a Turf, a Forum can only be in a Base; a Crew can be in a Turf, a Forum or a Base.
- **When the parent is computed:** at creation, when a gesture that moves shapes ends (the drop), on paste and duplicate, and when a document is opened. Not during a resize, and not for the descendants of a container that moves with them. Opening recomputes the parents once, in memory, from bottom to top of the paint order; the file is rewritten only at the next save and the format version stays 1, since `parent` is already a field of the file.
- **A move carries the whole subtree**, at every depth, and a shape selected together with one of its ancestors moves once, carried by the ancestor. A shape dragged alone changes its position and, at the drop, its parent, never its ancestors.
- **The footprint of a Base is now its outline plus all its descendants**, at every depth, so the non-overlap rule stops a Base at contact with a Crew nested in another Base's Turf. The member clamp of a resize keeps its meaning for the shapes that have a Base ancestor; the "a member dragged alone stops at contact" behavior stays.
- **Deleting a container deletes its whole subtree**, as deleting a Base deletes its members today, as one undo step.
- **Out of this change:** the copy, paste, duplicate and cut of a subtree, and the scaling of a subtree on a resize (`nested-copy-resize`). Until it lands, a copy of a container copies what it copies today, and a resize scales the children of a Base and leaves what those children contain. The cut is the exception the deletion forces: it puts on the clipboard every shape it deletes, so that a cut never loses what is nested deeper than a direct child.
- Selection, groups, hit testing and the paint order are unchanged. The pure rules (parent, subtree, footprint) live in `board-core` with `cargo test`; the page draws and relays.

## Capabilities

### New Capabilities

None: the change extends the model every capability already shares, and adds no capability of its own.

### Modified Capabilities

- `shape-definitions`: the three roles become three independent properties of a definition — contains, can be contained, hit area — and the Post-it is the only kind that is neither; the Turf is no longer free.
- `shape-lifecycle`: the parent of a created shape is the topmost container below it, at any depth; a shape reparents at the drop of a move; deleting a container deletes its whole subtree.
- `board-interaction`: a moved container carries its whole subtree at every depth, and a shape selected with an ancestor moves once.
- `base-non-overlap`: the footprint of a Base is its outline plus all its descendants, and the member resize clamp applies to every shape that has a Base ancestor.
- `shape-resize`: the shapes scaled with a Base are its children (deeper descendants stay put until `nested-copy-resize`).
- `document-file`: opening a document recomputes the parents in memory, from bottom to top of the paint order, without touching the file or the history.
- `avatars`: an avatar belongs to the topmost container under its center — a Crew or a Forum, not only a Base — and follows it.
- `free-text`: a free text is contained by the topmost container under its center and follows it, instead of having no parent.
- `clipboard`: a duplicated or pasted shape with no parent among the copies takes the parent its place gives, at any container; a copy still carries what it carries today, and a cut carries every shape it deletes.
- `post-it`: the Post-it is the only kind that is neither a container nor contained.
- `unfix-shapes`: a Crew and a Forum are containers as well as contained shapes, so the avatars and the text drawn on them follow them.
- `selection-composition`: a container selected with a shape it contains, at any depth, carries that shape instead of moving or resizing it alone.
- `undo-redo`: a move that changed parents is one step, with the former parents restored by undo and the new ones by redo, and a deletion of a subtree comes back whole in one step.

## Impact

- `crates/board-model/src/definitions.rs`: `Role` becomes three independent properties (contains, can be contained, hit area), one row per kind; the table tests follow.
- `crates/board-core/src/membership.rs`: the tree — descendants, ancestors, the Base a shape belongs to, the parent of a shape — as pure functions with `cargo test`.
- `crates/board-core/src/editor.rs`, `editor_lifecycle.rs`, `editor_resize.rs`, `editor_copy.rs`, `editor_compose.rs`, `compose.rs`, `placement.rs`: the moving set walks the subtree, the drop recomputes the parents, the footprints and the clamps walk the descendants, deletion removes the subtree, and the composition carries what a container contains.
- `crates/board-model/src/lib.rs`: no change to the document: `parent` already exists and keeps its meaning; the format version stays 1.
- `crates/board-core/src/editor.rs` (`Editor::open`): the parents are recomputed once when a document is opened, beside the group normalization that already runs there.
- `src/app/board/gateway.ts`, `src/app/BaseToolbar.tsx`: the places that read the role of a definition read its new properties, and the Base toolbar lists the Base types by their family; the page keeps drawing and relaying, and the `HostAdapter` is untouched (nothing here is shell-dependent).
- Tests: a new `e2e/nested-containment.spec.ts` for the nested scenarios, and the free text, avatars, shape-lifecycle, board-interaction, base-non-overlap, shape-resize, document-file and undo-redo specs extended or corrected where the model replaces their behavior. Rust tests for the parent rule, the subtree and the footprint. Parity fixtures are regenerated only for the recorded scenarios that legitimately change (members now follow Crews), and the diff is explained in the commit.
- A decision record in `docs/decisions/` (next free number, 0028) at apply time.
