# 0037 — The colour of a Post-it

- **Date**: 2026-10-27
- **Status**: Accepted pending the owner's review of the chosen values (the six pastel colours, the
  0.8 factor of the border)
- **Change**: `postit-colors` (issue #74, eleventh change of the UI batch 2026-10-26)
- **Builds on** 0023 (the fill of a Base is an optional shape field), 0036 (the secondary palette)
  and 0035 (the Post-it turns). Amends the placeholder colours of `rich-post-it`.

## Context

The fill and the border of a Post-it were one placeholder pair of the editor, `#fff3a0` and
`#d9c24a`, written in the row of the kind in `crates/board-model/src/definitions.rs`: `unfix/`
defines no Post-it (V1 to V11, `unfix/02-lire-le-schema.md`). In a workshop the user sorts notes by
colour — facts, ideas, risks, decisions — and the usual Post-it colours are yellow, pink, green,
blue, orange and grey. The drawing also had one rule for a fill: a kind whose definition gives none
(the four Bases) draws the fill of its shape, and every other kind ignores the field.

## Decisions

1. **The colour is the `fill` of the shape, and the command of the Base serves both.** `Shape.fill`
   is already an optional string written only when set, read back character for character and
   carried by the copy, the paste and the file, so nothing changes in `document.json`, the format
   version stays 1, and a document without a coloured note is written byte for byte as before. A
   second field (`color`) was rejected: two fields meaning a colour of the surface, two serializers
   and a second set of file and clipboard scenarios. `Input::SetBaseFill` becomes `Input::SetFill`,
   `Editor::set_base_fill` becomes `set_fill`, and the private helper
   `change_shape_of_family(family, …)` becomes one `change_shape(accepts, …)` that takes a predicate
   on the definition; `set_base_kind` and `set_turf_kind` pass their family, the fill passes the
   fill source of decision 2. The rules of the Base are reused as they are: one history entry,
   nothing during a gesture or an open text, and nothing for the value the shape already holds (an
   empty string is read as no fill).
2. **A kind declares how its fill and the fill of its shape combine.** `Style` gains
   `fill_source: FillSource`, which is `Kind` (the colour of the kind; a fill held by the shape is
   kept but not drawn — a Crew, a Forum, a Turf, an avatar, a free text), `Shape` (the fill of the
   shape alone — the four Bases) or `ShapeOrKind` (the fill of the shape, or the colour of the kind
   while the shape holds none — the Post-it). `outline(fill, …)` derives the first two from
   `fill.is_none()`, so the four Bases and every kind that owns a colour need no edit; the Post-it,
   the avatar and the free text set it explicitly. A boolean (`fills_from_shape`) was rejected: it
   names one behaviour for two needs and would leave the Bases to a second rule. A Rust test asserts
   the mode of all 32 kinds, so a future row cannot leave it undefined.
3. **Six pastel colours, yellow first, with their contrast measured.** `src/app/colors.ts` holds
   `POST_IT_COLORS`, next to the twelve disc colours:

   | Swatch | Fill | Border | Contrast with `#1f1f1f` |
   |---|---|---|---|
   | Yellow `post-it-color-yellow` | the default of the kind, `#fff3a0` | `#d9c24a` at the default, `#ccc280` if a file sets it | 14.6:1 |
   | Pink `post-it-color-pink` | `#ffd1dc` | `#cca7b0` | 12.1:1 |
   | Green `post-it-color-green` | `#c7e9b8` | `#9fba93` | 12.4:1 |
   | Blue `post-it-color-blue` | `#bfdcf5` | `#99b0c4` | 11.6:1 |
   | Orange `post-it-color-orange` | `#ffd8a8` | `#ccad86` | 12.3:1 |
   | Grey `post-it-color-grey` | `#dcdcdc` | `#b0b0b0` | 12.0:1 |

   Yellow carries no hex of its own: the default lives once, in the definition, and the gateway
   hands the session `defaultFill` so that the swatch and a new note cannot drift. The six fills
   stay far above the 7:1 the spec asks for the text of the kind, `#1f1f1f`, and they are much
   lighter and less saturated than the solid fills of the six Crew types, so a note is never
   mistaken for a Crew type, which is how a type is read (V2, `unfix/02-lire-le-schema.md`).
4. **The border is computed from the fill and never stored.** `darkerTone(fill)` multiplies each
   channel of a `#rrggbb` by 0.8 and rounds it; `figure` reads it, so the page has one rule and the
   border is a drawing of the fill, not a second choice: it is never written, never in the history
   and never copied. The step is the one the placeholder pair already had (1.58:1 between
   `#d9c24a` and `#fff3a0`), so the border reads the same on every colour, and the owner can retune
   the factor without touching a document. A value the page cannot read as a six-digit hex (a named
   CSS colour written by hand) keeps the border of the kind and is still drawn. A second value per
   swatch was rejected: the lookup would be needed anyway for a colour read from a file.
5. **Choosing Yellow removes the fill.** Yellow sends no colour at all, exactly as Automatic removes
   a text colour and White removes a disc colour. A Post-it left alone therefore writes no field,
   "the current colour adds no step" holds by the equality check of the core with no special case,
   and choosing Yellow on a coloured note is one step that gives the default back.
6. **A dedicated palette, and a Color button for a Post-it only.** `src/app/PostItColorPalette.tsx`
   is built on `SubPalette`, `IconButton` and `FillSwatch` — a small sheet rather than a disc,
   because a Post-it is a filled surface — with its own test ids (`post-it-color`,
   `post-it-color-palette`, `post-it-color-<name>`) so that a test never confuses it with the twelve
   text colours. `PostItToolbar` puts it before the Font button and draws it only when the fill
   source of the kind is not `Kind`, so the free text keeps its two buttons. The gateway's
   `TextSession` carries `fill`, `defaultFill` and `fillable`, memoized as before. Extending
   `ColorPalette` (disc swatches, an Automatic entry, twelve colours) or reusing `FillPalette` (its
   "No fill", which a Post-it never has) was rejected; the eight keys `postIt.*` were added to both
   dictionaries.
7. **One fill, one border, one place to read them.** `scene.ts` reads the fill source, passes the
   fill of the shape to `figure`, writes `data-fill` on the group and the fill and the stroke on the
   `data-part="body"` element, and reads the surface of the shadow from the same colour. The tests
   read those attributes and never the pixels: the e2e scenarios of `post-it` read the body, compare
   the border channel by channel and compute the contrast of the text; `colors.test.ts` pins the
   table, `darkerTone` and the contrast of the five colours it holds. The palette tile of the
   Post-it passes no fill, so it keeps drawing the defaults of its kind.
8. **Nothing shell-dependent, and no parity fixture changes.** No gesture moves: a press on the
   palette is already ignored by the board, a choice is one command, and the clipboard copies the
   shape record while the file writes the `fill` field, so the colour travels with no new code
   there. Nothing goes through the `HostAdapter`, the preload, the IPC handlers, the application
   menu or the windows, and no fixture of `crates/board-core/tests/fixtures/` records a coloured
   note.

## Consequences

- A document written before this change opens with every Post-it in the yellow of its kind, drawn
  exactly as today, and its first save writes the same bytes; no migration and no format bump.
- Undo, redo, a duplicate, a copy, a paste, a save and an open keep the colour with the field they
  already carried; the new scenarios of `undo-redo`, `clipboard` and `document-file` prove it.
- A `fill` written by hand on a Crew, a Forum, a Turf, an avatar or a free text stays kept and
  undrawn, as `document-file` already said of a kind whose drawing has no fill.
- The third button of the shared toolbar changed two existing assertions of `post-it.spec.ts` (the
  list of its button ids and its count); their intention did not change.
- The automatic legend and the export are not built yet (`docs/open-questions.md`) and are not
  concerned by the colour of a note.
