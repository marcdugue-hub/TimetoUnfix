# Design

## Context

See `proposal.md` for the motivation and `specs/` for the behavior. What exists today:

- A table of definitions in `crates/board-model/src/definitions.rs` with four rows (`base`, `turf`, `crewBar`, `postIt`), each with role, primitive, layer, default size, style, and the optional parts `text` and `resize`. The core reads the role and the parts, never the key (decision 0012, D2). `Board.definitions()` hands the table to the page, which draws from it.
- `src/app/board/scene.ts` draws a `geometry` from the primitive and the style, plus a `foreignObject` for the text of kinds that have a `text` part. It ignores a dash on an ellipse (the dash exists in `Style` but only rectangles use it).
- Edit mode, the text fit and the formatting toolbar exist for the post-it (decision 0013). The core opens the edit mode on a double click, on Enter, and at the end of the creation of any kind that has a `text` part; `CommitText` grows the shape to the text height. The fit works on the box of the shape.
- `src/app/Toolbar.tsx` is one row of text buttons plus a `<select>`. The palette is one button per row of the table, named from the dictionary.
- Layering (`layering.test.ts`, `layering.rs`): the model is data only; the core has no file, clock or random; the page imports values from the core package only in the gateway. Everything below respects it.
- `assets/pictos/` holds the placeholder SVG for Base, Turf, the seven Crews and the ten Forums (Lucide, Tabler).

Shell-dependent parts: none. Icons are bundled assets, the toolbar and the palette are page code, and no new file, clock or link goes through `HostAdapter`.

## Goals / Non-Goals

**Goals:**
- Every new shape is a new row of the table; no rule of interaction reads a key.
- The page has one source for how a kind looks (its definition), used by the canvas and by the palette tiles, so a tile cannot drift from its shape.
- Label, pictogram and resize behave the same for every kind that has the part.

