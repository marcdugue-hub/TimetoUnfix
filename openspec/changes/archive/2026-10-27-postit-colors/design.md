# Design

## Context

See `proposal.md` for the motivation and `specs/` for the requirements. The state this change
builds on:

- **The colors of a Post-it are a pair in the table.** `crates/board-model/src/definitions.rs`
  gives the `postIt` row `style: outline(Some("#fff3a0"), "#d9c24a", None)`, a placeholder of the
  editor: `unfix/` defines no Post-it. The scene draws the fill and the border of the *definition*
  for every kind whose definition has a fill; only a kind whose definition gives none (the four
  Bases) draws the `fill` of its shape.
- **The fill of a shape already exists.** `Shape.fill: Option<String>` is written only when set
  and read back character for character (base-toolbar, design D1; `document-file`), and the core
  command `SetBaseFill` sets it on the only selected Base through
  `Editor::change_shape_of_family(Family::Base, …)`, one history entry, nothing for the fill the
  shape already holds. The Base toolbar shows it behind one button (sub-palettes, design D4).
- **The Post-it shares the text toolbar with the free text.** `PostItToolbar` is drawn for the two
  Note kinds that carry text and grow (`def.text.grow`), positioned from the anchor box of the
  gateway's `TextSession`; it holds the Font and the Text color sub-menus, each opened in the
  secondary palette of `SubPalette`.
- **Layering.** `src/layering.test.ts` forbids the page from importing values of `src/core-pkg`
  outside `gateway.ts`; the gateway already holds the table of definitions, so the page can be told
  what a kind does without naming its key.

## Goals / Non-Goals

**Goals:**

- One field for the color of a Post-it, the one the Base already uses, so that the file, the
  clipboard, the history and the parity fixtures need no new mechanism.
- A table of definitions that says how a shape fill and a kind fill combine, read by both the
  drawing and the command, so that no rule names the Post-it.
- A palette and a command that reuse the components and the helper of the Base fill, and a color
  choice that is one undo step by construction.
- A drawing that stays honest: the same fill and the same border wherever a Post-it is drawn, and
  a test that reads the attributes rather than pixels.

**Non-Goals:**

- No color for a free text, a label, a Crew, a Forum, a Turf or an avatar: the fill of a Post-it is
  the only surface color a shape chooses for itself in this change.
- No second field for the border, no palette of arbitrary colors, no eyedropper, no per-selection
  or per-character color: the six pastel colors are a list, and the border follows the fill.
- No change to the automatic legend, to an export (neither is built, see
  `docs/open-questions.md`), to the parity fixtures or to any rule of interaction.
- No shell-dependent part: nothing goes through the `HostAdapter`, the preload, the IPC handlers,
  the application menu, the windows or the `app://` protocol. The palette is page UI, shared by the
  web and desktop builds.

## Decisions

### D1: Reuse `Shape.fill`, and generalize the command of the Base

The color of a Post-it is held in the `fill` field that the Base already uses. It already holds a
color as a string, is written only when set, read back character for character and kept by the
copy, the paste and the file, so nothing is added to `document.json`, the format version stays 1
and a document without a colored Post-it is written byte for byte as before.

The command is generalized rather than duplicated: `Input::SetBaseFill` becomes `Input::SetFill`
(`gateway.setFill`), and the helper `Editor::change_shape_of_family(Family::Base, …)` becomes one
`change_shape` that takes a predicate on the definition. The fill command passes "the definition
does not keep its fill for itself" (D2), so a Base and a Post-it are both accepted, a Crew, a
Forum, a Turf, an avatar and a free text are refused, and the one-history-entry rule, the
empty-string-is-no-fill rule and the "changed nothing, no step" rule are the ones the Base already
has. `set_base_kind` and `set_turf_kind` keep using the helper with their own predicate.

Alternatives rejected: a `color` field of its own on `Shape` (two fields meaning a color of the
surface, two serializers, a second set of file and clipboard scenarios); a second input command
(duplicated guard, duplicated history rule, a Post-it that cannot reuse the tests of the Base).

### D2: A kind declares how its fill and the fill of its shape combine

`Style` gains `fill_source: FillSource`, with three values:

| Value | Meaning | Kinds |
|---|---|---|
| `Kind` | the color of the kind; a fill held by the shape is kept but not drawn | Crew, Forum, Turf, avatar, free text |
| `Shape` | the fill of the shape alone, none by default | the four Bases |
| `ShapeOrKind` | the fill of the shape, or the color of the kind while the shape holds none | the Post-it |

`outline(fill, …)` derives the first two from `fill.is_none()`, so the four Bases become `Shape`
and the Crews, the Forums and the Turfs `Kind` with no edit. Three rows are set explicitly: the
Post-it `ShapeOrKind`, and the avatar and the free text `Kind` — they draw no surface of their own
(a disc and letters), so a `fill` given by hand stays kept and undrawn, which is what
`document-file` already says of a kind whose drawing has no fill; today such a field would draw a
filled rectangle behind the letters of a free text, which the free text owes to nobody. A Rust test
asserts the mode of every kind: exactly the four Bases are `Shape`, the Post-it is `ShapeOrKind`
and every other kind is `Kind`.

