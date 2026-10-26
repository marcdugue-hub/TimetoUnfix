# Proposal

## Why

The palette still offers a tile for each of the four Base types, although the Base toolbar now changes a Base's type in place (decision 0023), so three of those tiles duplicate a command that is one click away on the shape itself. The Turf has four official types (`unfix/05-base-turf-gouvernance.md`, "Les 4 types de Turf", cards 209 to 212) but the palette creates one undifferentiated grey band, and the single avatar tile always creates the same Member face even though the role and the face are the two things an avatar is read for. Issue #69, fourth change of the UI batch 2026-10-26; it is independent of the nested changes and runs after `keyboard-edit`.

## What Changes

- **The palette holds five groups, in this order**: Base and Turf (one Base tile, which creates a Strongly Aligned Base, then one Turf tile, which creates a Team of Teams), Forums, Crews, Notes (Post-it then Text), Avatars (four tiles). The existing tile look, tooltips and accessible names are kept; the three other Base tiles, the three other Turf type tiles and the single avatar tile disappear. The panel still holds 25 shape tiles.
- **The Base type is changed only from the Base toolbar** (unchanged, decision 0023). The four Base kinds stay in the table of definitions, so every existing file opens unchanged.
- **The Turf has four types**: Team of Teams, House, Product Area and Business Unit, one row of the table each, with the same grey band, rectangle behaviour, size and role, and one open-license pictogram each (people with waves, house, dashed square with diagonal arrows, gear), recorded in `assets/pictos/README.md`. The old `turf` kind (fence) stays a row, hidden from the palette, so files written before this change still open.
- **A Turf toolbar** appears on a selected Turf, in the pattern of the Base toolbar and of `shape-toolbar`: four type buttons that change the kind in place (same id, position, size, label, parent, descendants, style and place in the paint order, one undo step), followed by the icon color, font and text color the shape toolbar already offers. An old `turf` shows no pressed type button; choosing a type converts it.
- **Four avatar tiles**: three Member avatars with three different friendly, neutral faces of the bundled set, and one Lead avatar (the grey disc with the double ring). Each tile creates an avatar with that face and role; the avatar toolbar changes them afterwards. The four kinds share one row shape and one behaviour.
- **Pressing a palette tile that is already pressed disarms the tool**, exactly like Escape. The rule applies to every shape tile, not only to the new ones.
- **The dictionaries name the new kinds, the new group and the four avatar tiles in French and in English**, and the type names keep the unFIX terms (`unfix/10-sources-et-limites.md`).
- **The document format does not change**: no new field, no new version, no shell dependency. The old `turf` kind remains readable and is written back as it is until the user converts it.
- **The tests that created a hidden Base kind with its tile** now create a Base and change its type, or seed the kind through the test hook; every edit is made with the same intention and its reason is written in the commit message. Tests that count palette tiles keep counting 25, with the new composition.

## Capabilities

### New Capabilities

None: this change completes requirements of existing capabilities and introduces no capability of its own.

### Modified Capabilities

- `icon-toolbar`: the five palette groups, their order and composition, the Base tile that creates a Strongly Aligned Base, the four avatar tiles, and the tile look and disc of the new kinds.
- `unfix-shapes`: the four Turf types as four grey bands with one pictogram each, the Team of Teams tile, and the old `turf` kind kept for files.
- `shape-definitions`: `in palette` as a property of a definition, the seven kinds hidden from the palette, the four Turf kinds, the four avatar kinds and their default role, and the palette listing of the 25 visible kinds.
- `shape-icons`: the pictogram of each Turf type (people with waves, house, dashed square with diagonal arrows, gear), the fence of the old `turf`, and the disc behind each of them.
- `shape-toolbar`: the four Turf type buttons at the head of the toolbar of a selected Turf, the in-place kind change and its undo step, and the conversion of an old `turf`.
- `avatars`: the four avatar kinds, the face and role that each tile gives, and the Lead tile.
- `shape-lifecycle`: pressing a pressed tile disarms the creation tool, like Escape.
- `i18n`: the names of the new kinds, of the group Base and Turf and of the four avatar tiles in both languages, the 32 kind names, and the two avatar-toolbar sentences that spoke of one avatar tile.
- `document-file`: a file that holds the old `turf` kind still opens and is written back unchanged until a type is chosen.

## Impact

- `crates/board-model/src/definitions.rs`: four Turf rows, four avatar rows, an `in_palette` property and the default role of an avatar; the table goes from 25 to 32 definitions, 25 of them visible in the palette.
- `crates/board-core`: `set_tool` treats the armed kind again as a disarm; a `set_turf_kind` input changes the kind in place through the same helper as `set_base_kind`; creation gives an avatar the default role of its kind. `crates/board-wasm` relays the new input.
- `src/app/Palette.tsx` (five groups and the `in_palette` filter), `src/app/Tile.tsx` (the Lead avatar disc), `src/app/board/gateway.ts` (the Turf session), `src/app/ShapeToolbar.tsx` (the four type buttons at the head of a Turf toolbar), `src/app/BoardPage.tsx`, `src/i18n/en.ts` and `src/i18n/fr.ts`.
- `assets/pictos/`: four new pictograms and their rows in `assets/pictos/README.md`; no official image and no Microsoft Office icon.
- Tests: `crates/board-model` (the 32 rows and the palette property), `crates/board-core` (tool disarm, Turf kind change, avatar default role), `src/i18n/i18n.test.ts` and the palette/page unit tests, then `e2e/icon-toolbar.spec.ts`, `e2e/unfix-shapes.spec.ts`, `e2e/shape-definitions.spec.ts`, `e2e/shape-icons.spec.ts`, `e2e/shape-toolbar.spec.ts`, `e2e/avatars.spec.ts`, `e2e/shape-lifecycle.spec.ts`, `e2e/i18n.spec.ts`, `e2e/document-file.spec.ts` and the suites that create a Base kind or count the palette tiles.
- A decision record in `docs/decisions/` (next free number, 0032) at apply time. Nothing goes through the `HostAdapter`, the preload or the Electron main process, and no document setting is added.
