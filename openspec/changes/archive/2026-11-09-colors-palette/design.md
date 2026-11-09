# Design

## Context

- `src/app/colors.ts` holds `ICON_COLORS`, twelve `{ hex, nameKey }` swatches (four neutrals, eight deep hues), `WHITE` (`#ffffff`, the default disc), `POST_IT_COLORS` and `darkerTone`. `src/app/ColorPalette.tsx` is the one color sub-menu of every toolbar: its `swatches` prop defaults to `ICON_COLORS`, it draws a grid of four columns, an optional Automatic swatch first (text color), and gives each swatch `data-testid="color-<hex without #>"`. Five toolbars use it: `ShapeToolbar.tsx` and `BaseToolbar.tsx` (disc and text color), `PostItToolbar.tsx`, `AvatarToolbar.tsx` and `text/TextToolbar.tsx` (text color). The Post-it fill palette (`PostItColorPalette.tsx`) and the Base fill palette are separate components and do not change.
- `src/app/icons/contrast.ts` holds `relativeLuminance` (WCAG) and `pictogramColor` (white pictogram under luminance 0.4).
- The core, the model and the codec store a color as a free hex string (`iconFill`, `textColor`) and never read the palette. The Rust tests that hold `#7a487c` use it as data only.
- Names are keys of `src/i18n/en.ts` and `fr.ts` (`color.white`, `color.lightGrey`, … `color.plum`, `color.automatic`).
- See `proposal.md` for the motivation and the owner's decisions (issue #138).

## Goals / Non-Goals

**Goals:**

- One palette table, the single source of the hexes and name keys for every color picker, now and in later changes (`shape-style`, connectors).
- The three properties of the owner (contrast on white, contrast on the board, OKLab distance to the Crew fills) checked by unit tests that a later edit of the table cannot pass around.
- No change to stored documents, the file format or the drawing of an existing color.

**Non-Goals:**

- No fill control in this change: the light block is reachable only through the component prop and its own unit test.
- No change to the Post-it colors, the Base fills, the default text color `#1f1f1f`, the Lead avatar grey or the board color.
- No migration of a stored color to its nearest new swatch.
- No Rust change.

## Decisions

### D1. One table: neutrals, then hues with a strong and a light tone

`colors.ts` exports the palette as data:

- `NEUTRALS`: Black `#000000`, Grey `#6b6b6b`, White `#ffffff` (keys `color.black`, `color.grey`, `color.white`), in that order (the order of the brief).
- `HUES`: twelve `{ key, strong, light, nameKey, lightNameKey }` rows in the order of the owner's table (Red … Pink), keys `color.red` … `color.pink` and `color.lightRed` … `color.lightPink`.
- `PICKER_COLORS`: the fifteen `ColorSwatch` of a picker, neutrals then the strong tones, derived from the two lists (never written twice).
- `LIGHT_COLORS`: the twelve light `ColorSwatch`, derived from `HUES`.

`ICON_COLORS` is removed and its uses point to `PICKER_COLORS` (the default of `ColorPalette`). `WHITE` keeps its value and its role (a pick of White clears the disc field). The keys `color.lightGrey`, `color.brick`, `color.forest`, `color.teal`, `color.steel` and `color.plum` are removed from both dictionaries; `color.white`, `color.grey`, `color.black`, `color.ochre`, `color.olive`, `color.indigo` and `color.automatic` stay with their current strings ("Grey"/"Gris" is now `#6b6b6b`).

Alternatives: keep `ICON_COLORS` as the name of the fifteen (rejected: the palette is no longer about icons, and a new name makes every stale use a compile error); a table of fifteen literal swatches plus a separate light list (rejected: the strong and light tone of a hue would be paired by position only, and `shape-style` needs the pair).

### D2. Two pure functions carry the properties

