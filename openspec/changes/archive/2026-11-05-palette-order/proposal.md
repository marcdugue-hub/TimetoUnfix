# Proposal

## Why

The side palette lists its groups in an order that is not the order the owner works in (Base and Turf, Forums, Crews, Notes, Avatars, Annotations), and the Insert image button sits in the File group of the top bar although it puts something on the board, like the Legend and the Cards buttons that live in the palette. The owner decided (2026-11-04, issue #127) the order he builds a diagram in: Bases and Turfs, then Crews, then Forums, then Avatars, then the annotations, then the facilitation tools, the Insert image button being one of them. A later change (`shapes-core`) adds a Shapes group after them, so the grouping must stay data-driven.

## What Changes

- **The palette groups are reordered**, top to bottom, each separated from the next as today: **Bases and Turfs** (the Base tile and the Turf tile, sub-palettes as today), **Crews**, **Forums**, **Avatars**, **Annotations** (the Maintenance star, the lifecycle badge and the Steady Team: the group already exists and already holds exactly these three tiles, it only moves) and **Facilitation tools** (the former Notes group, renamed: the Post-it, the free Text, the Legend button, the Cards button and the Insert image button, in that order). Nothing else changes in the tiles (shapes, sizes, sub-palettes, tooltips).
- **The Insert image button moves** from the File group of the top bar to the end of the Facilitation tools group. It keeps its pictogram, its tooltip, its accessible name and its action (the host file chooser; drop and paste are untouched). It is a command, like the Legend and the Cards buttons: pressing it arms no tool and it is never shown as pressed. Its test id becomes `palette-import-image`, in line with `palette-legend` and `palette-cards`.
- **The File group holds six commands** (New, Open, Save, Save As, Properties, Export). With one button less the bar fits on one row from 605 pixels instead of 641: the narrow-window scenario moves from 660 to 620 pixels (measured, see `design.md`).
- **The grouping data holds the buttons too**: `paletteGroups.ts` lists, for each group, its families and its commands, so that the Shapes group of `shapes-core` is one more row and no change of `Palette.tsx`.
- **Group names**: the Notes group becomes "Facilitation tools" ("Outils de facilitation"); the group order, the names and the test ids are pinned by a unit test and by e2e tests.

No document field, no format change, no core change, no new `HostAdapter` function (the chooser stays `HostAdapter.pickImages`, the dialog of the shell is untouched).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `icon-toolbar`: the order and the names of the six palette groups, the Facilitation tools group and its three buttons, the Import image button leaves the File group (six commands, new Tab path, new one-row width), the Text tile belongs to the Facilitation tools group.
- `image-import`: the Import image command is a button of the palette, a command that arms no tool.
- `legend`: the Legend button belongs to the Facilitation tools group.
- `unfix-cards`: the Cards button belongs to the Facilitation tools group, followed by the Import image button.
- `investment-stars`: the Annotations group follows the Avatars group and is followed by the Facilitation tools group (it is no longer the last).
- `export`: the Export button follows Properties, it is no longer after Import image.
- `shape-definitions`: the hidden-kinds sentence names the Facilitation tools group and the palette button of the image.
- `i18n`: the names of the six groups, the name of the Facilitation tools group in both languages, the Import image button described as a palette button, the "Notes" family replaced.

`lifecycle-badges` and `teaming-options` name the Annotations group and the tile before theirs; both statements stay true, so they are not touched.

## Impact

- **Page**: `src/app/paletteGroups.ts` (order, `facilitation` group, a `commands` list), `src/app/Palette.tsx` (renders the commands of a group instead of two hard-coded buttons), `src/app/topBar.ts` and `src/app/Toolbar.tsx` (the Import image entry leaves the File list), `src/app/BoardPage.tsx` (the palette receives `onImportImage`), `src/app/ui.css` (nothing expected), `src/i18n/en.ts` and `fr.ts` (`palette.family.facilitation` replaces `palette.family.note`).
- **Rust, shell, file format**: none.
- **Tests**: Vitest (`paletteGroups.test.ts`, `topBar.test.ts`, `i18n.test.ts`), Playwright (`icon-toolbar`, `image-import`, `image-import-more`, `legend`, `unfix-cards`, `export`, `shape-definitions`, `i18n`, `undo-redo` specs and the helper `e2e/helpers/images.ts` for the test id), the desktop specs (`e2e-desktop/image-import.spec.ts`, `e2e-desktop/export.spec.ts`).
- **Touchy**: the top bar and a button that opens the host file chooser; the gate runs with `--desktop`.
- **Docs**: decision record `docs/decisions/NNNN-palette-order.md` written during apply (next free number), with its row in `docs/decisions/README.md`.
