# Design

## Context

See `proposal.md` for the motivation and `specs/` for the requirements. The current state that shapes the approach (the changes `investment-stars`, decision 0047, and `lifecycle-badges`, decision 0048, are merged and this change follows them):

- `crates/board-model/src/definitions.rs` holds one row per kind. A role is independent properties (contains, contained, hit area, `footprint`), read through `membership::{role_of, contains, contained, is_base}`. The star and badge rows (rank 80, contained, contain nothing, `keep_square`, `footprint: false`, `Family::Annotation`) are the model for a team row, and no rule needs to change for containment, footprint or layer.
- `ResizeSpec.keep_square: bool` is read in three places: the resize clamp (`editor_resize.rs`), the member scaling (a shape that keeps its square also keeps its size when its Base is scaled) and the size commands (`compose.rs`). It is the one thing that does not fit a two to one box.
- The star toolbar (`src/app/StarToolbar.tsx`) lists the definitions of `Family::Annotation` that are not `numbered`; the core command `set_star_kind` calls `change_kind(Family::Annotation, false, wanted)`, which also refuses a `numbered` target. The badge has its own toolbar and number command. The three annotation families therefore need a way to stay apart.
- The Annotations group of `paletteGroups` is filtered on `Family::Annotation` and holds two tiles. A tile draws the figure of its kind (`Tile.tsx`; the badge tile draws the badge of the first stage with the figure shared with the board).
- `unfix/cartes/README.md` holds the four cards and their texts (EN and FR). The images are in `unfix/cartes/en/teaming-options/` and `fr/`; they are documentation only and are never bundled (AGENTS.md; the one exception is the official cards in `assets/cards/`, decision 0027, which this change does not use).

## Goals / Non-Goals

**Goals:**

- Four rows of the table, one `Team` primitive that carries the two axes of the cards, and rules that read the definition and never a key: a fifth option would be a new row.
- A stamp behaves as a star for containment, footprint and layer with no new rule.
- A box that keeps a ratio, generalized from the square, so that stars, badges and teams share one rule.
- The toolbar reuses the pattern of the star toolbar; the type change is in place and is one undo step.
- No format change: the kind key is the whole of what is written.

**Non-Goals:**

- Any unFIX rule on teaming options: which option fits which team, one stamp per team, a stamp attached to a Crew or a Turf. The user is free to do anything, no warning, no validation.
- Automatic placement next to a Crew name or on a Turf; a link with the cards; a legend; the Participation Levels and Time Commitments cards (A6 lists them too, and they are not in this change).
- Any image of the cards in the app. The drawing is vector.
- Nothing shell-dependent: no `HostAdapter` function, no Electron main-process code, no change of the `.ttufx` codec. The page and the editor draw and edit stamps; the shell only moves bytes.

## Decisions

### D1: four rows, one primitive, one family of their own

`definitions.rs` gains four rows `teamSteady`, `teamDynamic`, `teamMission` and `teamLiquid` (name keys `kind.teamSteady` and so on). A row states: not a container, contained, hit on its surface, layer 80, default size 56 by 28, a black outline in its style and a white fill, no text, no pictogram, no shadow, no rotation, a resize part with a minimum of 32 by 16 and a ratio of 2 (D3), `footprint: false`, `in_palette` true for `teamSteady` only. The two axes of the cards are data of the primitive: `Primitive::Team { dashed: bool, long_arrows: bool }`, so that the page draws from the table and the table is the only place that knows which kind is which: Steady `{ dashed: false, long_arrows: true }`, Dynamic `{ true, true }`, Mission `{ false, false }`, Liquid `{ true, false }`.

The rows take a new `Family::Teaming`, not `Family::Annotation`. The star toolbar, `change_kind` and the star session filter on the family, and the badge is already told apart by `numbered`; a third member of the family would need a third exclusion in each of those places. A family of its own makes `change_kind(Family::Teaming, false, wanted)` work unchanged and leaves the star code untouched. The palette group is the cost: `paletteGroups` puts the families `annotation` and `teaming` in the one group named Annotations (one line, with its Vitest).

Alternative rejected: one `team` kind with `dashed` and `longArrows` fields on the shape. It would put the type in the document, need a migration story, and make the type change a field edit; the stars and the Base types already show that a type is a kind. Alternative rejected: reading the two axes from the key. A rule reads the definition, never the key.

### D2: the figure is a primitive, not an image

