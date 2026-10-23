# Proposal

## Why

The kit draws a Base in three sizes, and the PRD says that moving or resizing a Base carries its members (`docs/prd.md`, section 3), yet the editor freezes every Base: `shape-resize` states that "the Base, of every type, SHALL NOT be resizable". The owner reverses that rule (issue #28). A Base is the frame of an organization diagram, and its size is the first thing a user adjusts, so the generic resize mechanism must reach it, with a rule for the members it carries and for the non-overlap default it owns.

## What Changes

- **BREAKING** (rule reversal): every Base, of the four types, becomes resizable through the generic mechanism of `shape-resize`, exactly like the other kinds: eight handles when a Base alone is selected, the same handle size, hit area, cursors, corner over edge, Shift on a corner, Alt about the center, Escape with no undo step, no flip, nothing shown during a drag or an edit. The handles sit on the box of the ellipse, so a Base may become wider than tall or the reverse: there is no circle lock. Minimum size **40 by 40** document units. The house keeps its size and anchor (V5, `unfix/02-lire-le-schema.md`).
- **Members follow the Base**: while a Base is resized, every member of that Base is scaled with the same factors as the Base box, positions relative to the Base box and sizes. Avatars are the exception, since they cannot be resized: they keep their size and only their center follows the scale. No member goes below its own minimum size. The Base and its members are one gesture, hence one undo step, and Escape restores all of them.
- **A third toolbar switch**, next to the two rule switches and in the same style: "Scale members with the Base". It is a **document setting**, on by default, saved in the file, not an undo step, with its own icon in two states, `aria-checked`, and a name in French and English. When it is off, resizing a Base neither moves nor resizes its members. A file written before the setting opens with it on, as for `member_non_overlap`.
- **Base non-overlap learns the resize**: while the Base non-overlap setting is on, resizing a Base stops at exact contact with the footprint of another Base (outline plus all members, including overhang), with no message and no sliding, and follows the pointer again when it moves back. The footprint is the one after the members are scaled. Contact is exact in document coordinates at every zoom. With the setting off, the resize is free.
- Specs updated: `shape-resize` (the Base is resizable, minimum 40, members scaled, the setting), `base-non-overlap` (the resize stops at contact), `icon-toolbar` (a third switch), `document-file` (the setting round trips), `undo-redo` (one gesture, cancel, not a step), `shape-definitions` (the Base definition carries the resize part and stays an ellipse).

## Capabilities

### New Capabilities

_None._ The behavior belongs to capabilities that already exist.

### Modified Capabilities

- `shape-resize`: the Base of every type becomes resizable with a minimum of 40 by 40 and no circle lock; a new requirement scales the members of a resized Base, with avatars keeping their size and the member minimum respected; a new requirement makes the member scaling a document setting, on by default.
- `base-non-overlap`: a new requirement stops a Base being resized at exact contact with another Base's footprint, computed after the members are scaled, while the Base non-overlap setting is on.
- `icon-toolbar`: the toolbar holds a third switch for the member scaling, with its own icon in two states, name, tooltip and `aria-checked`; the counts and the "two switches" statements move to three.
- `document-file`: a new requirement states that the document settings are written in the file; the member scaling survives a save and an open, and a file without it opens with it on.
- `undo-redo`: a Base resize with its members is explicitly one undo step, a canceled one restores the Base and its members and adds no step, and the third switch is not a step.
- `shape-definitions`: the Base definition carries the resize part (minimum 40 by 40) and its primitive stays an ellipse placed in its box, so the box can take any aspect ratio.

## Impact

- `crates/board-model/src/definitions.rs`: the `base` row gains `resize: Some(MIN_SIZE)`; `crates/board-model/src/lib.rs` gains the `scale_members` setting (`scaleMembers` in the file, on when missing).
- `crates/board-core/src/resize.rs`: the pure scaling arithmetic (factors from the Base box, position relative to the box, member minimum, avatar fixed size) with its unit tests.
- `crates/board-core/src/editor_resize.rs`: the Base resize applies the scaling to every member, builds the footprint clamp after scaling, and records one entry; `crates/board-core/src/geometry.rs`: a resize clamp that follows a whole footprint (several polygons), generalizing the existing member clamp, with unit tests.
- `crates/board-core/src/input.rs`, `crates/board-core/src/delta.rs`, `crates/board-core/src/editor.rs`: the `setScaleMembers` input, the `scaleMembers` delta field, the gesture wiring.
- `src/app/board/gateway.ts`, `src/app/BoardPage.tsx`, `src/app/Toolbar.tsx`: the switch and its state; `src/i18n/en.ts`, `src/i18n/fr.ts`: its name and tooltip.
- `assets/pictos/` and `src/app/icons/keys.ts`: two pictograms for the switch (`ui-scale-members-on`, `ui-scale-members-off`), with their rows in `assets/pictos/README.md`.
- Tests: `e2e/shape-resize.spec.ts`, `e2e/base-non-overlap.spec.ts`, `e2e/icon-toolbar.spec.ts`, `e2e/document-file.spec.ts`, `e2e/undo-redo.spec.ts`, `e2e/shape-definitions.spec.ts`, plus Rust unit tests and a parity fixture only where a recorded scenario legitimately changes.
- Docs: `docs/prd.md` and `docs/open-questions.md` entries that still say the Base is not resizable, and the answered member-scaling question; a short decision record.
- No change to the `HostAdapter`, the Electron shell, the file format version, or the palette.
