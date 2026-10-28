# Design

## Context

See `proposal.md` for the motivation and `specs/` for the requirements. The current state that shapes the approach:

- `crates/board-model/src/definitions.rs` holds one row per kind. A role is three independent properties (contains, contained, hit area), read through `membership::{role_of, contains, contained, is_base}` (decision 0028). The layer rank is `ShapeDef.layer`, read at creation to place the shape in the paint order. The avatar rows (rank 80, contained, contain nothing, no resize) are the closest model for a star.
- The Base toolbar (`src/app/BaseToolbar.tsx`) renders a session the gateway builds from the `Delta`; every button sends one command, and the core makes the one history entry (`Editor::change_kind` in `editor_base.rs`, shared by the Base and the Turf toolbars through a `Family`).
- The palette is built from the table by the pure `paletteGroups` of the page (decision 0032): five groups, tiles of the kinds whose `in_palette` is true.
- Resize is generic (`resize.rs`, `editor_resize.rs`): a minimum from `ResizeSpec`, Shift keeps the ratio on a corner. No kind locks its ratio today.
- The footprint of a Base is its outline plus everything it contains at every depth (B2), and a marker is the one thing left out (`membership.rs`).
- `unfix/cartes/` holds no Investment Horizons folder: the horizon cards 107 to 110 are described in `unfix/07-annotations-du-schema.md` (section 1) and `unfix/11-complements-librairie-patterns-fr.md`, which are the sources of the names below.

## Goals / Non-Goals

**Goals:**

- Four stars as four rows of the table, and a rule that reads the definition, never a key: a fifth horizon, or a badge, would be a new row.
- A star behaves as the avatar does for containment, so nothing new is invented for "follows its Crew".
- The star toolbar reuses the pattern and the in-place change of kind of the Base toolbar.
- No format change: the kind key is the whole of what is written.

**Non-Goals:**

- Lifecycle badges (A3 to A5), Teaming Options and the other annotation families: a later change; the rank 90 stays reserved for the badges.
- Any unFIX rule on stars (do not mix Disruption with the other horizons, `unfix/07-annotations-du-schema.md`): the user is free to do anything, no warning, no validation.
- Automatic arrangement of the stars next to the name of a Crew, a link between a star and the pattern card, a legend.
- Nothing shell-dependent: no `HostAdapter` function, no Electron main-process code, no change of the `.ttufx` codec. The page and the editor draw and edit stars; the shell only moves bytes.

## Decisions

### D1: four rows, one family

`crates/board-model/src/definitions.rs` gains four rows `starMaintenance`, `starImprovement`, `starExtension`, `starDisruption` (name keys `kind.starMaintenance` and so on) in a new `Family::Annotation`, so that the toolbar command can say "of the same family" as the Base and the Turf toolbars do. A row states: not a container, contained, hit on its surface, layer 80, default size 28 by 28, a fill (`#c20606`, `#c29506`, `#1cc206`, `#0633c2`) and a black outline in its style, no text, no pictogram on the board, no shadow, no rotation, a resize part with a minimum of 16 by 16 and `keep_square: true`, `footprint: false`. A `letter` on the row (`M`, `I`, `E`, `D`) is data of the kind. `in_palette` is true for `starMaintenance` only.

Alternative rejected: one `star` kind with a `horizon` field on the shape. It would put the type in the document, require a migration story and break the rule that a kind is a row; the Base and the Turf already show that a type is a kind.

### D2: the figure is a primitive, not a pictogram

The board draws the star from a new `Primitive::Star8` (8 points, inner radius 0.7 of the outer radius, one point up) inscribed in the box, filled with the style fill and outlined in black, with the letter drawn by `scene.ts` in white, centred, at 55 % of the box height, in the font of the interface. The inner ratio and the letter size are drawing choices where `unfix/` is silent, and are named in `figure.ts`. The board never depends on an image: the tile and the buttons of the toolbar use the pictogram of D7, the shape uses the primitive.

### D3: the square is a flag of the resize part

`ResizeSpec` gains `keep_square: bool`, true on the star rows. `resize.rs` applies it before the minimum: a corner handle takes the side along the diagonal (the rule Shift already gives), an edge handle takes the side on its axis and grows the other axis equally on both sides of its centre. The guides and the magnet run after, on the final square box, as for any resize. A rule reads the flag, never the key. The size commands of `selection-composition` skip a shape whose definition has the flag, as they skip an avatar, so no command makes a star a rectangle.

### D4: containment is the avatar's, the footprint is a flag