The board draws a team stamp from `Primitive::Team`, in the box of the shape (width `w`, height `h`, centre `c`), with these proportions, editor choices where `unfix/` is silent and named in `figure.ts`:

- **Circle.** Centred, diameter `0.75 h` (21 at the default size), filled white (`#ffffff`) so that the dots stay readable on any Crew, outlined in black. The outline is plain, or dashed with a dash and a gap of `0.1 d` each for a dashed kind (`d` the diameter; `stroke-dasharray` scaled with the box). The cards draw the dashed circle with no fill; the white fill is the only departure and keeps the four kinds readable on a Crew bar.
- **Dots.** Four black discs of diameter `0.16 d` at the corners of a square rotated by about 20 degrees, inside the circle, the same for the four kinds. The card of the Steady Team draws four dots and the Liquid card three; the count carries no meaning on the cards, so one pattern is used and the only differences between the four stamps are the two axes the tests read.
- **Arrows.** A black shaft of thickness `0.08 h` ending in a triangular head of length `min(0.3 h, 0.6 L)` and base `0.3 h`, pointing away from the circle, one on each side. A long arrow has the length `L` of the free side space, from the circle to the edge of the box: `(w - 0.75 h) / 2`, 17.5 at the default size. A short arrow is `0.4 L`, 7 at the default size (the cards: about 77 against 190 pixels on the card 114, 0.4 of a long arrow). So the long arrows touch the edges of the box and the box is the hit area, the selection outline and the footprint of the shape.

Each part is drawn with a `data-part` (`team-circle`, `team-dot`, `team-arrow`) so that the tests read the drawing and never a pixel: the circle carries `data-dashed` and the dash pattern attribute only when dashed, each arrow carries `data-length` (document units) and `data-side` (`left` or `right`). The figure is shared with the tile and the toolbar buttons (D6); it takes the box of its consumer, so a 32 pixel tile shows it letterboxed at two to one.

A Vitest checks the geometry for the four kinds and for a resized box (84 by 42): the arrow lengths, the 0.4 ratio, the dots inside the circle.

### D3: the ratio is a flag of the resize part, generalized from the square

`ResizeSpec.keep_square: bool` becomes `ResizeSpec.keep_ratio: Option<f64>`, the width over the height (a field of the model that is generated to TypeScript like the others): `Some(1.0)` on the four stars and the badge, `Some(2.0)` on the four teams, `None` on every other row. `resize.rs` applies it before the minimum, the magnet and the guides:

- a **corner** handle keeps the opposite corner and takes the width along the diagonal (the rule Shift already gives a corner), the height following the ratio;
- a **side** handle on the left or right keeps the opposite edge, takes the width asked and grows the height equally on both sides of the vertical centre; a **top or bottom** handle does the same on the other axis;
- the minimum is checked on both sides at once, so that the box stays at the ratio: 32 by 16 for a team (the minimum of the row, `min_w` and `min_h` in the ratio).

The two readers that only ask "does the kind keep its size when its Base is scaled" and "do the size commands skip it" read `keep_ratio.is_some()`: the behaviour of the stars and the badge does not change, and a team stamp follows them with no new rule. The star scenarios of `investment-stars` and `lifecycle-badges` are unchanged; the existing tests that name `keep_square` are edited to the new field with the same intention, and the reason is written in the commit message.

Alternative rejected: a second flag `keep_two_to_one`. A ratio is one number, and a third annotation with another ratio would otherwise need a third flag.

### D4: containment, footprint and layer are the star's

The role of a team stamp is `contained: true, contains: false, hit: Surface`, `footprint: false`, layer 80, as the star row says. Nothing in `membership.rs`, `shape-lifecycle` code or `unfix-shapes` code changes: the tests of the new capability prove that the definition flags are enough. A stamp keeps its size when its Base is resized (D3). The brief says "paint layer with the avatars": rank 80 is the rank of the avatars, the stars and the badges, so the newest of them is in front. The rank 90 stays reserved.

The brief is silent on the footprint. A team stamp is an annotation drawn next to a team, like a star, so it adds nothing to the footprint of a Base (B2, `unfix/17-regles-implicites.md`): an annotation must not stop a Base against another one.

### D5: the toolbar is the star toolbar's pattern

