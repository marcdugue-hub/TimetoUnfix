# Design

## Context

See `proposal.md` for the motivation and `specs/` for the requirements. The state this change builds on:

- **The definitions are the table.** `crates/board-model/src/definitions.rs` holds one `ShapeDef` per kind, in layer order; the palette (`src/app/Palette.tsx`) filters the table by the `family` of a definition and renders one tile per kind; the shape toolbar (`src/app/ShapeToolbar.tsx`) and the Base toolbar (`src/app/BaseToolbar.tsx`) read their buttons from the same table. The records `AvatarSpec` (`default_face`, the look of the discs) and `IconSpec` (`key`, size, anchor, colour) carry the per-kind drawing data.
- **The Base toolbar already changes a kind in place.** `Editor::set_base_kind` (`crates/board-core/src/editor_base.rs`) accepts a kind of the Base family, changes `Shape.kind` through `change_base` and records one history entry; the equality check before the record is what makes a press on the current type add no step. The page exposes it as `BaseSession` plus `gateway.setBaseKind`, and `BaseToolbar` draws the four mini outlines with `figure`.
- **The creation tool is one state of the editor.** `Editor::set_tool` (`crates/board-core/src/editor.rs`) stores the kind of the armed tool; the palette marks the tile whose kind equals `tool`; Escape clears it. Creation gives an avatar `lead: false` explicitly (`editor_lifecycle.rs`, line 43) and its face from `AvatarSpec.default_face`.
- **The files hold the kind key and nothing else about the type.** `document.json` writes `kind` as a string; an unknown key is refused (`document-file`), so a kind kept only for old files must stay a definition.
- **Layering** stays as `src/layering.test.ts` and `crates/board-core/tests/layering.rs` enforce it: the table is data, the rules read `role` and never a key, the page draws and relays, no file library in the core, no shell below the page.

## Goals / Non-Goals

**Goals:**

- Five palette groups whose composition and order match `icon-toolbar`, with the 25 shape tiles unchanged in number but not in composition.
- Four Turf rows and one Turf tile, with the type changed in place from the shape toolbar and an old `turf` shape kept readable.
- Four avatar rows and four tiles, one per face and role the user starts from, with one creation rule.
- Pressing a pressed tile disarms, through the same state as Escape.

**Non-Goals:**

- No new document field, no new document setting, no change to the file format or its version 1.
- No change to the Base toolbar, to its four type buttons, its fill swatches or its sub-menus.
- No change to the avatar toolbar: it still changes the face, the role and the name of any avatar.
- No shell-dependent part: nothing goes through the `HostAdapter`, the preload, the IPC handlers, the application menu or the Electron windows. The web and desktop builds share every part of this change.
- No new interaction rule and no unFIX validation: the four Turf types and the four avatar starting points are choices of the user, not constraints (the product lets the user do anything, `AGENTS.md`).

## Decisions

### D1: `in palette` and `legacy` are two properties of a definition

`ShapeDef` gains two booleans:

- `in_palette`: the palette draws a tile for this kind. It is true for the Strongly Aligned Base, the ten Forums, the Team of Teams Turf, the seven Crews, the four avatars, the Post-it and the free text: 25 kinds. It is false for the three other Base types, the three other Turf types and the old `turf`.
- `legacy`: the kind exists only so that a file written before this change still opens. It is true for `turf` alone, and a legacy kind gets no tile and no type button. It is what lets the Turf toolbar offer the four types without reading the key of a kind: it filters the Turf family on `!legacy`.

Two booleans, not an enum, because they answer two different questions ("does the palette show it?" and "may a control offer it?") and the three combinations are all real: a Base type is `in_palette: false, legacy: false` (reached by the toolbar), the Team of Teams Turf is `true, false`, the old Turf is `false, true`. The table stays in layer order; the palette order is a layout concern of the page (D2).

Alternative rejected: a `PaletteGroup` enum in the model. The palette's grouping is a view of the data, and adding a second classification to the model would make two tables agree by hand for no rule. The definitions keep their semantic `family`; the page owns the group layout.

### D2: The page owns the five groups, the definitions keep the layer order

`src/app/Palette.tsx` replaces `FAMILIES` with one constant of the five groups, in the order of `icon-toolbar`:

| Group (i18n key) | Families | Tiles |
|---|---|---|
| Base and Turf (`palette.family.baseTurf`) | Base, Turf | Strongly Aligned Base, Team of Teams Turf |
| Forums (`palette.family.forum`) | Forum | ten |
| Crews (`palette.family.crew`) | Crew | seven |
| Notes (`palette.family.note`) | Note | Post-it, Text |
| Avatars (`palette.family.person`) | Person | four |