The drawing reads the mode in `scene.ts`: a `Shape` kind draws the fill of its shape in the layer
under its figure (as today, so the pattern of a Base stays visible over it), a `ShapeOrKind` kind
fills its figure with the fill of the shape, or else with the color of its kind. A `Kind` kind
ignores the field, which keeps a `fill` written by hand on a Crew without drawing it
(`document-file`). The command of D1 reads the same mode.

Alternative rejected: a boolean `fills_from_shape` — it names one behavior for two needs (the Base
with no default fill, the Post-it with a default) and would leave the Bases to a second rule.

### D3: Six pastel colors, yellow first, with their contrast measured

The six colors live in one table of the page, `src/app/colors.ts`, next to the twelve disc colors.
Five of them carry their hex; the first one is the default of the kind and carries none, so that
`#fff3a0` is written once, in the definition:

| Swatch | Fill | Border (D4) | Contrast with `#1f1f1f` |
|---|---|---|---|
| Yellow `post-it-color-yellow` | the default of the kind, `#fff3a0` | `#d9c24a` at the default, `#ccc280` if a file sets it | 14.6:1 |
| Pink `post-it-color-pink` | `#ffd1dc` | `#cca7b0` | 12.1:1 |
| Green `post-it-color-green` | `#c7e9b8` | `#9fba93` | 12.4:1 |
| Blue `post-it-color-blue` | `#bfdcf5` | `#99b0c4` | 11.6:1 |
| Orange `post-it-color-orange` | `#ffd8a8` | `#ccad86` | 12.3:1 |
| Grey `post-it-color-grey` | `#dcdcdc` | `#b0b0b0` | 12.0:1 |

The text color of a Post-it is the color of its kind, `#1f1f1f` (`text-style`), so every fill was
chosen to leave it at least 11.6:1, well above the 7:1 of the requirement, and every fill is a
pastel: much lighter and less saturated than the solid fills of the six Crew types, so that a note
is never mistaken for a Crew type, which is how a type is read (V2 in `unfix/02-lire-le-schema.md`).
The yellow of the table is the fill the kind already has, so a Post-it left alone is drawn exactly
as it is today.

The default has one source of truth, `crates/board-model/src/definitions.rs`: the gateway hands
the session the fill of the definition (`defaultFill`) and the palette draws its first swatch with
it, so the swatch and the drawing of a new note cannot drift. Choosing Yellow removes the fill (D5),
so the value `#fff3a0` is never written to a document by the palette.

Alternative rejected: six constants in the page, the default written twice — two sources of truth
for a value the drawing, the file and the pressed marking all depend on, and a drift that only a
test would catch.

### D4: The border is computed from the fill, never stored

`src/app/colors.ts` exports `darkerTone(fill)`: each channel of a `#rrggbb` multiplied by 0.8 and
rounded (the values are in the table of D3), and `figure.ts` reads it, so the page has one rule. A
Post-it that holds a fill is drawn in it with that border; a Post-it that holds none is drawn in
the colors of its kind. The step is the one the placeholder pair already has (1.58:1 between
`#d9c24a` and `#fff3a0`, 1.58 to 1.60 between a border and its fill here), so the border reads the
same on every color. A fill that is not a `#rrggbb` (a named CSS color written by hand) keeps the
border of the kind: the tone cannot be computed, and the shape is still drawn.

The border is a drawing of the fill, not a second choice of the user, so it is never written to the
document, never part of the history and never copied. `figure` reads the mode of D2, so the tile of
the Post-it in the palette keeps drawing the default pair, as the tile of a Base draws no fill: a
tile shows the defaults of its kind.

Alternatives rejected: a second value per swatch held in the page — the drawing would need the same
lookup for a color read from a file or written by hand, so the fallback is needed anyway, and the
pair would live apart from the definition; a second document field — a format change, a second undo
step or a hidden coupling, and a value the user never chooses.

### D5: Choosing the default removes the fill

The command receives no fill when the user presses Yellow, exactly as Automatic removes a text
color and White removes a disc color. A Post-it left alone therefore writes no field, "the current
color adds no step" holds by the equality check of the core with no special case, and choosing
Yellow on a colored Post-it is one step that gives the default back. It also keeps the scenario
"choosing the default removes the color" and the byte-for-byte repeatability of a document without
a colored note in one rule.

### D6: A dedicated palette component, and a Color button for a Post-it only

`PostItToolbar` gains, before the Font button, a Color sub-menu drawn by a new
`src/app/PostItColorPalette.tsx` built on `SubPalette`, `IconButton` and `FillSwatch` (a square
swatch, since a Post-it is a filled sheet, rather than the disc of a text or a disc color). Its test
ids are its own — `post-it-color` for the button, `post-it-color-palette` for the palette,
`post-it-color-<name>` for the six swatches — so that a test never confuses it with the twelve text
colors or with the fill of a Base that share the screen.

