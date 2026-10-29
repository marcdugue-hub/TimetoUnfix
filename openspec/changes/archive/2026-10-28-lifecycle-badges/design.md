# Design

## Context

See `proposal.md` for the motivation and `specs/` for the requirements. The current state that shapes the approach (the change `investment-stars`, decision 0047, is merged and this change follows it):

- `crates/board-model/src/definitions.rs` holds one row per kind. A role is independent properties (contains, contained, hit area, `footprint`), read through `membership::{role_of, contains, contained, is_base}`. The star rows (rank 80, contained, contain nothing, `keep_square`, `footprint: false`, `Family::Annotation`, `in_palette` only for the Maintenance star) are the model for the badge row, and no rule needs to change for it.
- `Shape` (`crates/board-model/src/lib.rs`) already carries optional per-instance fields written only when set (`angle`, `text`, `avatar`, `fill`, the disc colour, the font, the text box): a document that has none is written as before. A numeric field `number` is one more of them.
- The star toolbar (`src/app/StarToolbar.tsx`) renders a session the gateway builds from the `Delta`; every button sends one command and the core makes the one history entry (`Editor::change_kind` in `editor_base.rs`). The number change is not a change of kind, so it is a command of its own that modifies the same shape in place.
- The Annotations group of `paletteGroups` holds the Maintenance star tile; the group is filtered on `Family::Annotation` and the tiles follow the order of the layer ranks, then of the table.
- `unfix/cartes/README.md` does not hold the lifecycle cards (090 to 099): they are described in `unfix/07-annotations-du-schema.md` (section 2, with `unfix/images/cartes-lifecycle-stages.png`) and their French titles are in `unfix/11-complements-librairie-patterns-fr.md`. Those are the sources of the names, the icons and the colours below.

## Goals / Non-Goals

**Goals:**

- One kind and a number, so that "not limited to 10" is a property of the model and not a table of ten kinds.
- The badge behaves as a star for containment, footprint, ratio and layer, with no new rule: only the definition flags are read.
- The toolbar reuses the pattern of the star toolbar; the number change is in place and is one undo step.
- A document setting is optional: one optional field, the format version stays 1, an older file reads unchanged.

**Non-Goals:**

- Any unFIX rule on badges: stages in order, one stage per stream, the badge at the right end of a Value Stream Crew. The user is free to do anything, no warning, no validation.
- Automatic placement at the end of a Crew or on the edge of a Turf (A5, A6 leave it to the drawing; `unfix/` writes no anchoring rule).
- Teaming Options and the other annotation families, links with the stage cards, a legend.
- Nothing shell-dependent: no `HostAdapter` function, no Electron main-process code, no change of the `.ttufx` codec beyond reading one more optional field of a shape. The page and the editor draw and edit badges; the shell only moves bytes.

## Decisions

### D1: one row, one number

`definitions.rs` gains the row `lifecycleBadge` (name key `kind.lifecycleBadge`) in `Family::Annotation`: not a container, contained, hit on its surface, layer 80, default size 28 by 28, a resize part with a minimum of 16 by 16 and `keep_square: true`, `footprint: false`, no text, no pictogram of its own on the board, no shadow, no rotation, `in_palette: true`, and a new property `numbered: true` on the row (a `false` on every other row) that says that the shapes of the kind carry a number. `Shape` gains `number: Option<u32>`, written only when set (`skip_serializing_if`), `tsify(optional)`, with the avatar-style comment. The core reads `numbered` and never the key.

Alternative rejected: ten kinds `lifecycleStage1` to `lifecycleStage10`. It cannot say "above 10", needs a kind change to renumber, and repeats the badge ten times in the table. Alternative rejected: the number as the text of the shape. The badge carries no text and the number is a value that the next-number rule reads, not words.

The stage table (number, name key `stage.<n>`, icon key, colour) is data of `board-model`, in a new `stages.rs` with `fn stage(number: u32) -> Option<Stage>` returning `None` above 10; the page gets it through the generated types (the same way as the table of definitions) and draws from it, so that the colours and the icons are written once.

### D2: the next number is computed, not stored

At creation from the tile the core gives the new shape of a `numbered` kind `max(number of every shape of that kind) + 1`, or 1: one scan of the shapes, at the moment of the creation, inside the same command and the same history entry as the creation. Nothing is stored, so deleting, undoing the creation and opening a file give the next number with no extra state. Pasting and duplicating copy the shape as it is, number included, and never call that code. A `numbered` kind written without a `number` reads as 1 (the field is optional), and the scan counts that 1.

### D3: the number is set by a command, in place