`src/app/TeamToolbar.tsx` is built like `StarToolbar.tsx`: shown for exactly one selected team stamp with no gesture running, above it or below it when there is no room, kept inside the board, 12 screen pixels from the edge it faces. It holds four type buttons in the order of the cards, each drawing the figure of its kind (D2) and carrying the `aria-pressed` of the current kind, and sends `setTeamKind` to the core, which calls `change_kind(Family::Teaming, false, wanted)`. The entry is a `Modify` on the same id, so undo and redo give the kind back, and a press on the current kind adds no step, the property the Base and the star toolbars already have. The session (`TeamSession`: id, kind, box) is built by the gateway from the `Delta` selection and the table, with no new field in the `Delta`, on the same pattern as `starSession`. The test ids are `team-toolbar` and `team-type-<key>`. The star session keeps filtering on `family === 'annotation' && !numbered` and so never sees a team.

### D6: the tile, the group and the names

`paletteGroups` puts the families `annotation` and `teaming` in the Annotations group (D1); the tiles follow the order of the layer ranks, then of the table, so the group is the star, the badge, then the Steady Team (the rows are in that order in the table). The tile test id is `palette-teamSteady`, and the tile draws the figure of the Steady Team, the same as the board (the pattern of the badge tile, `Tile.tsx`): no pictogram file, so `assets/pictos/` and its README do not change, and the tile has no disc.

The names are keys: `kind.teamSteady`, `kind.teamDynamic`, `kind.teamMission`, `kind.teamLiquid`, the toolbar name and the group (unchanged). English: the titles of the cards 111 to 114 ("Steady Team", "Dynamic Team", "Mission Team", "Liquid Team"). French: the brief points at the French titles of `unfix/cartes/README.md` (Stable, Dynamique, À mission, Fluide). Used alone they are adjectives with no noun in a tooltip ("Stable"), and the cards carry the noun in the header "Composition d'équipe". The names are therefore "Équipe stable", "Équipe dynamique", "Équipe à mission", "Équipe fluide": the card titles plus the noun that the English titles carry. The toolbar is named "Teaming option" and "Composition d'équipe", the card header and the French set name. As for the stars and the badge, a team stamp is not a Base, Crew, Turf or Forum and is translated; the rule that a name carries the term of its family does not apply. Each name is one dictionary key, easy to change.

### D7: choices where the brief is silent

- **Default size and minimum.** 56 by 28 as the brief says, and 32 by 16 (the same ratio, a stamp whose circle is 12 units wide at the minimum). A stamp has no maximum.
- **A stamp is hit on its box.** Simplest, and a thin arrow stays easy to grab (as the star and the badge).
- **The circle is filled white.** See D2.
- **Four dots in every kind.** See D2.
- **The type change is not limited.** Any of the four buttons reaches any kind; Steady is the one the tile creates.
- **No teaming option on the palette beyond Steady.** The brief says one tile; the three others are reached from the toolbar.
- **Scenario names kept.** As in the two previous changes, the delta of a requirement may not drop a scenario name, so the scenarios `The table holds 32 kinds`, `The palette shows the five groups in order` and `The palette holds no laser pointer tile` keep their historic names with new bodies (41 kinds, 28 in the palette, three tiles in the Annotations group). The tests carry the same names and the body of the test follows the spec.
- **A6 of the norm.** `unfix/02-lire-le-schema.md` says the Teaming Options are cards and not diagram shapes. The owner's brief makes them stamps; `unfix/` is read-only and the specs say it is an editor choice. The decision record written at apply time notes the departure.
- **Footprint.** See D4.

## Risks / Trade-offs

- `keep_square` becomes `keep_ratio` on the model and in the generated types: every reader, test and struct literal that names it changes in one commit. The three readers are few and listed in Context.
- A two to one drawing is wider than the square tile of the palette: the tile shows it letterboxed, smaller than the star and badge tiles. It is a drawing; no behaviour depends on it. The toolbar buttons have the same letterboxing.
- A 56 by 28 stamp is dense: four dots of 3.4 units in a 21 unit circle and arrows of 7 units. The user enlarges it; at 32 by 16 the figure is a drawing and not a reading aid.
- The white fill of the circle departs from the cards. It is one value in the figure and a choice the owner can reverse.
- A stamp that does not follow a resize of its Base can drift out of its Crew if the Crew is scaled; this is the avatar, star and badge behaviour and the user can drag it back.
- A new `Family::Teaming` touches every exhaustive match on `Family`; the compiler lists them.
