# Design

## Context

See `proposal.md` — Why, and `specs/` for the requirements. The state that shapes the approach:

- A shape is drawn from its definition by `figure()` in `src/app/board/figure.ts`, which the palette tile (`src/app/Tile.tsx`) also calls, so a tile cannot disagree with its shape. `iconLayer()` draws the pictogram at its size and anchor, with a backing copy of the pictogram on a Base so that the outline does not cross the house.
- The pictogram sizes and the label insets are rows of `crates/board-model/src/definitions.rs`: Base 56, Forum 40, horizontal bar 28, vertical bar 32, Capability 40, Turf 36, and every bottom-anchored label leaves `icon size + 2 × 8` document units at the bottom or at the right. `iconPlacement()` in `src/app/icons/placement.ts` decides where the pictogram sits; the label area (`textArea`) is the box less the insets of its kind.
- `Shape` already carries optional fields written only when set (`text`, `avatar`, `fill`, `textFit`, `group`); the file codec serializes the shape as it is, the clipboard text is the same shape JSON, and the format version is 1.
- `BaseToolbar.tsx` and `AvatarToolbar.tsx` establish the floating toolbar pattern: a session object published by the gateway (id, look, screen anchor), placement from the measured size, a press that keeps the focus on the board, `Delta.dragging` / `Delta.resizing` / `Delta.editing` to hide it, and a grid that opens on the side with room. `AvatarToolbar` already computes that side and its room for its grid of faces.
- The layering comes from `unfix/02-lire-le-schema.md` section 4.1: the Base outline and house (rank 2), the Forums (3), the Turf (4), the Crews and the Capability block (5 to 7). The shape ranks already in the table follow it. A disc is not a new layer: it belongs to the drawing of the shape that owns it.
- `src/layering.test.ts` and `crates/board-core/tests/layering.rs` keep the layers apart: only the gateway imports values from `src/core-pkg`, the core decides and the page draws.

## Goals / Non-Goals

**Goals:**
- One optional field carries the disc color, written only when it is not white, with no format bump; copy, duplicate, paste and the file carry it with no code of their own.
- One pure, unit-tested function decides the pictogram color from the disc color.
- One drawing function draws the disc for the shapes and for the palette tiles, so a tile cannot drift from its shape.
- One reusable color sub-menu, shared by the Base toolbar and the new shape toolbar, ready for the text color of a later change.

**Non-Goals:**
- No custom color picker, no transparency, no gradient; no disc color on a kind without a pictogram.
- No change to the pictogram size, anchor or drawing; no change to the hit area, the membership, the footprint or the paint order.
- No change to the `HostAdapter`, the shell, the file format version or the camera.
- No new button in the shape toolbar beyond the icon color, and no text style yet.

## Decisions

### D1: The disc color is one optional field, white by default

`Shape` gains `icon_fill: Option<String>` (`iconFill` in JSON) with `#[serde(default, skip_serializing_if = "Option::is_none")]`, so `document.json` writes the field only when the shape has a color and a file written before this change reads with none. The value is the color string exactly as it was chosen (`#7a487c`), not an index in the palette: a file written by hand or by a later version may hold any color.

White is the default, so it is never stored. The value is normalized in two places, both for the same invariant: the command filters an empty string and `#ffffff` to `None`, and a small deserializer maps a stored `#ffffff` to `None` as well. A hand-written white therefore opens as the default, marks the White swatch, and is written back with no field; it is not kept as an odd value. The comparison is exact (the application writes lowercase six-digit hexadecimal colors).

The clipboard text and the file codec serialize the shape as a whole, so both carry the field with no code change; only their tests change. No format version bump: the field is additive and optional, like `fill` and `textFit` before it.

Alternative rejected: a `disc` sub-object with a color and a size. The size is one value for every kind (D3), so a second field would duplicate a constant; one optional color is enough.

### D2: One core command, one history entry

`crates/board-core/src/input.rs` gains `SetIconFill { fill: Option<String>, t }` (`#[serde(default)]` on `fill`, so an absent value is the default white). `Editor::handle` routes it to a new function in `editor_icon.rs`, and adds it to the list of inputs that a text open for editing swallows, next to `SetBaseFill`.

The function follows `change_base`, minus the Base rule:

1. return unless `Gesture::Idle`;
2. take the selection; return unless it holds exactly one id;
3. return unless `definition(&shape.kind).is_some_and(|d| d.icon.is_some())` — the rule reads the presence of a pictogram, never a key, so the four Bases, the ten Forums, the Turf and the seven Crews are covered by construction and a Post-it, a free text or an avatar is refused;
4. clone the shape as `before`, apply the change to `after`;
5. return when `after == before` — this is what makes "the current color adds no step" true, with no special case;
6. write it, record `Entry { ops: vec![Op::Modify { before, after }] }`, mark the id dirty.

The name of the command is `setIconFill` in the log and the TypeScript binding, matching the field; the button is the "icon color" of the interface. The core holds a string and no color rule: it does not know which colors the palette offers.

The model keeps an `iconFill` read on a kind without a pictogram: the command refuses to give one, but the field is not destroyed on open and save, as `fill` already behaves. The page never draws it.

### D3: The disc is drawn by `figure.ts`, from the pictogram size

`figure.ts` gains `DISC_PADDING = 4` (document units) and `discDiameter(icon, scale = 1) = (icon.size + 2 * DISC_PADDING) * scale`. `iconLayer()` returns, back to front: the disc, the backing of a house (only for `bottomCenterOnEdge`), the pictogram. The disc is a circle centered on the pictogram, of the diameter above, filled with the disc color and with no stroke and no pointer event; it carries `data-part="icon-disc"`, distinct from the `data-part="disc"` of an avatar, so a test reads it without confusing the two. It is computed from `icon.size`, not from the box of the shape, so it keeps its size when the shape is resized (V5 in `unfix/02-lire-le-schema.md`), like the pictogram.

The backing of a Base changes color: it was the board color, or the fill of the Base when it had one; it becomes the disc color, since the disc now hides the outline around the house and the backing must hide the outline through the house's holes.

The label areas of the table grow by the 4 units of the disc: the bottom inset of the Forum, the Turf, the Capability block and the vertical bars, and the right inset of the horizontal bars. The Base label is at the top and is unchanged. The value stays in the table (data), not in a rule of the core.

### D4: The pictogram color is one pure function

`src/app/icons/contrast.ts` holds `relativeLuminance(color)` (sRGB, the WCAG formula) and `pictogramColor(definitionColor, discColor)`: white when the luminance of the disc color is under `0.4`, the color of the definition otherwise. A color that cannot be read as a hexadecimal color is taken as dark (luminance 0), so the pictogram stays legible; the application only writes six-digit colors, so this only concerns a file written by hand. Both functions are pure and covered by a Vitest test (`src/app/icons/contrast.test.ts`), including the threshold and the twelve swatches.

The threshold of 0.4 is the one of the brief. With it, only White (1.0) and Light grey (0.6308) keep the usual pictogram; Grey (0.1779) and the eight hues (0.1023 to 0.1230) get a white pictogram.

`scene.drawShape` reads `s.iconFill ?? '#ffffff'` for a definition with a pictogram and passes it to `iconLayer`, which passes the computed color to the pictogram. The disc color is added to the content signature and written on the shape group as `data-icon-fill`, so a color change redraws the shape without a new delta field and a test can read what is drawn; the pictogram itself keeps `data-part="icon"` and gains `data-icon-color` with the color it was drawn in, so a test reads the white pictogram without sampling pixels.

### D5: The disc is inside the shape group

`scene.drawShape` builds, back to front: the surface of the shape (the fill and the figure, or the avatar disc), then the pictogram layer, then the label. The disc is the first element of the pictogram layer, so it comes after the outline and the fill of its own shape and before the pictogram. It stays outside the `data-part="surface"` group that carries the shadow filter, so it casts no shadow of its own.

Paint order does the rest: the group of a shape is a sibling in paint order, so a member of a Base, a Post-it or any shape of a higher rank is drawn after the disc and covers it; the disc can never hide a shape in front. On a Base the disc covers the outline where it crosses, which is the wanted look; the house is over the disc.

Hit testing is untouched: a container is hit by `distance_to_outline`, a member or a free shape by its polygon, and the disc is not in either. The disc takes no pointer event.

### D6: The palette tile uses the same formula

`Tile.tsx` draws the disc with `discDiameter(def.icon, tileIconSize / def.icon.size)`: the same proportion as the shape, at the size of the pictogram of the tile. The disc is always white (a tile shows the default look of its kind), centered on the tile's pictogram, above the figure and under the pictogram. The four Base tiles are the only ones whose disc leaves the 32-pixel tile, exactly as their house already does (`overflow: visible`).