A new input `SetBadgeNumber { id, number }` calls `Editor::set_number`, which checks that the shape is `numbered` and that the number is an integer of 1 or more, changes the field of the same shape (same id, position, size, parent and place in the paint order) and records one `Modify` entry, or nothing when the number is the same. The plus and minus buttons send `number ± 1` (minus is disabled at 1, so the core never sees 0 from them); the typed value is sent as it is after the page has refused what is not valid (the core refuses it too, defence in depth). A refused command adds no entry. Undo and redo are the generic ones.

### D4: the drawing

The board draws a badge from its number and the stage table, in a new primitive `Primitive::Badge` of the table (the drawing code reads the primitive, not the key): a disc of diameter 0.8 of the box, centred, filled with the stage colour (`#333333` above 10), with the number in white, bold, in the font of the interface, centred on it. The font size is 0.5 of the disc diameter for one or two digits, 0.4 for three and 0.3 for four or more, so that a number of any length stays inside the disc; a number of five digits or more is not cut. For the numbers 1 to 10 the stage icon is drawn as a round white disc of diameter 0.36 of the box, whose centre is the point of the edge of the main disc at the bottom left (225 degrees), holding the dark pictogram of the stage. The disc and the icon fit in the box, so that the box is the hit area, the selection outline and the footprint of the shape. The proportions, the font sizes, the position of the icon and the white icon disc are drawing choices where `unfix/` is silent: A3 says "touching its edge", E1 and E4 show the icon at the bottom left and E2 at the bottom right for one badge (`unfix/15-kit-visuel-et-exemples.md`), so the bottom left is the default and the user can move nothing: the icon side is not configurable.

Each part is drawn with a `data-part` (`badge-disc`, `badge-number`, `badge-icon`) and the icon carries `data-icon` with its key, so that tests read the drawing and never a pixel. The tooltip is the `<title>` of the shape (the name of D6). A Vitest checks the geometry for 1, 10, 11 and 1234.

### D5: the toolbar is the star toolbar's pattern

`src/app/BadgeToolbar.tsx` is built like `StarToolbar.tsx`: shown for exactly one selected badge with no gesture running, above it or below it when there is no room, kept inside the board, 12 screen pixels from the edge it faces. It holds the minus button, a text input (`inputMode="numeric"`) and the plus button, with the test ids of the spec. The field keeps a local draft while it has the focus: it takes only figures and at most four, commits on Enter and on blur (one `setBadgeNumber`), refuses an empty value or 0 and shows the number of the badge again, and Escape drops the draft, shows the number again and puts the focus back on the board. Enter also puts the focus back on the board, so that the undo shortcut that follows undoes the commit and not the field. A key event from the field does not reach the board (the page already ignores shortcuts while an input has the focus, as for the text overlay; the apply step checks Delete, Backspace and the arrows). The cap of four digits is a limit of the field only: the model accepts any integer of 1 or more, and a file or a paste with a larger number is drawn as it is. The session (`BadgeSession`: id, number, box) is built by the gateway from the `Delta` selection and the table, with no new field in the `Delta`.

### D6: the tile, the group and the names

`paletteGroups` needs no new group: the Annotations group is filtered on `Family::Annotation` and now holds two tiles, the star then the badge (rank 80 for both, then the order of the table). The tile test id is `palette-lifecycleBadge`, and the tile draws the badge of the stage 1 with the same figure as the board. The names are keys: `kind.lifecycleBadge` ("Lifecycle badge", "Badge de cycle de vie"), `stage.1` to `stage.10` and the templates of the tooltip, the toolbar and its controls (see the delta of `i18n`). The English stage names are the card titles. The French names are those of the French library (`unfix/11-complements-librairie-patterns-fr.md`): Initiation, Exploration, Constitution, Validation, Stabilisation, Accélération, Cristallisation, Expansion, Conservation, Fin de vie. The brief points at the French cards, which are not in the folder `unfix/cartes/` (the lifecycle sets are only in the library, per `unfix/12-ce-que-les-cartes-precisent.md`); the library is the only French source in the repository, and the names are in two dictionary keys each, easy to change. As for the stars, Lifecycle badge is not an unFIX term and is translated; the rule that a name carries the term of its family does not apply.

### D7: the colours of 5, 6, 9 and 10

The observed colours (A4) are 1 `#610348`, 2 `#580361`, 3 `#100361`, 4 `#033d61`, 7 `#0e6103` and 8 `#566103`. The cards (`unfix/images/cartes-lifecycle-stages.png`) go through purple, indigo, blue, teal, green, olive, brown and dark red. The editor choices that keep the same darkness (every channel at 0x61 or lower, one channel at the maximum) and the same sweep of hue are 5 `#036153` (teal), 6 `#036118` (green), 9 `#613403` (brown) and 10 `#610303` (dark red). They are not requirements of the norm and a user who knows better replaces a row of the table. White on every one of them is above 7 to 1 for contrast. The neutral disc above 10 is `#333333` as the brief says.