Each group is a `fieldset` with `data-testid="palette-group-base-turf"`, `palette-group-forum`, `palette-group-crew`, `palette-group-note` and `palette-group-person`; the laser group keeps `palette-group-laser` and keeps coming last. Within a group the page keeps the order of the table, which is already layer order, so the Base tile comes before the Turf tile and the four avatar tiles follow the table. The palette filters on `in_palette && !legacy`; the definition table is not reordered, so the layer ranks and the model tests stay as they are. The grouping is a pure function `paletteGroups(definitions)` in the page, so a Vitest test checks the five groups, their order and their 25 tiles without a browser.

Alternative rejected: reorder the table to make the groups contiguous. The table is the layer order that the paint order, the tests and the future kinds rely on; the page is the only place that needs another order.

### D3: One Base tile, the Strongly Aligned kind

`baseStronglyAligned` is the only Base kind with `in_palette: true`; the three others are hidden but not legacy, so the Base toolbar keeps offering them and every old file keeps its type. The tile test id stays `palette-baseStronglyAligned`, which is also what the existing palette tests use for a Strongly Aligned Base.

Tests that used the tiles of the other Base types are edited with the same intention, as the brief allows: a test that needs a Fully Integrated Base to exist for a drawing rule seeds it through the e2e hook when its subject is the drawing, and a test whose subject is the palette or a creation gesture creates the Strongly Aligned Base with the tile and presses the type button of the Base toolbar. The reason of each edit is written in the commit message. Two e2e helpers, `makeBase(page, kind, at)` and `makeTurf(page, kind, at)` (create with the tile, press the type button when the kind is not the one the tile creates), keep the gesture tests readable.

### D4: Four Turf rows, one tile, and a legacy row

The four types are four rows of the table, in the order Team of Teams, House, Product Area, Business Unit, after the old row `turf`. Each row repeats the role, the primitive (`Rect`), the layer 40, the size 393 by 112, the style (`#d9d9d9`, `#bfbfbf`, no radius), the label insets and the text anchor of `turf`; only `key`, `name_key`, `icon` and `in_palette` change. The old row becomes `in_palette: false, legacy: true` and keeps the fence. The Team of Teams row is the only Turf type with `in_palette: true`; the other three are `false, legacy: false` and are reached from the Turf toolbar.

The four pictograms are added to `assets/pictos/` and to its README with the following sources (no official image, no Microsoft Office icon):

| Kind | File | Drawing | Upstream | Set | License |
|---|---|---|---|---|---|
| Team of Teams | `turf-team-of-teams.svg` | three heads and two wave arcs | original drawing | unFIX board | MIT |
| House | `turf-house.svg` | the Lucide house with one window | `house`, modified | Lucide 1.55.0 | ISC |
| Product Area | `turf-product-area.svg` | a dashed square with two diagonal arrows | original drawing | unFIX board | MIT |
| Business Unit | `turf-business-unit.svg` | a gear | `settings` | Lucide 1.55.0 | ISC |

The old `turf` keeps `turf.svg` (`fence`, Lucide, ISC). The new rows take the black colour of the other unFIX pictograms (`#000`), so the pictogram follows the same disc rule as the other shapes (`shape-icons`); the old grey `#595959` of the fence stays on the legacy row only.

### D5: The Turf type toggle is the Base type toggle, generalised

`editor_base.rs` gains one private helper, `change_kind(family, legacy_forbidden, wanted)`, which holds the body of today's `change_base`: it refuses while a gesture runs, requires exactly one selected shape of the family of the target, builds the after-shape, records one entry, updates the selection and marks the drawing dirty. `set_base_kind` calls it with the Base family (no legacy kind there); a new `set_turf_kind` calls it with the Turf family and refuses a target whose definition is `legacy` (the old fence). The equality test of the helper is what makes pressing the current type add no step, and the same `Shape.kind` assignment is what keeps the id, the geometry, the text, the style, the parent and the paint place. Nothing filters the selected shape by key.

The page gains `gateway.setTurfKind(kind)` (`Input::SetTurfKind` in the core input and the WASM binding). The core validation is the only guard; the page picks the buttons from the table.

Alternative rejected: a second copy of `change_base`. The Base toolbar proved the rule; copying it would let the two drift, and the family plus legacy parameters state exactly the difference between the two toolbars.

### D6: The Turf toolbar is the shape toolbar with a type block at its head

`src/app/ShapeToolbar.tsx` already has the placement rule of the Base and shape toolbars (above or below, 12 pixels, inside the board, clear of the handles). It gains an optional leading block:

- the four type buttons of the Turf family with `!legacy`, in the order of the table, drawn as a 22-pixel mini grey band with `figure` and its pictogram, with `data-testid="turf-kind-<key>"`, `aria-pressed` and the name of the kind;
- a divider between the block and the icon colour button; the rest is untouched (`shape-icon-color`, divider, `text-font`, `text-color`, then the optional `reset-text-box`).

