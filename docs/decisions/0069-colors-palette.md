# 0069 — One shared color palette: three neutrals and twelve hues in two tones

- **Date**: 2026-11-09
- **Status**: Accepted pending the owner's review (owner's brief of issue #138); see "To check by the owner"
- **Change**: `colors-palette` (issue #138, UI batch 2026-11-05)
- **Builds on** the disc colors of `icon-discs` (the color sub-menu, the pictogram luminance rule)
  and the text colors of `text-style` (the Automatic swatch).

## Context

The twelve colors of the text color picker and of the disc behind a pictogram (`ICON_COLORS`) were
so dark and so muted that they could hardly be told apart. The owner validated a new palette on
2026-11-04: twelve hues in a strong and a light tone, plus three neutrals, one palette shared by
every control that chooses a color now (text, disc) and later (stroke and fill of free shapes,
connectors).

## Decisions

1. **One table, two tones (D1).** `src/app/colors.ts` holds the palette as data: `NEUTRALS` (Black
   `#000000`, Grey `#6b6b6b`, White `#ffffff`), `HUES` (twelve rows `{ key, strong, light, nameKey,
   lightNameKey }` in the order of the owner's table, Red to Pink), and two lists derived from them,
   never written twice: `PICKER_COLORS` (the fifteen swatches of a picker, neutrals then strong
   tones) and `LIGHT_COLORS` (the twelve light tones). `ICON_COLORS` is removed, so any stale use is a
   compile error; `PICKER_COLORS` is the default of `ColorPalette`. `WHITE` keeps its value and role
   (a pick of White clears the disc field). The keys of the earlier palette that no longer name a
   swatch (`lightGrey`, `brick`, `forest`, `teal`, `steel`, `plum`) are removed from both
   dictionaries.
2. **Two pure functions guard three properties (D2).** `src/app/icons/contrast.ts` gains
   `contrastRatio` (WCAG 2 on the relative luminance) and `oklabDistance` (sRGB to linear to OKLab
   with Björn Ottosson's matrices, Euclidean distance), each tested on known values (21 and 1, 1 and
   0). `src/app/colors.test.ts` asserts over the exported table, never a copy: every strong tone
   reaches 5.4:1 on white and 4.8:1 on the board `#f2f2f2`, Indigo and Violet 7:1, and every strong
   tone lies at an OKLab distance of at least 0.12 from each of the seven Crew fills of V2
   (`unfix/02-lire-le-schema.md`), written in the test with that citation because the page may not
   import the Rust table of definitions outside the gateway. Measured: the smallest contrast on white
   is 5.41 (Red, Emerald), on the board 4.84; Indigo 7.12, Violet 7.08; the smallest distance 0.128
   (Violet to the Facilitation Crew).
3. **Five columns, Automatic on a row of its own (D3).** `ColorPalette` lays its swatches in five
   columns, so the fifteen fill three rows. A text color picker draws Automatic alone on a first row,
   above the grid, so that the grid of fifteen is the same in every picker. The keyboard order stays
   Automatic, then the swatches in table order.
4. **The light block is an opt-in prop (D4).** `ColorPalette` takes `light` (default false): a thin
   divider, then a second grid of five columns with the twelve light tones, the first in the fourth
   column so that each light tone lies under its strong tone, with the same buttons, test ids and
   pressed rule. No control sets it yet (the stroke and fill controls of `shape-style` will). Its
   scenarios are covered by a Vitest server render (`src/app/ColorPalette.test.ts`,
   `react-dom/server`), the one deviation from "every scenario through the UI"; the pictogram module,
   which parses SVG with the browser `DOMParser` when it loads, is mocked out in that test. The e2e
   scenario "A picker that does not ask for a fill shows no light tone" guards the other side.
5. **No migration (D5).** A stored color is a hex. A color of the earlier palette matches no swatch,
   so no swatch is pressed and it is drawn unchanged. No format change (version 1), no Rust change.
6. **Example colors of the other specs (D6).** Plum `#7a487c` became Violet `#6c3faf`, Brick
   `#8d4540` Red `#bf3a39`, Forest `#236e44` Green `#227901`, in scenarios and tests alike. The light
   grey disc of `shape-icons` (`#d0d0d0`) is now opened from a file, since every swatch but White is
   dark (luminance at most 0.147, under the 0.4 threshold); a new scenario records that every colored
   swatch gives a white pictogram.
7. **Requirement names (D7).** The requirements whose scenario names held "twelve" or "four columns"
   were removed and added under new names ("The color sub-menu shows the current color and opens the
   fifteen swatches", "The disc color is chosen among fifteen swatches", "The shape toolbar and the
   palette colors are named in both languages"); the text color requirement is only renamed. The
   Playwright describe blocks follow. The describe "The label takes the text color of the shape" of
   `e2e/shape-icons.spec.ts`, which named no requirement, now carries the spec's name.
8. **Names (D8).** "Light <hue>" in English, "<teinte> clair" in French (masculine, the color names
   being nouns: "Rouge clair", "Rose clair"). "Orange", "Green", "Blue", "Pink" and "Grey" also name
   Post-it colors under other keys: the two palettes are separate menus with their own test ids.
9. **No `icon-toolbar` delta (D9)** — none of its requirements names the palette — and **no shell
   part (D10)**: no `HostAdapter`, IPC or menu change; the desktop smoke is skipped.

## To check by the owner

- The look of the five-by-three grid and of the Automatic row above it.
- The French names of the light tones ("Rouge clair" … "Rose clair").
- The light block layout (each light tone under its strong tone), visible only once a fill control
  uses it.
