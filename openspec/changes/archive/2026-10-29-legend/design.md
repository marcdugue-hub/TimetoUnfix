# Design

## Context

- The table of definitions (`crates/board-model/src/definitions.rs`) is the only place that knows the kinds; rules read the role and the properties of a definition, never a key (decision 0028). The Post-it is the model of a free shape: rank 100, `contained: false`, hit on its surface, `footprint` out of the Base (see `shape-definitions`, `unfix-shapes`).
- The kinds the legend lists already exist as rows: four Bases, the old Turf and four Turf types, seven Crews, ten Forums, four stars, the lifecycle badge (its number is stored on the shape, `numbered`), four Teaming Options. Two more symbols are roles and not kinds: the Lead avatar (`Shape.avatar.lead`) and a Base drawn as a marker (`membership::is_marker`, spec `base-marker`).
- The interface language of a window is the language of its document, or the host locale when the document records none (change `document-language`, spec `i18n`). "The language of the document" in the brief is therefore the language the page already uses: no new setting and no new field.
- Undo replays recorded operations directly, without running a rule (`history.rs`); about twenty call sites record entries. Selection and camera are session state, never steps.
- The legend is pure editor state: it reads and writes no file, uses no dialog and no menu. **Nothing in this change goes through the `HostAdapter`**, and `electron/` is untouched: the shape is saved and opened by the existing codec path, and the button is a page command like the other palette commands.

## Goals / Non-Goals

**Goals:**
- A legend that is always right: derived from the document by one pure function, tested with `cargo test`, with no stored rows.
- No new rule keyed on a kind: the legend is one row of the table plus three properties of a definition.
- Undo, redo, open and every gesture keep rows and size right with no extra step.

**Non-Goals:**
- No export feature. No exports exist yet (Import image and Export are announced in the File group of `icon-toolbar`); the legend is an ordinary shape drawn by the same scene code, so any future export of the board includes it without a rule of its own.
- No legend text editing, no row reordering or hiding, no column layout, no resize by hand, no legend entry in the application menu.
- No unFIX rule or warning: the legend states no constraint (`openspec/config.yaml`, "the user is free to do anything").

## Decisions

### D1. One kind `legend`, in the Note family, hidden from the palette

A row `legend` (`Family::Note`, `in_palette: false`, `Primitive::Rect`, layer 100, `contains: false`, `contained: false`, `hit: Surface`, `footprint: false`, no text, no icon, no resize, not rotatable, no shadow). The table goes from 41 to 42 kinds, 14 hidden. The palette keeps its 28 tiles; the Notes group gets the Legend button next to them (D6). Alternative: a page-only overlay that is not a shape. Rejected: the brief wants it movable, selectable, deletable, undoable, saved, copied and exported like a shape, and every one of those is free for a shape.

### D2. Three properties of a definition, no key tests

`ShapeDef` gains: `legend_heading: Option<LegendHeading>` (`Base`, `Turf`, `Crew`, `Forum`, `Star`, `Stage`, `Team`: the heading under which the kind is listed, in this order), `layout: Option<LegendLayout>` (present only on the legend: width 300, padding 12, header 32, row 28, miniature cell 24; **its presence means the size is automatic**) and `unique: bool` (at most one shape of the kind per document). The values are data, so a later kind that wants a row is a new row of the table with a heading. The heading of the lifecycle badge is `Stage`: it expands to one row per number. Alternative: a hard-coded list of kinds in the legend code. Rejected for the reason of decision 0028.

### D3. The rows are a pure function in `board-core/src/legend.rs`

`rows(doc: &Document) -> Vec<LegendRow>` walks the shapes once, collects the used headings and numbers, and returns rows in a fixed order: headings in the order of D2, inside a heading the order of the table (for `Stage` the increasing number), then the Lead row, then the Base marker row. A row is `{ id, kind: Option<String>, number: Option<u32>, name_key }`. It holds a key and never text (the model holds no interface text). The rules:
- A shape counts if its definition has a heading and, for a Base, if it is not drawn as a marker. A Base drawn as a marker adds the Base marker row only (the brief: "listed as a marker only").
- The old `turf` kind is listed with the Turf heading under its own name (`kind.turf`, "Turf"): it is a Turf the user can still have in an older file.
- The Lead row is read from `avatar.lead`, not from the kind `avatarLead`, because the role is what the board draws.
- A lifecycle number from 1 to 10 uses the stage name key of `stages.rs`; above 10 the row has no stage name (`badge.nameAbove` logic).
- The legend does not list itself: its definition has no heading.
- Tests are `cargo test` unit tests of the function, one per scenario of "The legend lists the symbols actually used".