`BoardPage` passes the definitions and `onKind` to `ShapeToolbar`; the component itself decides whether the only selected shape is a Turf from its definition's family, so no new session field and no new gateway state are needed. The container keeps `data-testid="shape-toolbar"` for every kind, so the existing shape-toolbar tests keep working; a Turf is found by its type buttons. The keyboard comes for free: the buttons are native buttons in the toolbar, reached with Tab and pressed with Enter or Space. The Base toolbar is not touched.

Alternative rejected: a separate `TurfToolbar` component. It would duplicate the placement, the resize-observer and the three sub-menus of `ShapeToolbar` for a block of four buttons, and a later change would have to keep two placement rules in step.

### D7: Four avatar rows, one creation rule, one new field

`AvatarSpec` gains `default_lead: bool`. The four avatar rows share every value except `key`, `name_key`, `default_face` and `default_lead`:

| Kind | Face | Role | English | French |
|---|---|---|---|---|
| `avatar` (kept) | `grinning-face` | Member | Avatar | Avatar |
| `avatarSlightlySmiling` | `slightly-smiling-face` | Member | Slightly smiling avatar | Avatar légèrement souriant |
| `avatarSmiling` | `smiling-face` | Member | Smiling avatar | Avatar souriant |
| `avatarLead` | `smiling-face-with-smiling-eyes` | Lead | Lead avatar | Avatar Lead |

The four faces are friendly and neutral; the first three are the default faces of the bundled set that read best at 20 document units. The Lead tile uses the double ring and the grey disc that `avatarLayer` already draws from `lead`, and the face with smiling eyes keeps it friendly. `create_shape` writes `lead: spec.default_lead` instead of `false`; every later face, role and name change stays the avatar toolbar's. Keeping the key `avatar` for the first tile is deliberate: it is the key of every avatar of the files written before this change, so an old file opens as the first Member without a migration and the existing tile test id stays. The tile draws the Lead look by passing a synthetic `{ face: default_face, lead: default_lead }` to `avatarLayer`.

Alternative rejected: four tiles that call one kind with a face and a role. It would make the palette a list of commands with hidden parameters instead of the table of kinds, break the one-tile-per-kind rule, and leave the file with no way to say which tile started a shape. Four rows are the same mechanism as the four Base types and the four Turf types.

### D8: Pressing a pressed tile disarms in the core

`Editor::set_tool` becomes: filter the kind to a definition, then set the tool to `None` when the wanted kind equals the armed one, and to the kind otherwise. The page keeps sending the same `setTool` input on a press; it re-renders from the relayed `tool`, so the tile unpresses itself. This is the same state change as Escape and adds no history entry (setting the tool never did). The laser tile keeps its own toggle: it is not a shape kind and does not go through `set_tool`. A `legacy` kind has no tile, so the rule is never reached for it.

Alternative rejected: a page-side toggle. The tool belongs to the core (`setTool`, creation, Escape); a second owner in the page would let the two disagree after a delta.

### D9: The names live in the dictionaries, and the two dead group keys go

The dictionaries gain `palette.family.baseTurf` ("Base and Turf" / "Base et Turf") and seven `kind.*` keys (the four Turf types and the three new avatar kinds; `kind.avatar` and `kind.turf` already exist), and lose `palette.family.base` and `palette.family.turf`, which no component reads after D2. The old `kind.turf` stays ("Turf" in both languages). The French Turf type names keep the English type words of `unfix/05-base-turf-gouvernance.md` and only move "Turf": "Turf Team of Teams", "Turf House", "Turf Product Area", "Turf Business Unit". The first avatar tile keeps the name "Avatar" in both languages; the three others carry the face they start from, and the Lead tile says "Lead" as the avatar toolbar already does. No visible word is added to any button.

The unit tests are updated with the table: 32 kinds, 32 different names in each language, each name containing the term of its family, the four Turf names in order, the four avatar names, and the group names. The e2e names follow the specs.

### D10: The old Turf is written back as it is

The old row is a definition, so the codec needs no change: `document.json` keeps writing the key `turf` and opens it because the table holds it. The file is refused only for a key that has no definition, which is unchanged. Opening the old kind converts nothing and records nothing; the shape toolbar shows the four types with none pressed; the first type chosen goes through D5 and is one history entry, so the next save writes the new key. The kind of a shape saved without a conversion is written back as it was, and the document bytes of that shape do not change.

### D11: Test migration, with the same intention

