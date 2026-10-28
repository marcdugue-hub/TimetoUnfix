# Proposal

## Why

The unFIX diagram annotates a value stream with a numbered dark disc and a small icon that say at which lifecycle stage it is: Initiation, Expedition, Formation, Validation, Stabilization, Acceleration, Crystallization, Expansion, Conservation, Termination (A3 to A5 in `unfix/02-lire-le-schema.md`, section 2 of `unfix/07-annotations-du-schema.md`). The editor has no such annotation: L8 of the layering (people, stars and badges in front) has its avatars and, since `investment-stars`, its stars, and lacks the badges. Issue #83.

## What Changes

- **One kind, one tile, a number.** The lifecycle badge is one row of the table of definitions, `lifecycleBadge`, whose instances carry a **number** (an integer of 1 or more, a new optional field of the shape). One tile joins the **Annotations** group, after the Maintenance star. The number is not limited to 10.
- **An automatic number.** A new badge takes **the largest number present in the document plus 1** (1 when there is none). Nothing is stored to remember it: deleting the last badge frees its number, deleting one in the middle renumbers nothing, and a pasted or duplicated badge keeps its number.
- **A badge toolbar** (the pattern of the Base and star toolbars: above the badge, 12 screen pixels of gap, kept inside the board) holds a minus button, a typed number and a plus button. Each change of the number is one undo step, and the badge keeps its id, position, size and parent.
- **A look read from the number.** A dark disc, a white number and a small round icon touching its edge (A3). For 1 to 10 the colour and the icon are those of the stage: observed colours for 1, 2, 3, 4, 7 and 8 (A4), editor choices of the same family for 5, 6, 9 and 10, and the icons of the ten cards (A5). Above 10, a neutral dark disc `#333333` with the number and no icon. The tooltip reads "Lifecycle stage N: <name>" for 1 to 10 and "Stage N" above, in the language of the interface.
- **Small, round, free.** A badge is created at 28 by 28 document units, resizes keeping its ratio (minimum 16 by 16), sits in the layer of the avatars and the stars, and is **contained like an avatar** by the topmost container under its center (a badge dropped on a Turf or a Crew follows it, A5), placed freely, several allowed. A badge adds nothing to the footprint of a Base.
- **Save and open keep the number.** `document.json` gains one optional field, `number`, written only for a badge; the format version stays 1.
- **Names in both languages**, with the ten stage names of the cards.
- **Ten pictograms** from the open-license sets for the badges, with their sources in `assets/pictos/README.md`.

## Capabilities

### New Capabilities

- `lifecycle-badges`: the badge kind and its number, the automatic number, the look by stage, the Annotations tile, the badge toolbar and its number change, the square resize, the containment and free placement, the footprint rule, copy and paste, undo and redo.

### Modified Capabilities

- `shape-definitions`: 37 kinds, 27 in the palette; a badge row (contained, contains nothing, square box, no footprint); the drawing and the default size of a badge; the square is no longer the stars' alone.
- `unfix-shapes`: the layer rank of the badges is the one of the avatars and the stars (80); the rank 90 stays reserved.
- `icon-toolbar`: the Annotations group holds two tiles (27 tiles), and the badge tile shows the badge pictogram.
- `shape-lifecycle`: a badge takes its place in the paint order, its parent at creation and at the end of a move.
- `i18n`: the stage names, the tooltip of a badge, the badge toolbar and its tile in fr and en.
- `document-file`: the badges travel in the file with their number.

## Impact

- `crates/board-model`: a row `lifecycleBadge`, an optional `number` field on `Shape` (written only when set), the stage table (icon key and colour for 1 to 10) as data, and the table tests that count 37 kinds.
- `crates/board-core`: the commands to create a badge with the next number and to set its number (`editor_base.rs` pattern), the number kept by copy, paste and duplicate in `editor_copy.rs`, and the existing `keep_square` and `footprint` flags reused with no new rule.
- `crates/board-wasm`: the new input; `src/core-pkg` is regenerated, not committed.
- `crates/board-file`: the optional `number` field of a shape travels through the codec as every optional field does.
- `src/app/board/figure.ts`, `scene.ts` (the disc, the number, the icon), `src/app/paletteGroups.ts` and `Palette.tsx` (a second tile), a new `src/app/BadgeToolbar.tsx`, `src/app/board/gateway.ts` (two commands, one session), `src/i18n/en.ts` and `fr.ts`, `assets/pictos/` and `assets/pictos/README.md`.
- Nothing shell-dependent: no `HostAdapter` function, no Electron code. The shell only moves bytes.
- Tests: a new `e2e/lifecycle-badges.spec.ts` and additions to `shape-definitions`, `unfix-shapes`, `icon-toolbar`, `shape-lifecycle`, `i18n` and `document-file`; Rust tests in `definitions.rs` and `editor_*` tests; Vitest for the stage table and `paletteGroups`. No parity fixture changes expected: no recorded session draws a badge.
- A decision record in `docs/decisions/` (next free number) and its row in `docs/decisions/README.md` at apply time.
- Depends on the merged `investment-stars` (same group, same toolbar pattern, same flags).
