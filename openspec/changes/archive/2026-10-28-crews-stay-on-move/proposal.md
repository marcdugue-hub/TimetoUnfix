# Proposal

## Why

Today a container carries its whole subtree (`nested-containment`): dragging a Crew bar that was drawn over smaller Crews, or a Forum drawn over Crews and Forums, drags all of them. In practice a big Crew or Forum is used as a backdrop that other Crews and Forums merely overlap, and the owner wants to move the backdrop without shaking what lies on it. Issue #110.

## What Changes

- **A Crew or a Forum does not carry the Crews and Forums it holds.** When the shape being moved is a Crew or a Forum, every descendant that is itself a Crew or a Forum stays where it is, and so does everything those descendants hold (an avatar inside a Crew that stays is not carried). Every other descendant moves with it: avatars, free texts, and a Turf or a Base it may hold.
- **A Turf or a Base keeps carrying its whole subtree**, Crews and Forums included, as today.
- **Left-behind shapes are detached at the end of the move.** A Crew or a Forum left behind by a moved Crew or Forum loses its link to it: its parent is recomputed by the existing rule "The parent of a shape is recomputed when a move ends" (the topmost container under its center, or none). The new parent is part of the undo step of the move.
- **A selected shape always moves.** If the Crew and its inner Crew are selected together, both move by the same offset: they are moved explicitly, not carried.
- **One rule for every way of moving a container**: mouse drag, group drag, arrow-key nudge and the alignment commands of the composition palette. The rule is a function of the role of the moved shape and of each descendant, read from the definition table and never from a kind key, and it is written once in the core.
- **Unchanged**: duplicate, Alt-drag duplicate, copy and paste (a copy still carries its whole subtree), and every resize (the member scaling switch of the toolbar already covers it).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `board-interaction`: a Crew or a Forum leaves its inner Crews and Forums in place when it is moved by a drag or by the arrow keys; a Turf and a Base still carry their whole subtree; a selected shape always moves. New requirement for the rule, and the two requirements that said "every shape contained, at every depth" now point to it.
- `shape-lifecycle`: the Crews and Forums left behind by a move get their parent recomputed at the end of the move, as a moved shape does.
- `selection-composition`: an alignment command that moves a Crew or a Forum leaves its inner Crews and Forums in place, and a Crew or a Forum selected with a Crew or a Forum that holds it is a unit of its own.
- `shape-definitions`: the definition of a kind says whether it is a Crew or a Forum for this rule (a property of the role, not a kind key).
- `undo-redo`: the detached parents and the positions are one undo step, for a drag, a nudge and an alignment command.

## Impact

- `crates/board-model/src/definitions.rs`: one new property of `Role`, true for the seven Crews and the ten Forums (design D1); data only, no document field, no format change.
- `crates/board-core/src/membership.rs`: one function that returns the shapes carried by a set of moved shapes, used by `moving_set` and `nudge` in `editor.rs` and by `translate_unit` and the snapshot of `compose` in `editor_compose.rs` (and `carried` in `compose.rs`); `reparent_after_move` and the history entry of a move also cover the left-behind shapes. Duplicate, copy and paste (`closure` in `editor_copy.rs`) and resize (`editor_resize.rs`) are not touched.
- The page needs no change: the deltas already carry positions and parents. Nothing shell-dependent: no `HostAdapter` function, no Electron code, no change to the `.ttufx` codec; the format version stays 1.
- Tests: existing tests that move a Crew or a Forum holding an inner Crew or Forum change with the same intention (the reason goes in the commit message); new tests for each added scenario. Parity fixtures: regenerate only a recorded scenario that legitimately moves a Crew or a Forum with an inner Crew or Forum, and explain the diff in the commit. Desktop suite: the move is a gesture shared by every shape, so `npm run test:desktop` runs at the end of apply (batch rules).
- A decision record `docs/decisions/NNNN-crews-stay-on-move.md` (next free number) at apply time.
