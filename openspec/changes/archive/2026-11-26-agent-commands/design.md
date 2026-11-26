# Design

## Context

See proposal.md (Why). The owner's decisions are in issue #197 (brief of 2026-11-22); this design follows them and records the choices the brief leaves open.

What exists and shapes the approach:

- `crates/board-core` turns raw `Input` values (`input.rs`) into document changes in `Editor::handle` (`editor.rs`) and returns a `Delta`. Every change that is a step goes through `History::record` (`history.rs`); the gateway of the page records every input in a log that the parity fixtures replay natively and in Chromium (`tests/replay.rs`, `e2e/replay-fixtures.spec.ts`).
- Creation by a click (`editor_lifecycle.rs`, `create_shape`): the default size of the definition, the magnet, the Base placement of `placement.rs` when the non-overlap rule is on, the parent from `membership::parent_for` (the topmost container drawn below the centre), the paint index of the layer. Containment is geometric: the parent is never chosen, it follows the centre.
- Deletion (`delete_selection`), moves (`Translating`, `TranslateClamp`, `carried_by`, `left_behind`), resizes (`editor_resize.rs`, `resize.rs`, `minimum_size`), kind changes (`SetBaseKind`, `SetTurfKind`, `SetStarKind`, `SetTeamKind`), colours with document colour references (`document_colors.rs`), imposed text size (`editor_text_size.rs`, `clamp_text_size`, 6 to 200), badge numbers, avatar face and lead: each is a rule written for the selection, reused here on a target.
- The core never measures text. The page measures and sends heights as data (`TextMeasured`, `CommitText.min_height`, `TextSizeChange.min_height`). Nothing grows a Post-it whose text the page never measured: a file written by another program, or a command, would show an overflowing Post-it.
- The model holds no interface text: `ShapeDef.name_key` points to `src/i18n/en.ts` and `fr.ts`. The faces of the avatars and the catalogue of the cards (`src/app/cards/catalog.ts`) live in the page.
- Layering (`crates/board-core/tests/layering.rs`): `board-core` may depend on `board-model`, `serde`, `libm` and the binding tools only; dev-dependencies are free. `board-wasm` has no `serde_json`.

## Goals / Non-Goals

**Goals:**

- One `Command` type in `board-core`, the single source that the page, the future command line and the future MCP server share.
- Commands reuse the rules of the gestures, so that an agent's diagram and a hand-drawn one obey the same placement, containment, non-overlap and history rules.
- A failed command is atomic: nothing changes, ids included.

**Non-Goals:**

- The workshop and presentation vocabulary (Post-its, free texts, free shapes, connectors, frames, pages, slides): `agent-commands-board`. In this change `create` refuses those kinds with `unsupportedKind`; `set`, `move`, `resize` and `delete` work on any element, since their rules already exist.
- The `ttufx` binary, the render, the skill and its button, the MCP server: later changes of the block.
- A layout engine that reproduces the arrangements of `unfix/02-lire-le-schema.md` (L1 to L11). The automatic placement only avoids collisions inside a container; an agent that wants the canonical arrangement gives `at`.
- Validating the face of an avatar against the set of the page (see Risks).

## Decisions

### D1. Module layout and the `Command` type

New module `crates/board-core/src/commands/`:

- `mod.rs`: the types. `Command` is an enum `#[serde(tag = "op", rename_all = "camelCase", deny_unknown_fields)]` with five variants `Create(CreateSpec)` (flattened: `kind`, `label`, `text`, `format`, `in`, `at`, `size`, `marker`, `lead`, `face`, `number`, `members`, `children`, `card`, `language`, `picture`), `Set { target, label, text, format, kind, fill, textColor, iconFill, fontSize, lead, face, number }`, `Move { target, to, by, in }`, `Resize { target, size }`, `Delete { target }`. `ChildSpec` is `CreateSpec` without `in`. `members` is `Members::Count(u32) | Members::List(Vec<MemberSpec>)` (untagged). A colour is `ColorValue::Hex(String) | ColorValue::Slot { slot: u8 } | null`. A font size is `FontSize::Size(f64) | FontSize::Auto` (`"auto"`). `Point { x, y }`, `Offset { dx, dy }`, `Size { w, h }`. `Picture { asset, w, h }` (see D12). Every type derives `Tsify` under the `ts` feature, like `Input`. If serde refuses `deny_unknown_fields` on an internally tagged enum with flattened content, the variants hold plain fields instead of a flattened struct; the behavior is the same.
- `outcome.rs`: `CommandOutcome { ok, created, changed, deleted, error }` and `CommandError { code, message, pointer, candidates, min, max }`, `ErrorCode` (D6), `Candidate { id, path }`.
- `target.rs` (D5), `place.rs` (D4), `apply.rs` (`impl Editor`, the five operations), `describe.rs` and `warnings.rs` (D10), `kinds.rs` and `names.rs` (D13).

Alternative: a module per operation spread over `editor_*.rs` like the toolbars. Rejected: the language is one unit that later changes extend, and a reader of the skill should find it in one place.

### D2. One route: `Input::Command`

`Input::Command { command: Command, t: f64 }` is applied by `Editor::handle` like any input, so the gateway records it in its log and the fixtures replay it. `Editor::apply_command(command) -> CommandOutcome` is the native entry point (the future CLI): it calls `handle` with `t: 0.0` and returns the outcome. The outcome travels in `Delta.command: Option<CommandOutcome>` (`skip_serializing_if = "Option::is_none"`, `tsify(optional)`), so the delta of every other input is unchanged.

A command is refused with `busy` while a gesture runs or a text is open (`editing`); `Input::Command` is therefore not in the list of inputs that `handle` silently drops during an edit: it reaches `apply_command`, which answers `busy`. It does not finalise the open text.

Selection: a command leaves the selection and the camera as they are, except that deleted ids leave the selection (as an undo does). The tool stays armed.

### D3. Atomicity and the one undo step

`apply_command` clones `self.doc` (the whole document, every page and the counter of ids), runs the operation on `self.doc` with internal helpers that record nothing, and then:

- on error, puts the clone back (ids counter included), marks nothing dirty, records nothing, keeps the redo stack;
- on success with no change (the shapes and groups of the page equal the clone's), records nothing and keeps the redo stack (`changed` empty);
- on success with changes, records one entry of a new operation `Op::PageShapes { before: Vec<Shape>, after: Vec<Shape> }` (the whole shape list of the current page, in paint order) plus `Op::Groups` when the groups changed, via `History::record`, so the entry belongs to the current page like any gesture. Undo and redo replace the list: exact ids, parents and paint order, no rule applied again. Every id of both lists is marked dirty and the order is dirty.

`created`, `changed` and `deleted` are computed from the two lists: ids only in `after` (in creation order, parents first), ids only in `before`, and ids in both whose shape differs.

Alternative: diff into `Op::Create`, `Op::Delete`, `Op::Modify` and `Op::Reorder`. Smaller entries, but the index bookkeeping of a subtree inserted at several layers and of a reparenting is the kind of code where a mistake breaks undo silently. The whole-list operation is obviously right; its cost (a copy of one page's shapes per command) is small at the sizes of a diagram (hundreds of shapes). The commands only touch the current page, so no page operation is needed.

### D4. Placement of what `create` and `move ... in` make

All coordinates are document units. `at` is the top-left corner; at the top level it is absolute, inside a container (`in`, or a parent in `children`) it is relative to the top-left corner of that container.

- **Top level, no `at`**: on a page with no shape, the top-left corner is the origin; otherwise it is the top of the bounds of every shape of the page (turned bounds) and 40 units right of their right edge. A Base then goes through `placement::place` when the non-overlap rule is on, as `create_shape` does (with the click point equal to that centre it never moves: the place is free by construction). A Base with `"marker": true` gets the marker size (64 by 64) around the same place.
- **Top level with `at`**: the box is put there; a Base then goes through `placement::place` with the centre of that box as the click, so it is placed beside the Bases it would overlap. The magnet is not applied: coordinates of a command are exact.
- **Inside a container `C`, no `at`**: candidate centres on a grid of 4 units inside the inner box of `C` (for a container hit by its outline, a Base, the rectangle inscribed in its ellipse; otherwise its box inset by 4). On an axis where the shape is larger than the inner box, the only candidate is the centre of `C` on that axis (so a Crew bar wider than the inscribed rectangle overhangs the Base on both sides, L3). Order: in a container whose role is `peer` (a Crew or a Forum), by distance to the centre of `C`, ties right before left and top before bottom; otherwise row by row from the top and, in a row, from the centre outwards, right before left. The first candidate is kept whose box, grown by 4 units, overlaps the box of no element of the same family whose parent is `C`, and whose centre lies in no other container drawn in front of `C` (so that `parent_for` gives `C`). When no candidate is free, the centre of `C`. Then the shape is inserted at the paint index of its layer and its parent is computed by `parent_for`, as a click does.
- **Inside a container with `at`**: the box is put at `C.x + at.x`, `C.y + at.y`; the parent is computed by `parent_for`; if it is neither `C` nor a descendant of `C`, the command fails with `notInside` (pointer `/at`).
- **A Base inside a container** is created as a marker (B4, `unfix/17-regles-implicites.md`): its box is the marker size of its definition, so it is no Base for the non-overlap rule (`is_base` is false for a marker).
- **Children and members** are created after their parent, depth first, each with the same rules; members after the children.
- `move` with `in` takes the same place as a created element; `to` and `by` move the target as one drag (D7).

The rules read the role, the family and the parts of the definition, never a key.

### D5. Targeting

`target.rs` resolves a reference string on the current page:

1. An element whose id equals the string.
2. Otherwise the elements whose label matches the whole string.
3. Otherwise, if the string contains `/`, a path: the elements whose label matches the last segment and that have, among their ancestors, elements matching the earlier segments in order (each one an ancestor of the next, not necessarily direct).

The **label** of an element is the plain text of its text (`richtext::read`, the runs of each paragraph concatenated, paragraphs joined by one space), trimmed, with every run of white space read as one space; two labels match when they are equal after Unicode lower-casing. An element with no text has no label and is reached by its id only. A candidate's `path` is the labels of its labelled ancestors and its own, joined by `/` (its id for an unlabelled one). Several matches give `ambiguous` with the candidates in paint order; none gives `notFound` with, as candidates, the elements whose label contains the last segment (up to 10).

`in` uses the same resolution and then requires a container: an element whose effective role does not contain (`membership::contains`) gives `notAContainer`.

### D6. Error codes

| Code | When | Extra data |
|---|---|---|
| `invalidCommand` | the JSON is not a command (unknown `op`, missing or unknown member, wrong type); produced by the channel that parses (D11) | message of the parser |
| `unknownKind` | `kind` is not a key of the table | candidates: keys sharing a word or a prefix with it, or every key `create` accepts |
| `unsupportedKind` | a known kind that `create` does not accept in this version (legacy kinds, Post-it, free text, shapes, connector, frame) | candidates: the accepted keys |
| `notFound` | a reference matches nothing | candidates (D5) |
| `ambiguous` | a reference matches several elements | candidates |
| `notAContainer` | `in` names an element that contains nothing | id of that element |
| `notInside` | `at` puts the element outside the container it names | — |
| `outOfBounds` | a size under the minimum of the kind (its `resize` part, and `minimum_size` for a resize that holds members) or over 20 000, a font size outside 6 to 200, a badge number outside 1 to 999, more than 50 members | `min`, `max` |
| `invalidValue` | a colour that is not `#rrggbb`, an empty or unknown slot (1 to 6), a field the kind does not have (a fill on a Crew, a face on a Base, a number on a star), an empty face, `label` and `text` both given, a `move` with none of `to`, `by` and `in` or with `by` and another of them | — |
| `incompatibleKind` | a `set` kind of another family or figure | candidates: the kinds of the same family and figure |
| `notResizable` | a `resize` of a kind with no `resize` part | — |
| `unique` | a second element of a `unique` kind (the legend) | the id of the existing one |
| `missingPicture` | a kind with an `image` part created with no `picture`, or with a picture whose asset the session lacks | — |
| `busy` | a gesture runs or a text is open | — |

Messages are English sentences that say what to change (for example "Payments matches 2 elements; use one of the paths Acme/Payments, Beta/Payments or an id"). Pointers are JSON Pointers into the command (`/children/1/kind`). Errors are never translated: they are for agents, not shown in the interface.

### D7. Operations reuse the rules of the gestures

- `create`: `new_shape` for the fields; `label`/`text` through D8; `lead` and `face` on an avatar (`face` must be non-empty, at most 64 characters of `a-z`, `0-9` and `-`); `number` on a numbered kind (default: the next number, as a click); the legend through the code of `ShowLegend` (its size stays automatic, `settle_legend`); a kind with an `image` part through the code of `PlaceImages` (size fitted with `fit_longer_side`).
- `set`: `kind` within the same `Family` and the same `Primitive` variant (Base types, Turf types, Crew types with the same figure, Forum types, stars, Teaming Options, avatar kinds), keeping id, box, parent and members, as `SetBaseKind` does (a legacy kind is not a target value); colours through the rules of `SetFill`, `SetIconFill`, `SetTextColor` and `document_colors::set_reference` (a slot is resolved to its hex and referenced, as the colour chooser does); `fontSize` through `clamp_text_size` after the bounds check, `"auto"` removes the imposed size; `lead`, `face`, `number` as the avatar and badge toolbars.
- `move`: `to` alone is an absolute top-left corner; `to` with `in` is relative to the top-left corner of that container (and `notInside` applies as for `create`); `in` alone takes a place as a created element does (D4); `by` alone is an offset. It runs the translation of a drag on the target alone: `carried_by` for the members, `left_behind` for the Crews and Forums a moved Crew or Forum leaves in place, `TranslateClamp` for a Base when the non-overlap rule is on (stops at contact), then the parents recomputed as at a drop. No magnet, no guides.
- `resize`: the box from the top-left corner kept, through the rule of a handle drag on the bottom-right handle (`editor_resize.rs`): minimum sizes, member scaling by a Base when its switch is on, the stop at another Base when its switch is on, the marker threshold. A size the rules shrink or stop is reported in the result (`changed` and the box in `describe`), not as an error; only a size under the minimum of the kind or of its members is an error.
- `delete`: the target and `closure` of it, the attached connectors, the groups normalised, as `delete_selection`.

Where a rule is written for the selection (`change_avatar`, `set_fill`, …), the implementation extracts its body into a function on a shape id, called by the toolbar path and by the command, so the rule stays in one place. That is a refactor task of its own with the existing tests as guard.

### D8. Texts

A `label` or `text` without `format`, or with `"format":"plain"`, is stored with `richtext::from_plain` (one paragraph per line, no formatting read). With `"format":"markdown"` it goes through `markdown::read_markdown` and `richtext::write`; a text in which the reader finds no construct is stored as plain. `label` and `text` are two names for the same field of the shape (an agent says `label` for a name, `text` for a longer body); giving both is `invalidValue`. The stored text is canonical (`richtext::canonical`).

### D9. The JSON Schema

Hand-written: `crates/board-core/schema/commands.schema.json`, JSON Schema 2020-12, one `oneOf` branch per operation keyed by `op` (`const`), `additionalProperties: false` everywhere, `$defs` for `reference`, `point`, `offset`, `size`, `color`, `fontSize`, `member`, `child` (recursive), `card`, `picture`, each property with a `description` an agent can read. Embedded by `pub const COMMAND_SCHEMA: &str = include_str!(...)` in `commands/mod.rs`, exposed by `board-wasm` as `command_schema()` and by the hook as `commandSchema()`.

Checked by tests, not generated: a generator (`schemars`) would be a runtime dependency of `board-core`, which the layering forbids, and a generated schema carries no descriptions an agent can use. The check: the test helper `tests/common/commands.rs` (`apply(editor, json)`) validates every command against the schema before it deserializes and applies it, and `refuse(editor, json)` asserts that the schema refuses a command the core answers `invalidCommand`; a test lists one sample per variant through an exhaustive `match`, so a new variant without a sample (and so without a schema branch) breaks the build of the tests. The validator is the dev-dependency `jsonschema` (MIT), `default-features = false` (no network resolver); `serde_json` is already a dev-dependency.

### D10. `describe` and the warnings

`Editor::describe() -> Description` (Serialize, Tsify): `pages: [{ id, name, current, elements: [Element] }]`, `warnings: [Warning]`. An `Element` holds `id`, `kind`, `family`, `role` (`contains`, `contained`), `label` (D5, absent when none), `text` (the canonical text when it has formatting or several paragraphs, absent otherwise), `bounds` `{x, y, w, h}`, `parent`, `marker` (true for a Base drawn as a marker), `fill`, `textColor`, `iconFill` (hex, with `slot` when referenced), `fontSize`, `lead`, `face`, `number`, and `children` (the elements whose parent it is, in paint order). Roots are the elements with no parent, in paint order. Pages other than the current one are read from `doc.pages`.

`Editor::describe_text() -> String`: one line per page (`Page 1 "Page 1" (current)`), then one line per element indented by two spaces per depth: `<id> <kind> "<label>" <x>,<y> <w>x<h>` followed by the set attributes (`lead`, `face=…`, `number=…`, `fill=…`, `fontSize=…`, `marker`), numbers rounded to one decimal; then `Warnings:` and one line per warning `<code> <ids…>: <message>`, or `Warnings: none`.

Warnings, computed on every page from the shapes alone, in this order:

| Code | Check | Rule read |
|---|---|---|
| `outsideParent` | an element whose parent is a Crew or a Forum (role `peer`) and whose box is not inside the box of that parent (tolerance 0.5 unit) | P3, A2 (`unfix/02-lire-le-schema.md`): avatars and stars sit in their bar |
| `orphan` | a Crew, a Forum or a Turf (non-marker) with no Base owner (`base_owner`), or an avatar, a star, a badge or a Teaming Option with no parent | `unfix/03-crews.md`, `unfix/04-forums.md`, `unfix/05-base-turf-gouvernance.md`: Crews, Forums and Turfs live in a Base; people and annotations belong to a team |
| `basesOverlap` | two Bases (`is_base`) whose footprints (`footprints()`) overlap or touch | B1, B2 (`unfix/17-regles-implicites.md`); the message says it may be on purpose (B3) |
| `orientation` | a Crew whose default size is clearly horizontal (`w ≥ 1.5 h`) drawn with `h > w`, or clearly vertical drawn with `w > h` | V6 (`unfix/02-lire-le-schema.md`) |

The `unfix-model` skill says the product encodes no unFIX warning. The owner decided these for agents (#197): they live only in `describe`, are never shown in the interface and never block anything.

### D11. Parsing at the boundaries

The core receives typed `Command` values. Parsing JSON belongs to the channel: the Rust tests and the future CLI use `serde_json` (a dependency of `board-file`, not of `board-core`), the page passes a JS object through `Ts<Input>`. A parse failure becomes `CommandOutcome::invalid(message)` (a constructor in `board-core`), with the parser's message, which names the expected operations or the missing member. In the gateway, `command(json)` accepts a string (parsed with `JSON.parse`) or an object; a `JSON.parse` error or a `JsError` thrown by the binding for the `command` input becomes that outcome, and no input is recorded in the log.

### D12. Cards and pictures

The core knows no card: the catalogue and the files are the page's. A kind with an `image` part (the card, the image) needs `picture: { asset, w, h }`, an asset already in the session and the natural size of the picture, as `PlaceImages` does; without it the core answers `missingPicture`. The command keeps `card` and `language` as data so a log shows them, and the core ignores them.

The gateway resolves before sending: it walks the command for elements of kind `card` with `card: { deck, file }`, finds the card in `DECKS` (`catalog.ts`), loads `cardUrl(deck, card, language)` with the language of the command, else of the document, else English for a card with no French file (the rule of the cards dialog), takes it in with `prepare_image` (the pipeline of `placeCards`), and writes `picture`. An unknown card gives `notFound` with the cards of the deck (or the decks) as candidates, before anything is sent. A picture taken in for a command that then fails is discarded (`discard_asset`), as `placeCards` does. The future CLI will do the same with the bundled files; that is `agent-cli`'s work.

### D13. `kinds`

`commands::kinds() -> Vec<KindInfo>` (Serialize, Tsify), one entry per row of `DEFINITIONS`, in table order: `kind`, `family`, `role` (`contains`, `contained`, `peer`), `names` (`en`, `fr`), `defaultSize`, `parents` (every non-legacy kind whose role contains, when this kind's role is contained; none otherwise), `creatable`, `legacy`, and the extra members `create` accepts for it (`lead`, `face`, `number`, `marker`, `card`). `creatable` is: not legacy, and either of the families Base, Turf, Crew, Forum, Person, Annotation, Teaming, or with a `layout` part (the legend) or an `image` part (the card, the image).

The names: the model holds no interface text, and the command line will have no page, so `commands/names.rs` holds a table `name_key → (en, fr)` for every name key of the table. A Vitest test (`src/app/agent/kinds.test.ts`, loading the WASM like `shapes.test.ts`) checks that every name equals `en.ts` and `fr.ts`, and a Rust test that every row has names. Alternative: add `name_en`/`name_fr` columns to `ShapeDef` (a `shape-definitions` change). Rejected: it would put interface text in the model, against its rule; the duplicate table is guarded by the test.

### D14. The binding, the gateway and the hook

- `board-wasm`: `Board.describe() -> Ts<Description>`, `Board.describe_text() -> String`, free functions `kinds() -> Ts<KindList>` and `command_schema() -> String`. `Input::Command` goes through the existing `Board.handle`.
- `BoardGateway.command(json): Promise<CommandOutcome>`: parse (D11), resolve cards (D12), `send({ type: 'command', command, t })`, read `delta.command`, then the text fitting of D15; `describe()`, `describeText()`, `kinds()`, `commandSchema()`.
- `E2EHook`: `command(json: string | object): Promise<CommandOutcome>`, `describe()`, `describeText()`, `kinds()`, `commandSchema()`.
- No HostAdapter, IPC or preload change: nothing here depends on the shell. The pictures of the cards are loaded by the page from the bundled assets, as the cards dialog does. No interface text, no dictionary key.

### D15. Texts that no page measured

The core lists, in a new `Delta.fit: Vec<ShapeId>`, the shapes whose kind's text grows (`TextSpec.grow`) and whose text was set by a command or read by an open (every such shape of every page at an open; not at a seed, so the seeded fixtures of the tests are untouched). The page measures each one (`neededHeight` of the gateway, at its width and font size) and sends `Input::TextFitted { heights: Vec<TextHeight>, t }` (the `TextHeight` of `text-size-defaults`). The core raises each listed shape to at least its height, never lowers it:

- after a command, the growth is amended into that command's entry (`History::amend_last` with an `Op::PageShape` per grown shape), so the command stays one step;
- after an open, nothing is recorded and the saved state is moved along, so the history stays empty and the document stays unmodified (the growth is derived data, like the frames' heights at an open);
- anything else (a stale id, a shape whose text changed since) is ignored.

`TextFitted` is a recorded input, so a replay reproduces the growth with no layout engine. The core tracks which shapes it still expects a height for, and from which origin (command or open), in session state. Before implementing, a failing e2e test confirms that an opened file does not fit today (the brief asks to check first); if it passed, the open part would be dropped and the test kept as a guard.

### D16. How the scenarios are verified

The project rule wants every scenario verified through the UI with real gestures. A command is not a gesture: the owner decided (#197) that commands are verified by `cargo test` and, for parity with the page, through the hook `window.__e2e.command`, with real undo and redo shortcuts. So: each scenario of `agent-commands` that does not name the board or the page gets a `cargo test` in `crates/board-core/tests/commands_*.rs`; the scenarios that name the board, the page, the hook or a file get a Playwright test in `e2e/agent-commands.spec.ts`; the names check gets a Vitest test. The parity fixture `commands.json` is recorded once on purpose (`UPDATE_FIXTURES=1 … -g "commands"`), its diff limited to the new file.

## Risks / Trade-offs

- [The whole-page operation of D3 makes each command step hold two copies of the page's shapes] → Fine at diagram sizes; if it shows in memory, a later change can diff the lists without changing behavior.
- [Automatic placement does not follow the canonical arrangement of the norm (L1 to L11)] → Documented as a non-goal; `describe` warnings catch what breaks the norm structurally, and `at` is always available. The skill (`agent-skill`) will carry recipes with coordinates.
- [The names table of D13 duplicates the dictionaries] → A Vitest test fails on any drift.
- [The face of an avatar is checked for its form only; a face the page does not know is drawn with the page's fallback] → Recorded; `agent-cli` or `agent-skill` can list the faces from `src/i18n/faces.ts` if agents need it.
- [The fitting of D15 changes how a file written by another program opens (its Post-its grow)] → Only upward, only for Post-its and free texts whose text needs more height; a file saved by the app already has the grown heights, so nothing changes for it. Existing e2e and fixture tests guard the rest.
- [`deny_unknown_fields` with internally tagged enums may be refused by serde] → D1 names the fallback.
- [Commands refused with `busy` while a text is open could surprise the live mode of `agent-mcp`] → That change decides whether to close the text first; this one keeps the open text safe.

## Migration Plan

No file format change: commands write the fields that gestures already write; the format version stays 1. No migration. The decision record `docs/decisions/NNNN-agent-commands.md` (next free number) is written during apply, with its row in `docs/decisions/README.md`.

## Choices made during apply

Recorded here because nobody could be asked during the run (the simplest reading of the brief):

- **D1, the serde shape.** `Command::Create(CreateSpec)` is a newtype variant of the internally
  tagged enum; the four other operations are struct variants. A child of `children` is its own
  type `ChildSpec` (the members of `CreateSpec` but `in`), so that `in` on a child is refused by
  the parser and by the schema alike. `Input::Command` boxes the command (clippy's size rule).
- **D4.** `created` is read from the two shape lists in paint order, which puts the parents first
  for every kind the vocabulary creates (a parent always comes earlier in the paint order).
- **D7, move.** A move by `to` or `by` stops a Base at contact by the non-overlap clamp in one
  segment (a drag reaches the same contact through its pointer steps; the two agree within the
  precision of the bisection). A move with `in` takes a place in the container as `create` does and
  is not clamped: it is a placement, not a drag.
- **D7, set.** A `set` member the kind does not have is `invalidValue` (a label on a kind with no
  text, a fill on a kind whose fill is its own). The figure of a kind change is the variant of its
  `Primitive`.
- **D13.** `parents` lists every non-legacy container, the kind itself included when it contains.
  `members` also names `children` and `members` for a container, and `card` and `language` for the
  kind with a banner strip (the official card).
- **D14.** The gateway method is `applyCommand`: `BoardGateway.command` already relays the menu
  commands of the desktop shell. The hook method keeps the name `command`.
- **D15.** At an open every page is listed in session state; a delta lists only the shapes of the
  current page (the page can only measure what it draws), so the shapes of another page are listed
  when it is entered.