`src/app/icons/contrast.ts` gets `contrastRatio(a, b)` (WCAG 2: `(L1 + 0.05) / (L2 + 0.05)` on `relativeLuminance`) and `oklabDistance(a, b)` (sRGB to linear, linear to OKLab with the matrices of Björn Ottosson's reference, Euclidean distance in L, a, b). Both are pure and tested on known values (black and white: 21 and a distance of 1; a color with itself: 1 and 0). The palette tests in `colors.test.ts` then assert, over the table and not over a copy of it: every strong tone ≥ 5.4 on `#ffffff` and ≥ 4.8 on `#f2f2f2`, Indigo and Violet ≥ 7 on white, and every strong tone at a distance ≥ 0.12 from each of the seven Crew fills. The seven Crew fills are written in the test as constants with the citation of V2 and the palette of `unfix/02-lire-le-schema.md` (the page may not import values from `src/core-pkg` outside the gateway, and the definition table is Rust; the test of the table of definitions already guards those fills on the Rust side). Measured today: the smallest contrast on white is 5.41 (Red, Emerald), on the board 4.84; Indigo 7.12, Violet 7.08; the smallest OKLab distance is 0.128 (Violet to the Facilitation Crew `#715afa`).

Alternatives: put the functions in a test helper (rejected: `shape-style` will want the contrast to pick a readable label on a fill); compute ΔE2000 (rejected: the owner's figure is an OKLab distance).

### D3. The grid: five columns, Automatic on a row of its own

`ColorPalette` lays its swatches in five columns (the fifteen fill three full rows). When it has an Automatic swatch (the text color), Automatic sits alone on the first row, above the five-by-three grid, so that the grid of fifteen is the same in every picker. The keyboard order stays Automatic, then the swatches in table order (the arrows of `SubPalette` follow the DOM order).

Alternatives: Automatic as the first cell of the grid (rejected: sixteen cells in five columns leave a dangling row and shift every swatch by one cell between the disc and the text pickers); four columns (rejected: the brief asks five by three).

### D4. The light block is an opt-in prop of `ColorPalette`

`ColorPalette` gets an optional boolean prop (`light`, default false). When true, it draws, after the grid of fifteen and a thin divider, a second grid of the same five columns holding the twelve `LIGHT_COLORS`, the first one placed in the fourth column so that each light tone lies in the cell of its strong tone. Light swatches use the same `IconButton`, the same `data-testid="color-<hex>"` and the same pressed rule as the others (a held light hex presses its light swatch). No caller sets the prop in this change.

Its test is a Vitest unit test (`src/app/ColorPalette.test.ts`) that renders the component open with `react-dom/server` `renderToStaticMarkup` (no DOM needed: the effects of `SubPalette` do not run on the server, and `SubPalette` renders its children when `open`) through `createElement`, once with `light` and once without, in English and in French, and reads the test ids and `aria-label`s from the markup. This is the one deviation from "every scenario is verified through the UI": the brief says the light block is shown nowhere yet except in its own test. The e2e scenario "A picker that does not ask for a fill shows no light tone" checks the other side through the real UI.

Alternatives: a hidden e2e hook that mounts the palette with the prop (rejected: test-only UI in the page); a `.tsx` test with jsdom (rejected: adds a dependency and a Vitest environment for one test; `vite.config.ts` only includes `*.test.ts`).

### D5. Existing documents: nothing to do

A stored color is a hex. The pickers compare the held hex with their swatches: an earlier hex matches none, so no swatch is pressed (the rule that already exists for a hand-written color) and the drawing uses the hex as before. No migration, no format change (version 1), no Rust change. The new scenarios "A disc color of the earlier palette is kept and drawn" and "A text color of the earlier palette is kept and drawn" use Plum `#7a487c` and Brick `#8d4540` as the earlier values.

### D6. The example colors of the other specs

The swatches the specs and tests used as examples disappear. The mapping, applied to scenarios and tests alike, is: Plum `#7a487c` → Violet `#6c3faf`, Brick `#8d4540` → Red `#bf3a39`, Forest `#236e44` → Green `#227901`. The `shape-icons` scenario "A light grey disc keeps the black pictogram" needs a light disc, which the new picker no longer offers (every swatch but White is dark: luminance ≤ 0.147 < 0.4), so it opens a file holding the earlier `#d0d0d0` (its test already seeds that hex). A new scenario, "Every colored swatch of the palette gives a white pictogram", records that consequence. Tests seeded with `#7a487c` only as data (clipboard, document-file, undo-redo) switch to `#6c3faf` with their spec; they may pass before the palette changes, which their Red commit says.

### D7. Requirement and scenario names

OpenSpec refuses a MODIFIED requirement that drops a scenario name, and three scenario names carried "twelve" or "four columns". The requirements that hold them are therefore REMOVED and ADDED under new names ("The color sub-menu shows the current color and opens the fifteen swatches", "The disc color is chosen among fifteen swatches", "The shape toolbar and the palette colors are named in both languages"), and the two requirements that cite them by name are MODIFIED to follow ("Selecting one Crew, Forum or Turf shows its toolbar", "The Base toolbar names are translated"). The text color requirement is only RENAMED ("… fifteen swatches and Automatic"): it lost no scenario. The Playwright `describe` blocks follow the new names.

### D8. Names of the swatches

The fifteen and the twelve light names are those of the brief, with "Light <hue>" in English and "<teinte> clair" in French (the adjective stays masculine, as the color names are used as nouns: "Rouge clair", "Rose clair"). The names "Orange", "Green", "Blue", "Pink" and "Grey" also exist in the Post-it fill palette under other keys (`postIt.*`); the two palettes are separate menus with their own test ids, so the same word in two menus is accepted (an e2e that looks a swatch up by name must scope to its palette, see Risks).

### D9. `icon-toolbar` has no delta

The brief expected `icon-toolbar` to change. None of its requirements names the color palette: its tiles show the default white disc of a kind (unchanged) and the light grey disc of the Lead avatar (`#d8d8d8`, P2, not a palette color). It gets no delta. Likewise `legend`, `avatars` (except its text color example) and `grid-snap` mention "light grey" for colors that are not palette swatches.

### D10. Shell

Nothing goes through the `HostAdapter`: no file, dialog, menu or IPC change. The desktop smoke is skipped (not touchy).

## Risks / Trade-offs

- [A swatch name now also names a Post-it color: a test that finds a button by its accessible name "Pink" or "Orange" could hit the wrong palette] → tests look swatches up by `data-testid` inside `color-palette` or `post-it-color-palette`, as they already do.
- [Many e2e files change only their example hex: a careless search-and-replace could also change a hex that is not a palette color (`#757575` and `#d0d0d0` are also UI greys in `ui.css` and in some toolbars)] → the replacement is limited to the e2e and Vitest files listed in the tasks and to the palette hexes; `src/app/*.tsx` and `ui.css` greys stay.
- [`renderToStaticMarkup` of `ColorPalette` could pull a browser-only API at render time] → the render path of `ColorPalette`, `SubPalette` and `IconButton` reads `document` and `window` only inside effects; if a later change breaks that, the test fails loudly and the fallback is the hook alternative of D4.
- [An OKLab implementation error could make the distance test pass wrongly] → the function has its own known-value tests (D2) before the palette test uses it.
- [The Purpose paragraph of `openspec/specs/shape-toolbar/spec.md` still speaks of "the twelve swatches"; a delta cannot change it] → task 8.3 edits that one sentence when the change is archived.

## Migration Plan

None for documents (D5). Rollback is a revert of the change: stored colors are untouched either way.

## Open Questions

None.

## Notes for the apply step

- The Vitest tests that need new exports (`contrastRatio`, `oklabDistance`, `NEUTRALS`, `HUES`, `PICKER_COLORS`, `LIGHT_COLORS`, the `light` prop) add them first as stubs (a function returning 0, empty arrays, an ignored prop) so the Red run fails on an assertion, not on an import or a type error.
- Tests that change because the spec changed (new hexes, new names, new requirement names) are edited with the same intention, and the commit message says which spec change requires it. No test is skipped, weakened or deleted; the tests of the removed requirements are renamed into the added ones.
