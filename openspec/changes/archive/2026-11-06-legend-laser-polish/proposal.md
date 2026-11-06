# Proposal

## Why

Two visual defects were found by the owner in the field (issue #131, decisions of 2026-11-04). In the automatic legend, the seven Crew types are drawn with the proportions of the shapes they stand for, so a Crew row is a thin horizontal bar, a thin vertical bar or a round block: a reader takes the shape for the meaning, while the type of a Crew is read from its color (V2, `unfix/02-lire-le-schema.md`). And the pastel rim of a Forum (V7), the only thing that tells the four Forum types apart, is about one pixel wide at legend size and does not read. Separately, the laser pointer is too opaque for a presentation, and its trail looks dirty where the movement crosses itself: the segments are stroked one by one with their own transparency, so every joint and every crossing is painted twice.

## What Changes

- **Legend, Crews**: every Crew row of the legend uses the same miniature, a square with rounded corners filled with the color of its type and drawn with the thick black outline (V2, V3). Only the color tells the types apart. The seven rows, their names, their order and their count do not change.
- **Legend, Forums**: the miniature of a Forum row keeps its shape (a white card with a double outline) but the colored rim is drawn wide enough to read at legend size. The minimum is stated in the spec (a visible band of 3 screen pixels beyond the black line) and the chosen width is recorded in `design.md`. The Forum on the board and in the palette tiles is not changed.
- **Laser pointer, opacity**: the whole pointer drawing becomes 20 % more transparent, that is every opacity is multiplied by 0.8: the dot (also at rest), its aura, the trail and the rings.
- **Laser pointer, trail**: the trail is drawn as one group that is composited once per frame, so the places where segments overlap (the round joints, a movement crossing itself) are never darker than the rest of the trail. The trail keeps its 600 ms life, its taper from 8 to 1 pixels and its fade with age.
- Tests: Playwright and Vitest scenarios for each of the above, named as in the spec. One existing Vitest expectation (`AURA_OPACITY` 0.35, `trailAlpha(0)` 1, `RING_OPACITY_MAX` 0.9) and the legend scenario "A Crew miniature is the Crew drawing" legitimately change with the spec.
- No new gesture, no new control, no new dictionary key, nothing in the document, the file or the Rust crates.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `legend`: the requirement "The legend is drawn from its rows with the figures of the shapes" says that every Crew miniature is a rounded square of its color and that the Forum rim is wide enough to read (new scenarios for both, and for the French names and the count of the Crew rows).
- `laser-pointer`: the requirements "The pointer is a red dot over the drawing area", "The trail follows the pointer" and "A press makes a radar ring" state the opacities multiplied by 0.8, and the trail is one group whose overlaps never darken.

`shape-icons` names no legend shape, so it does not change.

## Impact

- Page: `src/app/board/legend-layer.ts` (the miniature of a Crew row and of a Forum row), `src/app/board/figure.ts` (the width of the rim becomes a parameter, the board keeps 6), `src/app/laser/model.ts` (the opacities), `src/app/laser/LaserPointer.ts` (the trail drawn through one group, and what the readout says of the last frame), `src/app/e2e-hook.ts` (the readout type follows).
- Tests: `src/app/laser/model.test.ts`, `e2e/legend.spec.ts`, `e2e/laser-pointer.spec.ts`.
- Docs: a decision record `docs/decisions/NNNN-legend-laser-polish.md` and its row in the index (written at apply).
- Untouched: the Rust crates, the table of definitions, the `.ttufx` format, the parity fixtures, the export of the legend (it draws the same miniatures, so it follows), the desktop shell.