The tile keeps its own icon size (14 for a Base, 16 otherwise); the disc is not a new drawing but the same elements as `iconLayer`, in the same order and with the same `data-part="icon-disc"`, so a tile cannot drift from its shape. The disc is drawn from `def.icon`: the note pictogram that the Post-it tile adds as a decoration of its family is not the pictogram of a kind and gets no disc.

### D7: One reusable color sub-menu

`src/app/ColorMenu.tsx` is a generic component, used by both toolbars:

- props: the swatches (`{ hex, nameKey }[]`), the current color (or `undefined` for the default), the accessible name of the trigger (`shape.iconColor`), a callback with the chosen color (or `undefined` for the default), and an optional first "Automatic" swatch (`{ label, current, onChoose }`) that this change never passes and the text color of a later change will;
- the trigger is an `IconButton` named by its label, carrying `data-testid="shape-icon-color"` and `aria-expanded`, and showing the current color as a disc of that color; the popover is a `fieldset` named `shape.iconColors` with a grid of four columns, `data-testid="color-palette"`, each swatch an `IconButton` with `data-testid="color-<hex without #>"`, its translated name, `aria-pressed` for the current color, and no visible word;
- placement is copied from the grid of faces of `AvatarToolbar`: `MARGIN` 8, `GAP` 8, `MIN_GRID_ROOM` 120, the side with room above or below, `clearOfZoomCluster`, a `ResizeObserver`, a `maxHeight` with `overflowY: auto`;
- a press outside the bar closes the grid (the commands of the page, `data-text-ui`, leave it open as they do for the faces), Escape closes the grid and stops there (the shape stays selected, the tool and the selection are untouched), and choosing a swatch closes it; choosing the current color closes it and adds no step (the core records nothing).

The component decides no rule: it sends the chosen color to the gateway, which sends one input.

### D8: The shape toolbar and the two sessions

`src/app/board/gateway.ts` publishes a `ShapeSession { id, kind, iconFill, anchor }` in `UiState.shape` when exactly one shape is selected, its definition has a pictogram and its role is not `container`, no drag, no resize and no text open; the same object while nothing moved. `BaseSession` gains `iconFill` so its sub-menu shows the current color. One command, `setIconFill(color: string | undefined)`; the page maps the White swatch to `undefined`.

`src/app/ShapeToolbar.tsx` is built like `BaseToolbar.tsx`: the same `MARGIN` 8, the same 12-pixel gap (the shape has eight handles, hit within 6 screen pixels), the same clamp and `clearOfZoomCluster`, a `ResizeObserver`, a `key` by shape id in `BoardPage.tsx`, a press that keeps the focus on the board, `data-testid="shape-toolbar"`. It holds one `ColorMenu` for now; a later change adds the text style beside it.

`BaseToolbar.tsx` gains a divider and the same `ColorMenu` after the seven swatches. The button carries the same `shape-icon-color` id in both toolbars, because only one of them is ever shown (a Base is not a Crew, a Forum or a Turf).

### D9: Names, and the palette of twelve

`src/app/colors.ts` holds the constant table of swatches (`hex`, `nameKey`) in the order of the brief. `src/i18n/en.ts` and `fr.ts` gain `shape.toolbar` ("Shape options" / "Options de la forme"), `shape.iconColor` ("Icon color" / "Couleur de l'icône"), `shape.iconColors` ("Icon colors" / "Couleurs de l'icône") and `color.white`, `color.lightGrey`, `color.grey`, `color.black`, `color.brick`, `color.ochre`, `color.olive`, `color.forest`, `color.teal`, `color.steel`, `color.indigo`, `color.plum`, with the names of the brief (White/Blanc, Light grey/Gris clair, Grey/Gris, Black/Noir, Brick/Brique, Ochre/Ocre, Olive/Olive, Forest/Forêt, Teal/Sarcelle, Steel/Acier, Indigo/Indigo, Plum/Prune). `fr.ts` is typed against `en.ts`, so a missing key is a compile error.

Why these hues: the palette of `unfix/02-lire-le-schema.md` (section 2) gives the seven Crew fills as light, saturated pastels (`#fad45a`, `#5abdfa`, `#5afa84`, `#715afa`, `#fa5ad0`, `#e7fa5a`, `#fa5a5a`; luminance 0.18 to 0.86) and the four coloured Forum rims as pastels too. The eight hues of the disc palette stay in the same hue families — ochre for the Value Stream family, olive and forest for the Partnership and Platform families, teal and steel for the Governance family, indigo for the Facilitation family, plum for the Experience family, brick for the Capability family — but they are much darker and less saturated (luminance 0.10 to 0.12, well under the 0.4 threshold). A disc therefore sits in the same color world as the norm without ever being mistaken for the fill of a Crew type, which stays the way the type is read (V2 in `unfix/02-lire-le-schema.md`). The four neutrals are the greys of the interface (white, light grey, grey, black), in the family of the greys that the kit uses for the Turf and the Lead avatar. The unFIX tables are cited here, not copied into the specs.

