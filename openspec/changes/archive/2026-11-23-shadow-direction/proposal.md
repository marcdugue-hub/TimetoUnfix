# Proposal: shadow-direction

## Why

`image-shadow-rotation` (issue #140) gave every element one fixed shadow but kept the Post-it's offset, 0 across and 3 down in document units. That puts the light straight above, while the brief of #140 said "the light stays at the top left" (decision 0071, "To check by the owner"). On 2026-11-22 the owner decided that the shadow falls down and to the right (issue #176). The same change cleans up the scenario names that the OpenSpec validator kept when their text changed. Several of them now say the opposite of their THEN lines (for example "A star casts no shadow and does not rotate" for a star that casts the shadow), and every test that reuses such a name misleads its reader.

## What Changes

- The one shadow of the board moves from 0 across and 3 down to an offset of **4 document units to the right and 4 down**. Blur 5 and black at 15 % do not change. The value still lives in one constant, so the board, the SVG export and the PNG export all read it. The shadow still does not turn with the element: on a turned element it stays down and to the right on the screen.
- The export box keeps holding the whole shadow on every side, the side of the horizontal offset included. The shared filter region keeps every visible part of the shadow, on the board and in the exported files.
- The fluidity budget of `shape-shadows` (8 ms p95 move handling) is measured again with the new offset.
- The scenarios that read the offset change. "The shadow is black at 15 % and offset downwards" becomes "The shadow is black at 15 % and offset down and to the right". "The shadow of a turned Post-it falls downwards" becomes "... falls down and to the right". New scenarios check the direction on a Base outline, a Crew, a Post-it, an image and a turned element, on the board and in a PNG export.
- **Spec cleanup**: a script listed every scenario whose name contradicts its THEN lines (design D6). Each one is renamed through a REMOVED + ADDED requirement, as `colors-palette` did. The validator refuses a renamed scenario inside a MODIFIED requirement, and it refuses the same requirement name in both REMOVED and ADDED, so each affected requirement gets a new name. The requirements that quote a renamed requirement are MODIFIED to quote its new name. No behavior changes in this part: only names change, plus the stale "(the scenario keeps its name, ...)" notes, which are removed. The tests are renamed to match.
- No document format change and no new setting. No user gesture is added, so the history is unchanged.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `shape-shadows`: the offset becomes 4 to the right and 4 down. The requirements "Every element casts the same soft shadow" and "The shadow does not turn with the element" are replaced under new names, with the renamed scenarios and new direction scenarios. "One filter draws every shadow, in document units" changes its direction wording. Two requirements are updated to quote the new names.
- `export`: "Every shadow of the board is in the file" checks the new direction in a PNG and in the shadow definition of an SVG. "The Export button opens the Export dialog" is replaced under a new name, because its first scenario name contradicts its text.
- `connectors`: "A selected connector shows a handle on each end" is replaced under a new name ("A connector opens no text" opens the label). One requirement is updated for the quoted name.
- `icon-toolbar`: "The palette is a side panel of tiles grouped by family" ("five groups" for seven), "The top bar holds a File group and a Display group" ("The Display group is one button" for two buttons) and "The grid and the magnet are two switches in the settings panel" ("six switches" for seven) are replaced under new names. Two requirements are updated for the quoted names.
- `presentation`: one requirement is updated to quote the new name of the top bar requirement of `icon-toolbar`.
- `investment-stars`, `lifecycle-badges`, `teaming-options`: the requirement of the kinds is replaced under a new name ("... casts no shadow and does not rotate" for a kind that casts the shadow).
- `legend`: "The legend is drawn from its rows with the figures of the shapes" and "The legend is part of the export" are replaced under new names (the legend casts the shadow under its card).
- `shape-definitions`: "Every kind has a definition" is replaced under a new name. Five of its scenario names contradict their text (the count of kinds, the image and the card that cast the shadow and rotate, the definitions that cast the shadow, the definitions that rotate). One requirement is updated for the quoted name.
- `unfix-cards`: "A card is an image with a banner" is replaced under a new name ("A card has no rotation handle and no shadow"). One requirement is updated for the quoted name.
- `unfix-shapes`: "Layer ranks follow the layering of the norm" is replaced under a new name ("A Post-it created later stays behind a free text" for a Post-it that the user sends behind).

`image-import` and `stacking-order`, named in the brief, hold no contradicting name. The image scenario is in `shape-definitions` and the Post-it scenario is in `unfix-shapes` (design D6).

## Impact

- Code: the shadow constant and its comments in `src/app/board/shadow.ts`; the shadow extent of the export box in `src/app/export/box.ts`; possibly the filter region in `src/app/board/scene.ts` (design D3 keeps it as it is).
- Tests: `src/app/board/shadow.test.ts`, `src/app/export/box.test.ts`, `e2e/shape-shadows.spec.ts` and `e2e/export-more.spec.ts` change with the offset. Renames only in `e2e/connectors.spec.ts`, `e2e/export.spec.ts`, `e2e/icon-toolbar.spec.ts`, `e2e/investment-stars.spec.ts`, `e2e/legend.spec.ts`, `e2e/lifecycle-badges.spec.ts`, `e2e/shape-definitions.spec.ts`, `e2e/image-import-more.spec.ts`, `e2e/teaming-options.spec.ts`, `e2e/unfix-cards.spec.ts`, `e2e/unfix-shapes.spec.ts` and `src/app/paletteGroups.test.ts`, and in the doc comments that quote those names in `crates/board-core/tests/connector_label.rs`, `crates/board-model/src/definitions.rs`, `crates/board-model/tests/shape_style.rs`, `crates/board-core/tests/roles.rs` and `src/app/board/legend-layer.ts`.
- Docs: a new decision record (next free number) that supersedes the light-direction point of decision 0071, with its row in `docs/decisions/README.md`.
- No change to the Rust core, the file format, the parity fixtures, the desktop shell or the `HostAdapter`.