### D4. The box is settled, not recorded

The size of the legend is a function of the row count: `w = 300`, `h = 56 + 28 × max(1, rows)` (D2 layout). After every `handle` call that changed the document, after an undo, a redo, an open and a seed, the editor runs `settle_legend`: for each shape whose definition has a `layout`, it writes `w` and `h` from the rows when they differ. **The settle is not a history operation.** Reasons: it is derived data; undo and redo already replay ops directly and then run the settle in the same call, so the legend is right after every step without a rule inside `history.rs`; twenty call sites would otherwise have to remember to add an op. The top left corner never moves. Alternatives considered: (a) record the resize as an extra `Modify` op in every entry: twenty call sites, easy to forget, and one missed site breaks undo; (b) store no size and derive it at every read: every consumer of `shape.w`/`shape.h` (hit test, selection, guides, copy, export) would have to know. Risk: an old `Modify` op carries a stale legend size; mitigated because the settle runs after every undo and redo, and a Rust test replays a long session with a legend and checks the size after each step. The modified flag of the document is computed from the history depth and is not touched by the settle.

### D5. One input, `ShowLegend`

`Input::ShowLegend { width, height, t }` (the viewport size in screen pixels, as `SetCamera` carries it, since the core knows the camera but not the viewport). With no legend it creates one centered on the center of the viewport in document units, in front of the shapes of rank 100 or lower, selects it and records **one `Create` entry**; the box comes from the settle (the creation computes the box first so the centering is exact). With a legend it selects it (first in the paint order when a hand-written file holds several) and sets the camera so the center of the legend is the center of the viewport at the current zoom; no step, no history change, no modified flag. The input is logged like `SetCamera` so that replay reproduces it. Pressing it while text is open closes the edit through the usual palette path of the page.

### D6. The Legend button is a command in the Notes group

`Palette.tsx` renders the Notes group from the tiles of the Note family plus one extra `IconButton` with `data-testid="palette-legend"`, not pressed, not an armed tool. The pictogram is a new line icon from the open-license set in use (Lucide `list`, ISC), copied to `assets/pictos/ui-legend.svg` with its row in `assets/pictos/README.md`. The name is `kind.legend` in both languages. Alternative: arm a tool and create on a click, like a tile. Rejected: the brief asks for the center of the view and for "select it if it exists", which a click on the canvas does not give.

### D7. Drawing: the page asks the core for the rows and draws each with the figure code

`board-wasm` exposes `legend_rows()`; `BoardGateway` calls it when a delta touches the shapes while the scene holds a legend, and hands the rows to the scene (the gateway stays the only importer of `core-pkg` values). The scene draws the legend as an SVG group: a white card with a thin grey border, the header (`kind.legend`), then one line per row or the `legend.empty` line. The miniature of a row is drawn by the **same functions as the shape** (`figure.ts`, `star.ts`, `badge.ts`, `team.ts`, `marker.ts`) called with a 24 by 24 cell box, so the legend cannot drift from the board; the Lead row uses the avatar disc and double ring with no face, the marker row uses the marker figure with no name. Names are translated in the page from the row (`name_key`, plus `legend.stage` with `{n}` and `{name}` for a stage), cut by a clip path at the edge of the card. Because the figures are drawn by the page, the language of the legend is whatever the page already uses and switching it relabels the legend with no round trip to the core. The shapes the legend lists are never read from the DOM.

### D8. Free shape rules by the definition, not by the key

`contained: false` already keeps a parent from being given (membership), `footprint: false` already keeps it out of `base-non-overlap`, no `resize` already gives no handle, `rotatable: false` already gives no rotation. Two places need a small change that reads the definition: the size commands of `selection-composition` skip a shape whose definition has a `layout` (as they skip a shape with `keep_ratio`), and the copy paths (D9) read `unique`.

### D9. One legend: the paste and the duplicate drop it