### D10: Shell-dependent parts

**None through the `HostAdapter`.** The disc, the toolbars and the palette are page UI with no native surface; the new field is written and read by the Rust codec inside the bytes the host already moves. No IPC handler, dialog, window, menu entry or preload function changes; the web build and the desktop shell behave identically, and the file format version stays 1.

### D11: Choices made without a question

Nobody could answer during the run, so these readings of the brief are recorded here:

- **Where the icon color button sits in the Base toolbar**: last, after the seven fill swatches, with a divider, as the brief says "beside its existing buttons" without a place; last keeps the type buttons and the fill swatches at the same offsets as before in a test.
- **A chosen swatch closes the popover**, as a face closes the grid of faces; Escape and a press outside close it too.
- **White in a file** is normalized to the default (D1), so the invariant "written only when it is not white" holds for any document.
- **`iconFill` on a kind without a pictogram**: the command refuses to set it, and the model keeps a value read from a file without drawing it, as `fill` already does; no data is lost and no rule is invented.
- **The disc of a palette tile** keeps the proportion of the shape, at the icon size of the tile (D6), instead of a fixed pixel padding.
- **The "Automatic" swatch** is built into `ColorMenu` but this change passes none: no key, no button, no test, since no requirement uses it yet.
- **The name of the shape toolbar** is "Shape options" / "Options de la forme", a neutral label that will still fit when the text style joins it.
- **An unreadable disc color** is treated as dark by the pure function (D4), so the pictogram is white; no scenario relies on it, the unit test does.
- **The side the grid opens on**: the grid opens on the same side as the bar, that is away from the shape (above when the bar is above the shape), as the grid of faces does. The scenario "The palette stays inside the board" — a shape at the bottom edge of the board — only holds this way, so the parenthetical of the spec that reads the other way is read as "the side of the button that has room".
- **How the bar knows the grid is open**: `ColorMenu` owns its open state, as the grid of faces does, and reports it to the toolbar, which recomputes its side and the room left for the grid. The trigger writes the current colour on the button (`data-color`) and the pictogram writes the colour it was drawn in (`data-icon-color`), next to `data-icon-fill` on the group, so that a test reads the drawing and never a pixel.
- **`discNode` takes a diameter** for the two callers: a shape gives none and takes the formula of D3, a tile gives `discDiameter(def.icon, scale)` and keeps the proportion of its shape (D6).

## Risks / Trade-offs

- **The disc changes the look of every shape** → the default is white and the disc sits under the pictogram, so the drawing keeps the pictogram at the same place and size; the parity fixtures record inputs, not pixels, and no recorded session presses the new toolbars, so no fixture should change. Any fixture diff is a regression to explain, not to regenerate.
- **A white disc on a white Forum card** → the disc disappears into the card, which is the wanted neutral default; the pictogram still reads.
- **A dark disc and the label of a Facilitation or Capability Crew** → the label colour is a rule of the kind, not of the disc; the brief changes only the pictogram, so the white label stays white on any disc. Recorded as the simplest reading.
- **The disc of a Base extends below its outline** → it is 4 units beyond the pictogram, which already sits astride the outline, so the disc crosses the outline symmetrically; it belongs to the Base group and stays inside its footprint, which uses the box, not the drawing.
- **A very small shape** → the disc keeps the size of the pictogram (V5), so at the minimum size of 40 by 40 a 64-unit disc of a Base would be larger than the shape; the base pictogram already is 56 and already overflows. The brief asks for the pictogram size + 8, so the disc follows it.
- **The tile drawings** → the disc is white on every tile and the tile still shows the fill of its kind; the four Base tiles are the only drawings that leave the 32-pixel tile, as their house already did.
- **Two toolbars with the same button id** → only one shape is selected at a time and a Base is never a Crew, a Forum or a Turf, so the two toolbars are never shown together.

## Migration Plan

No migration and nothing to roll back in a file: a document written before the change opens with a white disc everywhere and no `iconFill` field, and a document written after it carries `iconFill` only where a disc color was chosen; a previous version ignores the field (serde skips unknown fields) and reads every shape as before. Rolling the code back loses only the disc colors, not any shape, member or setting.
