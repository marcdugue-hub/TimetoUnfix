# Proposal

## Why

The unFIX diagram annotates a Crew with 8-point stars that say which investment horizon it works on: Maintenance, Improvement, Extension, Disruption (A1 and A2 in `unfix/02-lire-le-schema.md`, section 1 of `unfix/07-annotations-du-schema.md`). The editor has no such annotation: L8 of the layering (people, stars and badges in front) has only its first third, the avatars. Issue #82.

## What Changes

- **Four kinds, one tile.** The four horizons are four rows of the table of definitions, `starMaintenance` (M, `#c20606`), `starImprovement` (I, `#c29506`), `starExtension` (E, `#1cc206`) and `starDisruption` (D, `#0633c2`), each an 8-point star with a white letter and a black outline (A1). The letters are fixed whatever the language (the kit writes A on the green star, the French library an A on the gold one: color and rank are the stable marker). A new last palette group, **Annotations**, holds one tile, which creates a Maintenance star.
- **A star toolbar** (the pattern of the Base toolbar: above the star, 12 screen pixels of gap, kept inside the board) holds four type buttons that change the kind **in place** (same id, position, size, parent): one undo step.
- **Small, square, free.** A star is created at 28 by 28 document units, resizes keeping the square (minimum 16 by 16), sits in the layer of the avatars just above the Crews, and is **contained like an avatar** by the topmost container under its center, so a star dropped on a Crew bar follows it. No automatic arrangement, several stars per Crew, hit on its whole box, no text, no shadow, no rotation. A star adds nothing to the footprint of a Base.
- **Copy, paste, duplicate, save and open keep everything.** The kind key is the only thing written: no new field, the format version stays 1.
- **Names in both languages**, the group name included.
- **A star pictogram** from the open-license sets for the tile and the four buttons, with its source recorded in `assets/pictos/README.md`.

## Capabilities

### New Capabilities

- `investment-stars`: the four star kinds, the Annotations tile, the star toolbar and its in-place type change, the square resize, the containment and free placement, the footprint rule, copy and paste, undo and redo.

### Modified Capabilities

- `shape-definitions`: 36 kinds, 26 in the palette; a star row (contained, contains nothing, square box, no footprint); the drawing and the default size of a star.
- `unfix-shapes`: the layer rank of the stars is the one of the avatars (80); the rank 90 stays reserved for the badges.
- `icon-toolbar`: the sixth palette group Annotations and its tile (26 tiles); the Annotations tile has no disc.
- `shape-lifecycle`: a star takes its place in the paint order, its parent at creation and at the end of a move.
- `base-non-overlap`: a star adds nothing to the footprint of its Base.
- `i18n`: the names of the stars, the Annotations group and the star toolbar in fr and en.
- `document-file`: the stars travel in the file as kind keys only.

## Impact

- `crates/board-model/src/definitions.rs`: four star rows, a `Star8` primitive (or an equivalent figure), a `Family::Annotation`, a `keep_square` flag on the resize part, a `footprint` flag on the role, and the table tests that count 36 kinds.
- `crates/board-core`: the square clamp in `resize.rs` and `editor_resize.rs`, the footprint skip in `membership.rs`, the command `set_star_kind` in `editor_base.rs` (the Base and Turf pattern), the size commands of `editor_compose.rs` that leave a star as they leave an avatar.
- `crates/board-wasm`: the new input and its type; `src/core-pkg` is regenerated, not committed.
- `src/app/board/figure.ts`, `scene.ts` (the 8-point star and its letter), `src/app/Palette.tsx` and `paletteGroups.ts` (the sixth group), a new `src/app/StarToolbar.tsx`, `src/app/board/gateway.ts` (one command, one session), `src/i18n/en.ts` and `fr.ts`, `assets/pictos/` and `assets/pictos/README.md`.
- Nothing shell-dependent: no `HostAdapter` function, no Electron code, no codec change. The shell only moves bytes.
- Tests: a new `e2e/investment-stars.spec.ts` and additions to `shape-definitions`, `unfix-shapes`, `icon-toolbar`, `shape-lifecycle`, `base-non-overlap`, `i18n` and `document-file`; Rust tests in `definitions.rs`, `membership.rs`, `resize.rs`; Vitest for `paletteGroups`. No parity fixture changes expected: no recorded session draws a star.
- A decision record in `docs/decisions/` (next free number) and its row in `docs/decisions/README.md` at apply time.