The button is drawn only when the fill source of the kind is `ShapeOrKind` (D2), so the free text
keeps its two buttons and only a Post-it gains the third. The gateway's `TextSession` therefore
carries the current `fill`, the `defaultFill` of the definition and a `fillable` flag read from the
fill source, with the same memoization as today (a change of one of them rebuilds the session). The button shows the current color — the fill of the shape, or `defaultFill` — and the
palette marks the swatch of that value; a color outside the table marks none.

Alternatives rejected: extending `ColorPalette` with a swatch-id prefix and a palette id (its disc
shape, its Automatic swatch and its twelve-color default do not fit a fill, and the component would
grow a parameter for one caller); reusing `FillPalette` (it carries "No fill", which a Post-it
never has).

### D7: One fill, one border, one place to read them

`scene.ts` computes the color a shape draws (the fill of the shape for a `ShapeOrKind` kind, the
color of the kind otherwise), passes the fill of the shape to `figure`, and writes `data-fill` on
the group and the fill and the stroke on the `data-part="body"` element. A test reads those
attributes, never the pixels: the e2e scenario "Choosing a color changes the fill and the border and
closes the palette" reads the body of the note, "The border is a darker tone of the fill" compares
the two colors channel by channel, and "The text stays readable on every color" computes the
contrast from the fill and the drawn text color. `src/app/colors.test.ts` (Vitest) pins the table,
`darkerTone` and the contrast of the five colors it holds; the e2e scenario of the default covers
the color that comes from the definition.

The palette tile of the Post-it keeps the default, and the shape group of a colored note gains a
`data-fill` attribute it did not have before: no existing scenario reads that attribute on a
Post-it (only the Base toolbar and the file scenarios read it, on Bases), and the drawing of a
default note is unchanged.

### D8: No rule of interaction moves, so no parity fixture is regenerated

The change adds no gesture: a press on the palette is already ignored by the board, a choice is one
command, and the move, the resize, the rotation and the selection of a Post-it are untouched. The
clipboard copies the shape record and the file writes the `fill` field, so the color travels with
no new code there; the new scenarios of `clipboard` and `document-file` prove it. No fixture of
`crates/board-core/tests/fixtures/` records a colored note, and none is regenerated.

### D9: The names, in French and in English

Six keys are added to `src/i18n/en.ts`, with `fr.ts` typed against it: `postIt.color` ("Color" /
"Couleur"), `postIt.colors` ("Post-it colors" / "Couleurs du Post-it") and the six names
`postIt.yellow` ("Yellow" / "Jaune"), `postIt.pink` ("Pink" / "Rose"), `postIt.green` ("Green" /
"Vert"), `postIt.blue` ("Blue" / "Bleu"), `postIt.orange` ("Orange" / "Orange") and `postIt.grey`
("Grey" / "Gris"). A missing translation fails `npm run typecheck`, and the dictionary unit test
rejects an empty value.

## Risks / Trade-offs

- **A third button in the shared toolbar changes two existing assertions.** `e2e/post-it.spec.ts`
  lists the button ids of the toolbar and counts its buttons; both follow the spec ("Selecting one
  Post-it shows its text toolbar" now lists three sub-menus). Mitigation: the tests are updated with
  the same intention and the same names, the free text keeps its two, and the commit says so.
- **A computed border may look weak on a very light fill.** All six borders sit 1.58:1 to 1.60:1
  from their fill, the same step as today's `#fff3a0`/`#d9c24a`. Mitigation: the values are in D3
  and the Vitest test pins them; the owner can retune the factor without touching the document.
- **A hand-written fill that is not `#rrggbb`.** The tone cannot be computed, so the note keeps the
  border of its kind. Mitigation: the requirement only promises a darker border for the colors the
  palette offers; the value is kept and drawn in any case (`document-file`).
- **`data-fill` on a colored note.** A test that read "no `data-fill` on a Post-it" would now fail;
  no test does, and the attribute is what makes the drawing readable without pixels.
- **The fill mode is a new field of a style that every row builds.** `outline()` derives it, the
  avatar and the free text set it explicitly, and a Rust test asserts the mode of all 32 kinds, so a
  future row cannot leave it undefined by accident.
- **A color chosen while the text is open.** The text toolbar is hidden while a text is open and the
  command of a fill is refused in that state, as it is for the Base. Mitigation: the color is chosen
  from the toolbar of the selected note, as the brief asks; the text toolbar of the open text keeps
  its Font and Text color buttons only.

## Migration Plan

No data migration: no new field, no format version change, no default to write. A file written
before this change opens with every Post-it in the default yellow of its kind, drawn as today, and
its first save writes the same bytes. The change lands as one pull request on
`change/postit-colors`, with the decision record `docs/decisions/0037-post-it-colors.md`; a reverted
merge restores the placeholder colors and leaves every document that holds a `fill` on a Post-it
readable, since the field is kept and only its drawing changes.

## Open Questions

None: the shape of the field, the palette, the computed border and the removal of the default are
decided above (D1 to D5) and recorded in the commit.