### D8: the pictograms

Ten files `assets/pictos/badge-<stage>.svg` (`initiation`, `expedition`, `formation`, `validation`, `stabilization`, `acceleration`, `crystallization`, `expansion`, `conservation`, `termination`), each a single-colour dark pictogram on a transparent square, from the sets already recorded in `assets/pictos/README.md` (Lucide ISC, Tabler MIT): lightbulb, search, video, flask-conical, scale, trending-up or chart-line, banknote, globe, activity and a flag. Where no checkered flag exists in an open set (likely, as for the 8-point star), an original drawing is made and recorded, as `star.svg` was (MIT, "unFIX board"). Each row goes in the README table; no Microsoft Office icon is used. The same ten files are registered in `src/app/icons/keys.ts` and drawn inside the board (the figure) and in the toolbar tile.

### D9: choices where the brief is silent

- **Default and range.** The size 28 by 28 and the minimum 16 by 16 are the star's, so that a badge and a star sit side by side. A badge has no maximum.
- **A missing or invalid `number` on reading.** Absent reads as 1; a value that is not an integer of 1 or more, or a `number` on another kind, is ignored (not written back as an error). A file is never refused for it.
- **The same number twice.** Allowed: copy and paste keep the number (brief), and the user may type any number.
- **The badge is hit on its box.** Simplest, and a small disc stays easy to grab (as the star).
- **The field limit.** Four digits in the field, none in the model (D5).
- **Scenario names kept.** As in `investment-stars`, the delta of a requirement may not drop a scenario name, so the scenarios `The table holds 32 kinds` and `The palette shows the five groups in order` keep their historic names with the new bodies (37 kinds, 27 in the palette, the Annotations group with two tiles), and `A star is the only kind whose box stays square` is unchanged, the badge having its own scenario `A lifecycle badge keeps its box square like a star`. The tests carry the same names and the body of the test follows the spec.
- **"The Annotations tile".** In `icon-toolbar` and `investment-stars` it still means the first tile of the group (the Maintenance star); the badge tile is called the badge tile.
- **The group of the clipboard.** Copy, paste and duplicate clone the shape, so the field travels; the apply step verifies that no list of fields in `editor_copy.rs` leaves `number` out.

## Risks / Trade-offs

- A new field on `Shape` touches every struct literal of a shape in the crates and the tests; the model tests that list the fields and the rows change in the same commit, and the codec tests read and write one more optional field.
- A small disc with a number and an icon is dense at 16 by 16: the icon is 5.8 units wide there. It stays a drawing and the user enlarges it; no behavior depends on it.
- A badge that does not follow a resize of its Base can drift out of its Turf if the Turf is scaled; this is the avatar and star behavior and the user can drag it back.
- The next number scans the shapes at every creation: linear in the number of shapes, on a gesture that happens once per click, with no cost that matters at the size of a diagram.
- A typed field inside the canvas page is the first numeric input of a toolbar: focus and the board shortcuts need the care of D5, and a test covers Backspace, Escape and Enter.

## Choices made while applying

- **The stage table travels with the definitions.** `Definitions` gained `stages` (the ten `Stage` rows of
  `board-model/src/stages.rs`), so the page reads the colours and the icon keys from the model and
  writes none of them. `Stage.icon` is the file stem of the pictogram (`badge-initiation` ...).
- **A lenient reader for `number`.** `Shape.number` is read by a tolerant function: an integer of 1 or
  more is kept, anything else (0, negative, fraction, string, too large for 32 bits) reads as no
  number. `board-file` also drops a `number` found on a kind that is not `numbered`, on open and on
  paste (`drop_foreign_numbers`).
- **`SetBadgeNumber` carries the id.** The toolbar can commit a draft while the selection is already
  changing (a press on the canvas), so the command names the badge and does not read the selection.
- **The star toolbar and type command exclude `numbered` kinds**: both annotation families share
  `Family::Annotation`, so the star session, its buttons and `change_kind` filter on `!numbered`.
- **The commit of a typed number** also listens to a capture-phase `pointerdown` outside the toolbar,
  because the toolbar unmounts with the selection and a blur is not reliable then.
- **Keys of the field.** The window handler of the gateway returns for a key whose target is inside
  `[data-badge-field]` (after the file commands, which still work), so the board never sees
  Delete, Backspace, Escape or the arrows typed in the field.
- **The tile and the board share the figure.** `figure()` takes an optional `{ number, stages }` that
  only the `badge` primitive reads; the tile passes the first stage.
- **Accessible name.** The group of the badge carries `aria-label` and a `<title>` with the same name,
  redrawn when the language changes (the signature of the drawing includes the language).