The role of a star is `contained: true, contains: false, hit: Surface`, so `parent_for`, the drop, the paste and the open (decision 0028) give "a star on a Crew bar follows it, and not the Crew bar below" with no new code. A star keeps its size when its Base is resized, as an avatar does (decision 0022), (decision 0022: avatars keep their size when their Base is scaled). The one new property is `footprint: bool` on the role: the footprint code in `membership.rs` skips a shape whose definition says false, where today it skips a marker by a special case; the two cases become one test. `footprint` is true on every other row.

### D5: the toolbar is the Base toolbar's pattern

`StarToolbar.tsx` is built like `BaseToolbar.tsx`: shown for exactly one selected star with no gesture running, above the star or below it when there is no room, kept inside the board, 12 screen pixels from the edge it faces. It holds the four type buttons, each with the pictogram in the colour of its kind and the `aria-pressed` of the current kind, and sends `setStarKind` to the core, which calls `change_kind(Family::Annotation, false, wanted)`. The entry is a `Modify` on the same id, so undo and redo give the kind back, and a press on the current kind adds no step, the same property the Base toolbar already has. The test ids are `star-toolbar` and `star-type-<key>`.

### D6: the group Annotations and the names

`paletteGroups` gains a sixth group `palette.family.annotation` (`data-testid="palette-group-annotation"`), after the Avatars, filtered on `Family::Annotation`; it holds one tile, since only the Maintenance star is `in_palette`. The names, from the horizon cards (`unfix/07-annotations-du-schema.md`, section 1; the French library, `unfix/11-complements-librairie-patterns-fr.md`): "Maintenance star", "Improvement star", "Extension star", "Disruption star", and "Étoile Maintenance", "Étoile Amélioration", "Étoile Extension", "Étoile Disruption". The French card says Disruption although the French library text says Perturbation, and the card wins (`unfix-model`). Star is not an unFIX term and is translated; the rule that a name carries the term of its family does not apply to a star, whose name carries its horizon.

### D7: the pictogram

The tile and the four buttons show a star pictogram tinted with the colour of the kind. The apply step picks the closest open-license 8-point glyph among the sets already recorded in `assets/pictos/README.md` (Lucide ISC, Tabler MIT); when none has eight points it takes the 5-point `star` and records that the board shape, not the pictogram, is the 8-point star of A1. The file is `assets/pictos/star.svg`, its row goes in the README table, and the tile has no disc (the star is the tile).

### D8: choices where the brief is silent

- The default size is 28 by 28 as the brief says; the avatar default is 20 by 20, so the star is slightly larger than an avatar. The number of the brief wins over the wording "smaller than an avatar".
- The brief gives the star the layer "just above the Crews (with the avatars)": it takes rank 80, the rank of the avatars, so a star and an avatar stack in order of creation. The rank 90 stays reserved.
- A star is hit on its box, not on the polygon: simplest, and a small star stays easy to grab.
- Escape, Shift and Alt behave on a star as they do on any resize; a star has no maximum size.
- The scenario names "The table holds 32 kinds" (`shape-definitions`) and "The palette shows the five groups in order" (`icon-toolbar`) keep their historic names, because the delta of a requirement may not drop a scenario name; their bodies now say 36 kinds and six groups. The tests carry the same names and the body of the test follows the spec.

### D9: choices made while applying

- The pictogram is an original drawing (`assets/pictos/star.svg`, MIT), recorded in `assets/pictos/README.md`: Lucide and Tabler hold only 5-point stars, so no open-license 8-point glyph was available offline. The board shape is the 8-point polygon of D2 in every case.
- A shape keeps its size when its Base is scaled when its resize part says `keep_square` (the same flag as the square); no second flag was added for "fixed size". If another kind ever needs one without the other, the part gets a field then.
- The clamp of a resize reads `role_of(shape).footprint` (the definition) for the other shapes, so that only the stars leave it there; a marker keeps exactly the behaviour it had in a resize. Moves, compositions, copies and the marker stop read `in_footprint` (marker and stars).
- The field `letter` is optional on the row (`ShapeDef.letter`), and `Role.footprint` is part of the role, as decided in D4.
- The toolbar session (`StarSession`) is built by the gateway from the `Delta` selection and the table, with no new field in the `Delta`.
- The tile is the pictogram alone (no figure, no disc): the figure of a star on the board has a letter, which a 32 pixel tile cannot hold.

## Risks / Trade-offs

- A new `keep_square` and `footprint` on the definitions touch every row of the table: the model tests that list the rows change in the same commit.
- An 8-point figure is new to `scene.ts` and `figure.ts`: the e2e tests read the drawing by `data-part` and the fill, never a pixel; a Vitest test checks the polygon points.
- A star that does not move with a resize of its Base can drift out of its Crew if the Crew is scaled; this is the avatar behaviour and the user can drag it back.
- Equal rank with the avatars means a star created later is in front of an avatar placed earlier on the same Crew; the user changes the order by hand where the editor allows it.