`insert_copies_of`, the paste and `start_duplicating` filter the fragment: a shape whose definition is `unique` is dropped while the document holds a shape of that kind (a pasted subtree has no children for the legend, so there is nothing else to drop). A paste or duplicate that is left with no shape does nothing: no entry, no selection change, no alert, and the clipboard is kept. A cut of the legend removes it first, so the next paste adds it. A pasted legend is placed like any pasted shape and its size comes from the settle. Alternative: refuse the whole paste when the legend is in the copy. Rejected: the user copied a Crew with the legend by accident of the selection; adding the Crew and silently skipping the legend is the least surprising, and the brief says "refused" for the legend only. The Legend button needs no rule because it never creates a second one (D5).

### D10. File and old files

The legend is written as any shape (kind key, position, size, paint order); no field is added, format version 1. On open, the settle recomputes the size, so a hand-edited size is corrected and the file reads the same whatever language wrote it. A file with two legends is kept as written, no alert: refusing a file for a rule of the editor would break "the user is free to do anything", and `ShowLegend` handles several by taking the first in the paint order.

### D11. Interface text

New keys in `fr.ts` and `en.ts` (`Key` is generated from `en`, so a missing French key fails the unit test): `kind.legend` ("Legend" / "Légende"), `legend.empty` ("No symbol yet" / "Aucun symbole"), `legend.baseMarker` ("Base marker" / "Marqueur de Base"), `legend.lead` ("Lead" / "Lead", the same word as `avatar.role`, with its own key so that the legend does not move if the toolbar word changes), `legend.stage` ("Stage {n}: {name}" / "Étape {n} : {name}", shorter than `badge.name` so that it fits the 300 wide card). Row names reuse `kind.*` and `stage.*`, so a symbol has one name everywhere. The French type names are those already in `fr.ts`.

### D12. Choices recorded because the brief is silent

- Width 300, padding 12, header 32, row 28, cell 24: editor choices, the norm gives no legend. The names are cut and never widen the card, so the box depends on the row count only and the core stays pure (no text measurement, unlike the text boxes).
- The legend casts no shadow (it is chrome, not a diagram symbol) and has no fill option.
- A paste or duplicate of the legend with other shapes adds the other shapes (D9).
- The Lead row and the Base marker row come after the teams, as the brief orders them.
- A badge above 10 shows `Stage 12`, as `badge.nameAbove` does for the badge itself.
- The scenario "The Post-it is the only kind that can have no parent" of `shape-definitions` keeps its name, which the validator requires; a second scenario covers the legend. Its name is stale but its test stays valid.

- Recorded during apply: the empty legend and a legend of one row are both 84 high (56 + 28), so the scenario "A new row grows the legend downward" is tested from a document that already holds one row. `ShowLegend` leaves an armed tool alone (a press on a command is not a tile). The Alt drag of a set made only of unique shapes falls back to a plain drag instead of being canceled. In a hand-made fragment the first unique shape wins. The Lead row and the Base marker row have the ids `lead` and `baseMarker`, which the page reads to draw them (`legend.ts`). `board-wasm` returns the rows in a `LegendRows` wrapper because the binding types a struct, not a bare array.

## Risks / Trade-offs

- [The unrecorded settle hides a stale legend size in a recorded op] → the settle runs after every handle, undo, redo and open, and a Rust replay test checks the size after every step.
- [Counting 41 kinds is in many tests] → the tests change with the same intention (41 to 42, 13 hidden to 14): `e2e/shape-definitions.spec.ts`, `e2e/i18n.spec.ts`, `src/i18n/i18n.test.ts`, `crates/board-model/src/definitions.rs`. Listed as a task so none is forgotten.
- [Long French names] → cut by a clip path; a screenshot-free e2e test reads the clip.
- [A miniature drawn by a figure written for a bigger box looks poor at 24 units] → each figure draws from a box, as the palette tiles already do; if one needs a small-scale variant it is a parameter of the figure and not a copy.
- [The rows call from the gateway on every delta] → only when the scene holds a legend, and the function is one pass over the shapes.

## Migration Plan

None. No field, no format change, no parity fixture regeneration. An older file has no legend and reads as before; a file with a legend opened by a build that does not know the kind is refused by that build as for any unknown kind (not a concern in a build that ships this change). Rollback is a revert of the change.
