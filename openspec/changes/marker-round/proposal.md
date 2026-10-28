# Proposal

## Why

`base-marker` (decision 0044, issue #81) draws a Base under 96 document units on either side as a ring with a house inside and its name below (B4 in `unfix/17-regles-implicites.md`). It lets the box take any size under the threshold, down to 40 by 40, so a Base shrunk on one side only becomes an oval ring, a ring of any size, and a marker that is 40 by 40 in one document and 80 by 60 in another. A marker is a token: it should always be the same circle. Issue #109.

## What Changes

- **A marker is always 64 by 64 document units, a circle.** When a Base enters marker mode (a width or a height under 96, as today), its box becomes 64 by 64 around its center when the gesture ends: the release of a handle drag, the end of a composition command such as "Same width", and the opening of a file. The "Reduce to marker" button already gives 64 by 64 and is unchanged.
- **The live box of a drag may be an oval.** While a handle is dragged the box follows the pointer as today (down to the minimum of 40 by 40) and the ring is drawn in it; nothing oval is stored. At the release the box snaps to 64 by 64 around the center of the live box.
- **A marker resized again** ends 64 by 64 around its center as long as the pointer keeps the box under 96 on either side; dragged to 96 on both sides it becomes a Base again at the size reached, as today.
- **An older file opens with a normalized marker.** A document that holds a Base under the threshold with another size (40 by 40, 80 by 60) opens with that Base at 64 by 64 around its center, in memory, like the parents of an opened document; the next save writes it. The format version stays 1 and no field is added.
- **One snap, one undo step.** The snap belongs to the gesture that caused it: undo gives the Base the size, the place and the parent it had before the gesture, redo gives the 64 by 64 marker back. An Escape cancels the gesture and the snap with it.
- Unchanged: the threshold (96), the mode read from the box alone, a Base that holds a shape which cannot go below 96, the non-overlap behavior of a marker, the toolbar commands, and the rest of `base-marker`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `base-marker`: the size of a marker is always 64 by 64 and its ring is a circle; the scenarios that gave a marker 40 by 40 or 80 wide now end at 64 by 64; the empty Base shrunk under the threshold, and a marker regrown to 96 on both sides, follow the snap.
- `shape-resize`: a Base that ends a resize in marker mode takes 64 by 64 around the center of its live box, the live box keeps the minimum of 40 by 40, and an Escape snaps nothing; the scenarios whose Base ended at 40 by 40 are rewritten.
- `selection-composition`: a composition command that takes a Base under the threshold ends it as a 64 by 64 marker around the center of the box the command gave.
- `document-file`: a Base under the threshold opens as a 64 by 64 marker around its center, in memory, and is not an undo step.
- `undo-redo`: the snap to 64 by 64 is part of the step of the gesture that caused it.

## Impact

- `crates/board-core/src/editor_resize.rs` (`finish_resize`), `editor_compose.rs` (the end of a size command) and `membership.rs` (`normalize_marker_places`, called by `Editor::open`): the snap of a marker to its size (`MarkerSpec.size`, 64) around the center, recorded in the same history entry as the size, the place and the parent. `crates/board-model/src/definitions.rs` is unchanged: the size is already data of the definition.
- The page draws the ring in the box it is given: the live oval during a drag, a circle at rest. No new field, no new `Delta` member, no change to the toolbar, the i18n dictionaries or the file codec; the format version stays 1.
- Nothing shell-dependent: no `HostAdapter` function, no Electron code, no change to the `.ttufx` codec.
- Tests: existing tests whose Base ended at 40 by 40 or 80 wide (`e2e/base-marker.spec.ts`, `e2e/shape-resize.spec.ts`, `e2e/selection-composition.spec.ts` if it holds one) are edited with the reason in the commit message; new tests for each added scenario; Rust tests in `membership.rs` and `history.rs`. Parity fixtures: no recorded session draws a marker, so none is regenerated.
- A decision record `docs/decisions/NNNN-marker-round.md` (next free number) at apply time.
