# Proposal

## Why

When the Base non-overlap rule is on, a Base created over another one, or a pasted or duplicated group that holds a Base, is pushed away from the middle of the footprint it would overlap, along the line from that middle to the click. The result is hard to read: the new Base lands above, below or to the left of the Base it avoided, at a height nobody asked for, and when the push cannot settle (two Bases close enough that pushing away from one pushes into the other) the Base jumps to the right of everything at the height of the click. Users place Bases in rows, so the only predictable place is beside the Bases it would cover, on their top line. Issue #70, seventh change of the UI batch 2026-10-26; it builds on the merged `palette-reorg` (the single Base tile) for its tests only.

## What Changes

- **A created Base that would overlap the footprint of another Base is placed to the right of the Bases it would overlap**, with its top edge aligned on the top edge of the footprint of the first Base it would overlap (read in paint order), and a gap of 16 document units (the existing `PADDING` constant; it stays a constant of the core, not a setting).
- **If that place would overlap another Base, it moves further right along the same top line**, to the first place whose footprint is at least the gap away from every Base. The old push along the line to the click and its "right of everything at the height of the click" fallback are removed.
- **A pasted or duplicated group that holds a Base moves the same way, as one rigid body**: the top edge of the group is aligned on the top edge of the first Base footprint it would overlap, and the whole group moves right together until it is free. The 24-unit duplicate offset and the paste anchor still apply first.
- **The rule keeps its conditions**: it applies only while the Base non-overlap rule is on (off, the Base lands at the click and a copy stays where the offset or the anchor puts it), only to Bases (a Crew, a Turf, a Forum, a Post-it or a free text is always created at the click), the footprint of an existing Base includes its descendants and their overhangs (`unfix/17-regles-implicites.md`, B2), the magnet and the guides never override the place found, and no existing shape moves.
- **The new Base stays a creation**: one undo step, selected after creation, and redo gives back the recorded place without searching again.
- **The tests of the old push change with the same intention**, and only the parity scenarios whose recorded session creates or pastes a Base over another are regenerated, with the diff explained in the commit.
- **No document field, no file format change, no new setting, no shell dependency.** Nothing goes through the `HostAdapter`.

## Capabilities

### New Capabilities

None: the placement rule already exists and only its result changes.

### Modified Capabilities

- `base-non-overlap`: the requirement "A created Base is placed beside the Bases it would overlap" — the place is now to the right of the Bases it would overlap, on the top line of the first one, with the 16-unit gap, further right until free; the push along the line to the center and the fallback go.
- `clipboard`: "Pasting shapes" — a pasted group that holds a Base is placed the same way as a created Base (top line, gap, further right until free); the duplicate and paste scenarios keep their intention.
- `shape-lifecycle`: "Creating a shape with an armed tool" — a Base whose place the non-overlap rule changes is still a creation: one undo step, selected, and redo gives the recorded place back.

## Impact

- `crates/board-core/src/placement.rs`: `place` searches along the top line to the right instead of pushing along a ray; `MAX_ROUNDS`, `PRECISION`, `FIRST_STEP`, `MAX_DOUBLINGS`, `push_clear` and `fallback` go; `PADDING` stays. `Footprint` keeps its parts and its blocking test.
- `crates/board-core/src/editor_lifecycle.rs` (creation) and `crates/board-core/src/editor_copy.rs` (paste and duplicate) keep their calls: they already hand the rule the polygons of the new shape or of the group and the footprints of the existing Bases.
- No change in `board-model`, `board-file`, `board-wasm`, `electron/`, `src/` or the dictionaries: the place is computed in the core and recorded in the undo step.
- Tests: `crates/board-core/tests/placement.rs` (the pure rule and the creation), `crates/board-core/src/editor_tests.rs`, `e2e/base-non-overlap.spec.ts`, `e2e/clipboard.spec.ts`, `e2e/shape-lifecycle.spec.ts`, and the parity fixtures whose session creates or pastes a Base over another (`creation-and-deletion`, possibly `unfix-shapes`).
- A decision record in `docs/decisions/` (next free number, 0033) at apply time.