- **Rust (`board-model`)**: the table has 32 rows; the layer array and the sizes include the new rows; a test asserts the 25 visible kinds, the three hidden Base kinds, the four Turf types in order, the Team of Teams visibility, the four avatar kinds and their default roles. `board-core` gains tests for `set_tool` toggling, `set_turf_kind` (in place, one entry, current type no entry, legacy target refused, old `turf` converted) and the avatar default role.
- **Vitest**: `src/i18n/i18n.test.ts` (32 kinds, names, group keys), and any unit test that reads the palette composition.
- **Playwright**: the specs named in the proposal. Tests that create a hidden Base or Turf kind by tile switch to `makeBase`/`makeTurf`, or seed the document when the subject is only the drawing; a test whose subject is the palette or a tile keeps the real gesture on the 25 visible tiles. The group test ids move to `palette-group-base-turf`; the tile count stays 25. The old `turf` scenarios seed the document (no tile exists) and then use the real toolbar to convert. No test is skipped, weakened or deleted.
- **Fixtures**: a recorded parity session that creates a hidden kind (a Base type or the old Turf) is changed only if the spec legitimately changes it; the diff is explained in the commit. No fixture is regenerated to hide a regression.

## Risks / Trade-offs

- **The 25 tiles hide seven kinds; a user cannot create a House Turf directly.** → The Turf tile plus one press on the Turf toolbar is the intended gesture (the Base pattern), and the toolbar is on the shape, not in a menu. The number of gestures is the same as before for the first type and one more for the other three; the types are discovered where they are used.
- **The old `turf` is invisible but defined.** → It is reachable only through a file, and the toolbar converts it; `legacy` keeps it out of every control, and the `in_palette`/`legacy` tests guard the table.
- **Old tests rely on the four Base tiles and the single avatar tile.** → D3 and D11 edit them with the same intention; the commit message names each reason, and the suite is not weakened. The layer and palette counts stay 25, which limits the churn.
- **A new `Input` variant changes the recorded WASM bindings.** → `src/core-pkg` is generated by `npm run build:core`; the input is additive and the parity fixtures still drive the same recorded inputs. No fixture change is expected.
- **The Lead tile is a kind whose default role is not stored in the definition of the shape.** → `default_lead` lives in `AvatarSpec`, like `default_face`; the created shape stores `lead: true` in the existing optional field, so the file needs no new field and an old reader sees a normal Lead avatar.

## Migration Plan

No document migration: every existing key stays defined, the four Base rows and the `turf` row are untouched in meaning, and the format version stays 1. The new keys only appear in documents written after the change, and an older application refuses those files as unknown kinds, which is the accepted forward-compatibility rule of `document-file`. The code lands behind no flag: the table, the page and the tests change together, and the branch `change/palette-reorg` is merged by a pull request once CI is green. Rollback is a normal revert: no file written by this change is converted unless the user chose a type, and the old `turf` remains readable.

## Open Questions

None. The choices left open by the brief are recorded here: the three faces (D7), the four pictogram sources (D4), the group label ("Base and Turf", D9) and the place of the old Turf (D4, D10). Changing a face or a pictogram later is a change of one row and its asset, with no spec change.

## Implementation notes (apply, 2026-10-26)

Three points that the specs left open, or that could not be read literally, and how they were settled:

- **"A Turf type is one undo step to create"** (`unfix-shapes`). The only gesture that creates a Turf is the one tile, which creates a Team of Teams Turf; reaching the Business Unit type is a second gesture (D6), so the history holds two entries and the scenario as worded ("presses undo once") cannot hold for a type other than the first. The test keeps its name and checks what the requirement is about — one creation is one undo step, and a redo gives the shape back with the same id, position, size and place in the paint order: it presses undo twice (the type change, then the creation) and redo twice. The alternative would have been a second palette tile, which D4 rejects.
- **"The four Turf pictograms are declared"** (`shape-icons`). The declaration lives in `assets/pictos/README.md`, which a browser cannot read, so the scenario is a Vitest test in `src/app/icons/icons.test.ts` (the suite that already checks every file against the README) instead of a Playwright one. The other scenarios of `shape-icons` stay in `e2e/shape-icons.spec.ts`.
- **A name for the group of type buttons.** The Turf toolbar needs a label for the fieldset that holds its four type buttons; it takes a new key, `turf.types` ("Turf type" / "Type de Turf"), on the pattern of `base.types`. No button carries a visible word.

The rest of the fine choices: the one Base tile keeps the test id `palette-baseStronglyAligned` and the one Turf tile is `palette-turfTeamOfTeams`; the four avatar tiles are `palette-avatar`, `palette-avatarSlightlySmiling`, `palette-avatarSmiling` and `palette-avatarLead`; the type buttons are `base-kind-<key>` (unchanged) and `turf-kind-<key>`; the two e2e helpers are `makeBase(page, kind, at)` and `makeTurf(page, kind, at)`. The e2e hook gained `definitions()`, so that a browser test can check the 32 kinds without a tile for seven of them.