**Non-Goals:**
- People, annotations, Turf types, League and Crowd, titles, images, connectors (see proposal).
- Final artwork: the pictograms stay the placeholder set.
- A rotated label or a label inside a Base's outline path.
- Compatibility with files of earlier versions: none is kept or tested (owner's decision, 2026-10-20: nobody uses the application and no file has been saved). The `formatVersion` stays at its value; adding kinds and one setting is not treated as a format change to manage.

## Decisions

### D1. New rows and four new parts of the definition, all data

Rows (key, layer, role, size, family):

| Key | Layer | Role | Default size | Family |
|---|---|---|---|---|
| `base` (Fully Integrated), `baseStronglyAligned`, `baseLooselyAligned`, `baseFullySegregated` | 20 | container | 416 x 400 | base |
| `forumBusinessModel`, `forumChannel`, `forumCustomerJourney`, `forumFunctional`, `forumMarket`, `forumOrganizational`, `forumProduct`, `forumRegional`, `forumSeasonal`, `forumTechnological` | 30 | member | 143 x 226 | forum |
| `turf` | 40 | free | 393 x 112 | turf |
| `crewBar` (Value Stream) | 50 | member | 452 x 44 | crew |
| `crewGovernance`, `crewPlatform` | 60 | member | 452 x 44 | crew |
| `crewFacilitation`, `crewExperience`, `crewPartnership` | 70 | member | 56 x 266 | crew |
| `crewCapability` | 70 | member | 136 x 128 | crew |
| `postIt` | 100 | free | 200 x 200 | note |

Layer ranks are in steps of 10 (the type is `u8`, so up to 255): the order is the one of the layering L in `unfix/02-lire-le-schema.md` and the gaps are for later layers. 80 and 90 are reserved for avatars, stars and badges (L8), which the norm puts in front of the Crews; the Post-it is not an unFIX layer and goes to 100 so that those can still be placed behind it without a renumbering. The rank is a property of the definition and is never written in the file, so renumbering the four existing rows (2, 4, 5, 6 become 20, 40, 50, 100) changes no document.

The parts added to `ShapeDef`, each `Option` or defaulted so the four existing rows change little:

- `family: Family` (`base | forum | turf | crew | note`): lets the palette group tiles without reading a key. Pure data, no rule uses it.
- `icon: Option<IconSpec> { key, size, anchor, color }`: `key` names a pictogram (the model holds no image), `size` is in document units and constant under resize (V5), `anchor` is `rightCenter | bottomCenter | bottomCenterOnEdge`, `color` a CSS color.
- `TextSpec` gains `area` (insets `{ top, right, bottom, left }` in document units, zero for the post-it), `align` (`left | center`), `color` (label color), `grow: bool` (true only for the post-it: only it grows its shape and has a text-driven minimum) and `opens_on_create: bool` (true only for the post-it).
- `Style` gains `rim: Option<&str>` (the outer line of the double outline of a Forum).

Why a part and not a code path per family: this is exactly the open-kind design of 0012. The rules read `role`, `resize`, `text.grow` and `text.opens_on_create`.

*Rejected*: one parametrized kind with a `type` field in the shape (a Crew with `crewType`). It would put the type in the file and in the rules, and "a new unFIX shape is a new row" would stop being true. Twenty-three rows are fixed data and cheap; a small `const fn` per family keeps the table readable.

### D2. Keep the four existing keys

`base`, `turf`, `crewBar` and `postIt` stay. `base` is the Fully Integrated Base and `crewBar` is the Value Stream Crew; only their names in the dictionary change. The reason is no longer file compatibility (none is kept, see Non-Goals) but churn: renaming them would touch every e2e test, helper and recorded parity fixture for a cosmetic gain. The owner validated this on 2026-10-20; it can be done later at the price of regenerating the fixtures.

### D3. Dashes on an ellipse, one dash per Base type

`geometry()` stops ignoring `style.dash` for an ellipse; the selection outline (drawn by the same function with `selected = true`) keeps its own dash rule so that a selected Base looks the same for all four types. Patterns (placeholders to look at on screen, ratios matter): long dashes `14 8`, short dashes `6 5`, dotted `0.1 5` with round line caps. They are stored in the definition as `style.dash` and `style.linecap`. The core is not concerned (the Base is hit by its outline within 3 px whatever the pattern).

### D4. The double outline of a Forum is two strokes of one rect

A Forum is drawn as a white `rect` with the rim stroke at a width of 6 under a `rect` with the black stroke at 2, same geometry, so that the black line sits inside the colored one (V7). Both use `vector-effect: non-scaling-stroke`. The selection outline is the existing dashed blue one on top. The hit area is the box, unchanged.

### D5. Icons are a page asset indexed by key

`src/app/icons/` imports each SVG of `assets/pictos/` with Vite's `?raw`, parses it once, and exposes `icon(key): SVGElement`. The scene places a nested `<svg viewBox="0 0 24 24" width=size height=size>` at the position given by the anchor and the box (`rightCenter`: right edge minus gap, vertical center; `bottomCenter`: horizontal center, bottom edge minus gap; `bottomCenterOnEdge`: centered on the bottom edge). The size is in document units: it scales with the zoom and not with the box. The icon is `pointer-events: none`. The page owns the images and the model owns only the key; the layering test (`src/layering.test.ts`) is unchanged because the icons are not core values. The Lucide icons use `currentColor`, so the color is set on the wrapper; a Tabler icon (Capability, Business Model, Organizational) is checked once for the same property.

New pictograms needed for the commands and the Post-it come from Lucide (ISC): open (`folder-open`), save (`save`), the two states of the non-overlap switch (two Lucide glyphs chosen at implementation, one of them crossed out), language (`languages`), post-it (`sticky-note`). Each gets a row in `assets/pictos/README.md`.

### D6. The label area is an inset of the box, and the fit uses the area

`TextSpec.area` gives the label area as insets. For a bar: `right = icon size + 2 * gap`, the others a small constant; for a vertical bar, a block, a Forum and a Turf: `bottom = icon size + 2 * gap`; for the Base: large side insets and a large bottom inset so the area is a band at the top inside the ellipse (the Base has a fixed size, so insets in units are enough). The page computes the area rectangle from the box and the insets and uses it for: the `foreignObject` of the drawn text, the fit (`TextLayout.fit(spec, text, areaW, areaH)`), and the position and size of the editor overlay. The padding of a label is 4. Vertical alignment is top. This keeps the three agreeing, which is the rule of 0013 D4 and D5.

Font range of a label: 8 to 14 (placeholder; the post-it keeps 8 to 72). The label of a kind has a default alignment (`TextSpec.align`: `left` for the three horizontal bars, `center` for the others). It is **not** a drawing default: it is the alignment given to the paragraphs the user types, as the editor already keeps the alignment on the next paragraph. In the editor (TipTap `TextAlign`), the default alignment of the session is the one of the kind, so the first paragraph of an empty label, and every new paragraph, is created aligned as the kind says, and a centered paragraph is stored with `::center::` like any other. The format of `richtext.rs` and the rich-text spec do not change: a line with no marker is left, `::left::` is never written. Pressing "left" on a centered paragraph removes the marker, which is exactly the meaning of the format, so the conflict that this design first foresaw does not arise. A text read from a file that has no marker in a centered kind is drawn left, as the format says.

*Rejected*: a separate label shape (a child text shape): doubles the selection and undo model for no benefit.

### D7. The core changes are two flags and a clamp

- `opens_on_create` replaces "has a `text` part" in the creation path, so creating a Crew does not open the editor and creating a post-it still does.
- `grow` replaces "has a `text` part" where `CommitText` grows the shape and where the resize minimum is raised by `TextMeasured`. For a kind with `grow = false` the minimum is the `resize.min_*` of the definition alone (40 by 40 for Crews, Forums and Turf).
- `Settings.member_non_overlap: bool` (JSON `memberNonOverlap`, on by default through a serde default, as `non_overlap` already is), next to `non_overlap`. A new input `SetMemberNonOverlap { enabled, t }` mirrors `SetNonOverlap`: a session value changed outside the history (not an undo step, not recorded as a `Modify`), carried by `Delta` next to `non_overlap`. The two settings are independent: the resize reads only `member_non_overlap`, the move and the creation read only `non_overlap`.
- Resize of a member: when `member_non_overlap` is on, the engine that clamps a move at contact with another Base's footprint is reused for a resize. The candidate size is tested against the footprint of the member's Base (outline plus members, B2); when it would overlap, the resize stops at the last non-overlapping size along the pointer path, with no slide, exactly as for a move. Free shapes and the setting being off are unconstrained. This is the largest core change and is covered by native tests first, then by the replay fixture.

*Alternatives for the clamp*: (a) leave members unconstrained when resized (the user can still overlap by hand, the principle of freedom): simpler, but a Crew resize would silently break B1, which the move does not; (b) apply the clamp only when the Base setting is also on: one switch less to understand, but the owner chose two independent switches (2026-10-20), so that a document can let Bases overlap while keeping accidental growth in check, or the other way round. The spec asks for the clamp with its own setting; if the cost is too high at implementation time, this is the point to come back to the owner, not to cut silently.

### D8. Palette and toolbar are two components

`Toolbar.tsx` keeps the top-left bar with five icon buttons (Open, Save, the Base switch, the member resize switch, language). A new `Palette.tsx` is a fixed panel on the left (`top` below the toolbar, `max-height` to the bottom of the board, `overflow-y: auto`), a two-column grid per family with a thin separator between families. Tiles are generated from the definitions by one function (`Tile`) that draws the same fill, rim, dash and icon as the scene, at tile size: a tile cannot disagree with its shape. Families and order come from `family` and the table order, not from the key.

Buttons keep their `data-testid` (`palette-<key>`, `open-button`, `save-button`, `non-overlap-switch`, and the new `member-resize-switch`) so the existing e2e helpers keep working; the name now comes from `aria-label` and a small `Tooltip` shown on pointer rest (about 400 ms) and on `:focus-visible` (`title` alone does not show on keyboard focus). Both switches keep `role="switch"` and `aria-checked`; each has two icons that differ between on and off, and the two switches look different from one another (Lucide glyphs chosen at implementation, one suggesting two Bases apart, the other a resize arrow). Names: "Bases do not overlap" and "Resizing stops at other Bases" in English, French wording in the dictionary. The language control is a button with `aria-haspopup="menu"` and a menu of `menuitemradio` entries named by `LANGUAGES`; Escape or an outside press closes it. All these controls keep `data-text-ui` so that using them does not leave an open text (spec `i18n`). The text toolbar, which clamps itself to the board, clamps to the board less the palette.

*Rejected*: grouped flyouts (one icon per family, a menu per click): fewer pixels but two clicks per shape; the owner chose the side panel. A flat row: about 24 buttons, too wide.

### D9. Names

`kind.*` keys for the 22 new kinds in `en.ts` and `fr.ts` (typed against `en`, so a missing key is a compile error), plus `toolbar.*` keys for the tooltips of Open, Save, the switch (both states) and the language control. The names contain the unFIX term in both languages (spec `i18n`). Proposed French names: the family term and the type kept in English where `unfix/` gives no established French term ("Governance Crew", "Regional Forum", "Fully Integrated Base"); a unit test checks that the 23 names are different in each language.

### D10. Existing tests and fixtures

- `i18n.spec.ts` reads the text of palette buttons: it moves to accessible names; the language test moves from `selectOption` to the menu.
- The replay fixtures are recorded sessions with `base`, `turf`, `crewBar` and `postIt`. The Post-it layer moving from 6 to 8 does not change the order of a recording that holds only those kinds (rank 5 then 8). If a fixture changes, it is regenerated on purpose (`UPDATE_FIXTURES=1`) and the diff reviewed; a new fixture `unfix-shapes` records a session with one Crew of each family, a label, a resize and a clamp, then replays natively and in both browsers.
- Parity: the new rows change `Definitions`, which the page loads once; no gesture changes.

## Values chosen by the editor (not unFIX facts)

To confirm by the owner, all in the definition table so a change is one line:

| Value | Choice | Why |
|---|---|---|
| Rim of Business Model, Channel, Customer Journey, Organizational, Product, Seasonal | pastels of the card frame colors (listed in the spec) | the kit has no shape for them, the norm says the rim seems to be the pastel of the card frame (`unfix/02-lire-le-schema.md`, section 2: level I) |
| Tint of the Forum pictogram | a darker tone of the rim | legibility on white |
| Default Forum format | the tall one, 143 x 226 | L7: Forums are tall boxes side by side; the kit also has a horizontal and a square one, reachable by resize |
| Icon sizes, label font range 8 to 14, dash patterns, Capability radius | placeholders to adjust on screen | the kit gives none (section 8 of the norm: no absolute rule) |
| Minimum size 40 by 40 | icon plus margins | none in the norm |
| Default alignment of labels | left on the three horizontal bars, centered elsewhere (read on the kit images: bars have a top-left label, the other shapes a centered one) | the norm says only "label at the top" (V4); to try on screen by the owner |
| Layer ranks | steps of 10, Post-it at 100 | room for later layers |

## Risks / Trade-offs

- [The vertical bars are 56 wide, which is narrow for a label] → a font from 8 and a break at the edge only for a word that does not fit at 8; the kit puts the label on two lines in the same width. A test types "Facilitation" and checks that it fits.
- [The default alignment of a label may not feel right in use] → it is one value per kind in the table (`TextSpec.align`) and the owner will test it; changing it moves no stored text, since an alignment is written in the text when it is typed.
- [The clamp of a member's resize is the most complex change in the core, and adds a second setting to the file] → native test first with a Base and a Crew, then the replay fixture; fall back to the owner (see D7) rather than drop it.
- [The palette takes room on a small window] → two columns, scrolling, and a clamp of the text toolbar; the width is about 96 px.
- [Twenty-three inline SVG icons in the DOM slow a big diagram] → icons are parsed once and cloned; a Base-level diagram holds tens of shapes; the fluidity test at baseline size (200 shapes) is re-run with Crews and Forums mixed in.
- [Placeholder pictograms look unlike the kit] → known, documented in `assets/pictos/README.md`; replaced before the first public release.

## Migration Plan

No migration: nothing to carry over. Rollback is a revert of the change. Work on the branch `change/unfix-shapes-icon-toolbar`.

## Open Questions

- Rename `crewBar` (and `base`) to descriptive keys later? Deferrable: the specs do not depend on the keys; it costs a regeneration of the parity fixtures.
- French wording of the type names (a dictionary change only).
- Whether the Base should one day be resizable (not here: the kit offers three sizes and the footprint rule would need a rule for members).
