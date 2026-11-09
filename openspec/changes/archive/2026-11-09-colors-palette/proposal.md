# Proposal

## Why

The twelve colors of the text color picker and of the disc behind a pictogram (`ICON_COLORS`) are so dark and so muted that the user can hardly tell them apart. The owner validated a new palette on 2026-11-04 (issue #138): twelve hues in a strong and a light tone, plus three neutrals, every strong tone readable on white and on the board and kept away from the Crew fills. It must be one palette, shared by every control that chooses a color now (text, disc) and later (stroke and fill of free shapes, connectors), so it is replaced now, before those controls are built on the old one.

## What Changes

- **One shared palette**: three neutrals (Black `#000000`, Grey `#6b6b6b`, White `#ffffff`) and twelve hues (Red, Orange, Ochre, Olive, Green, Emerald, Turquoise, Blue, Indigo, Violet, Magenta, Pink), each with a strong tone (text, stroke, connector, disc) and a light tone (fill), with the exact values of the owner's table. It replaces the twelve colors of `ICON_COLORS`.
- **The pickers show fifteen swatches**: the three neutrals then the twelve strong tones, five columns by three rows, in the order of the table, for the disc color (shape toolbar, Base toolbar) and the text color (after the Automatic swatch, on a row of its own). **BREAKING for tests only**: the swatch test ids (`color-<hex>`) follow the new hexes, and the swatch names change.
- **A light block on request**: the shared color sub-menu can show, after the fifteen swatches, the twelve light tones, for the pickers that ask for a fill. No control asks for it yet (the stroke and fill controls of a later change will); it is covered by its own unit test.
- **Three properties guarded by unit tests**: every strong tone reaches at least 5.4:1 on white and 4.8:1 on the board `#f2f2f2`; Indigo and Violet reach 7:1; every strong tone lies at an OKLab distance of at least 0.12 from each Crew fill of the visual norm (V2, `unfix/02-lire-le-schema.md`). A contrast function and an OKLab distance function carry them.
- **Names in both languages** for the fifteen swatches and the twelve light tones ("Light red", "Rouge clair", and so on), each from a key of its own.
- **Existing documents keep their colors**: a color is a hex in the document, so a color of the earlier palette is drawn unchanged and simply shows no pressed swatch. No migration, no file format change, the format version stays 1. The default text color `#1f1f1f`, the six Post-it colors and the Base fills do not change.
- Every scenario of the other specs that used the earlier swatches as an example (Plum `#7a487c`, Brick `#8d4540`, Forest `#236e44`, Light grey `#d0d0d0`) now uses a swatch of the new palette (Violet `#6c3faf`, Red `#bf3a39`, Green `#227901`), or an earlier hex opened from a file where the scenario needs a light disc.
- A decision record (written at apply, next free number) and its row in `docs/decisions/README.md`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `shape-toolbar`: added "The color palette holds three neutrals and twelve hues in a strong and a light tone" (the table, the three unit-tested properties, the light block on request); "The color sub-menu shows the current color and opens the palette" and "The disc color is chosen among twelve swatches" are replaced by "… opens the fifteen swatches" and "The disc color is chosen among fifteen swatches" (five columns by three rows, new test ids, an earlier color is kept and drawn); the example color of the other requirements becomes Violet.
- `text-style`: "The text color is chosen among the twelve swatches and Automatic" renamed to "… fifteen swatches and Automatic" (Automatic on its own row, then the fifteen swatches, no light tone, an earlier color kept); the examples of the font, Post-it fill and vertical alignment requirements use the new swatches.
- `i18n`: "The shape toolbar and the disc colors are named in both languages" replaced by "The shape toolbar and the palette colors are named in both languages" (fifteen names and twelve light names in English and French); "The Base toolbar names are translated" follows the new name.
- `shape-icons`: "The pictogram follows the color of the disc" (the light disc is an earlier `#d0d0d0` opened from a file; every colored swatch gives a white pictogram); the label example uses Red.
- `base-toolbar`: the icon color sub-menu shows the same fifteen swatches; examples use Violet; the fill palette does not offer the fifteen colors.
- `undo-redo`, `document-file`, `clipboard`, `post-it`, `free-text`, `rich-text`, `avatars`, `base-marker`, `shape-definitions`: the example color of their scenarios becomes Violet `#6c3faf`; no behavior changes.

`icon-toolbar` was listed in the brief as expected to change, but none of its requirements names the color palette (its tiles show the default white disc, unchanged), so it gets no delta (design D9).

## Impact

- Page: `src/app/colors.ts` (the palette table replaces `ICON_COLORS`), `src/app/ColorPalette.tsx` (five columns, the Automatic row, the optional light block), `src/app/icons/contrast.ts` (a contrast function and an OKLab distance function beside the relative luminance), `src/i18n/en.ts` and `fr.ts` (new color keys, old ones removed). The toolbars that use `ColorPalette` (`ShapeToolbar.tsx`, `BaseToolbar.tsx`, `PostItToolbar.tsx`, `AvatarToolbar.tsx`, `text/TextToolbar.tsx`) keep their code; `WHITE` keeps its value.
- Rust: none. The core, the model and the codec store any hex and never read the palette; their tests that hold `#7a487c` as data stay as they are.
- Tests: Vitest (`src/app/colors.test.ts`, `src/app/icons/contrast.test.ts`, `src/i18n/i18n.test.ts`, a new render test of the light block), Playwright (`e2e/shape-toolbar.spec.ts`, `text-style.spec.ts`, `i18n.spec.ts`, `shape-icons.spec.ts`, `base-toolbar.spec.ts`, `undo-redo.spec.ts`, `document-file.spec.ts`, `clipboard.spec.ts`, `post-it.spec.ts`, `free-text.spec.ts`, `rich-text.spec.ts`, `avatars.spec.ts`, `base-marker.spec.ts`, `shape-definitions.spec.ts`). No parity fixture holds a palette color.
- Shell: none. No `HostAdapter` call, no IPC, no menu entry. Not touchy: the desktop smoke is skipped.
