# Proposal

## Why

Everything that is not an unFIX element (Post-it, free text, image, card, legend, and later the free shapes and the connectors) is stacked today by a fixed rank per kind: an image is always under a Post-it, a Post-it always under a free text. The user cannot send a Post-it below an image or bring a card above a note, which a workshop board needs every day. The owner decided on 2026-11-04 (issue #139) to give these elements one free stack, reordered with the four commands of tldraw's Arrange menu, while the unFIX elements keep the layering by type of the norm (L, `unfix/02-lire-le-schema.md`). It comes now, before the free shapes and the connectors are built on the old ranks.

## What Changes

- **Two zones.** The unFIX elements (Bases, Bases drawn as markers, Forums, Turfs, Crews, avatars, stars, lifecycle badges, teaming options) keep their layer ranks and are not reorderable. The free kinds (Post-it, free text, image, card, legend) share **one layer rank, 100**, above the highest unFIX rank (80), and form **one free stack**: every free element is drawn above every unFIX element, and their relative order is the order of the document, which the user changes. A new free element goes on top of the free stack. **BREAKING for tests and behavior**: a Post-it created after a free text is now in front of it, and an image or a card added after a Post-it is now in front of it.
- **Four commands** on the free elements of the selection, keeping their relative order: **Bring to front** (`]`), **Bring forward** (`Alt+]`, one step above the next free element that overlaps it), **Send backward** (`Alt+[`), **Send to back** (`[`, still above every unFIX element). The shortcuts read the character typed (`]`, `[`), so other layouts that type them work; Alt with the physical keys `BracketRight` and `BracketLeft` reaches the two step commands on any layout.
- **A context menu**: a right click on the selection (or on a shape, which it selects first), Shift+F10 or the Menu key opens a menu of the page with the four commands and their shortcuts, in the language of the document. An item that would do nothing is disabled, and every item is disabled when the selection holds no free element. The menu is a generic component that later changes extend.
- **One undo step** per command; a command that changes nothing adds no step. Copy, paste and duplicate keep the relative order and put the copies on top of the free stack.
- **The order travels in the file** as the order of the shapes, and `document.json` gains an optional field `"stack": 1`, written by every save from now on. A file without it (written before this change) is normalised once at open, by a stable sort of its free elements on the rank their kind had before (image and card 90, Post-it and legend 100, free text 110), so that it looks the same. Every file, marked or not, opens with its free elements above its unFIX elements. The format version does not change.
- **The Help dialog** gains an Arrange group with the four commands and the keys that open the context menu.
- A decision record (written at apply, next free number) and its row in `docs/decisions/README.md`.

## Capabilities

### New Capabilities

- `stacking-order`: the free stack above the unFIX elements, the four commands and their rules, the shortcuts, the context menu, copy and paste on top, the order in the file and the one-time normalisation of an older file.

### Modified Capabilities

- `shape-definitions`: "Every kind has a definition" (a definition also holds the rank its kind had before the free stack; the image scenario follows the free stack).
- `unfix-shapes`: "Layer ranks follow the layering of the norm" (the five free kinds share the rank 100; a Post-it created later is in front of a free text).
- `shape-lifecycle`: "Created shapes take their place in the paint order" and "An imported image takes its place and its parent like an avatar" (a new free element goes on top of the free stack).
- `post-it`: "A post-it is a free shape" (drawn in the free stack, above every unFIX element).
- `free-text`: "A free text is a contained shape with no fill and no outline" (same).
- `unfix-cards`: "A card is an image with a banner" (a card is added on top of the free stack, no longer below the Post-it).
- `legend`: "The legend is a free shape of automatic size" (drawn in the free stack).
- `undo-redo`: added "Changing the stacking order is one undo step".
- `help-dialog`: "The Shortcuts tab lists the commands in groups" (nine groups, with Arrange) and "The shortcut keys are the ones of the platform" (the names of the new keys).
- `board-core`: added "Stacking commands replay identically" (a parity fixture with the commands and the context press).
- `desktop-shell`: added "The context menu and the stacking keys work in the desktop app" (the page's menu, no native menu; the keys reach the page).

`image-import`, `selection-composition`, `clipboard`, `document-file` and `i18n` were looked at and get no delta: none of their requirements states the rank of a free kind or contradicts the free stack (design D12).

## Impact

- Model (`crates/board-model`): the ranks of `image`, `card`, `text` become 100 (`postIt` and `legend` stay 100), a constant `FREE_LAYER`, a field `legacy_layer` on `ShapeDef`, an optional `stack` field on `Document`.
- Core (`crates/board-core`): a module `stacking.rs` (the free stack, the four commands, their availability, the normalisation), `Input::Arrange` and `Input::ContextPress`, a `context_menu` flag in the delta, the normalisation called by `Editor::open`.
- Codec (`crates/board-file`): `encode` writes `"stack": 1`.
- Binding (`crates/board-wasm`): a query for the availability of the four commands.
- Page: a generic `src/app/menu/ContextMenu.tsx`, the board's context menu in `BoardPage.tsx`, the keys in `src/app/board/key-bindings.ts`, the events in `gateway.ts`, the Help table in `src/app/help/shortcuts.ts`, labels in `src/i18n/en.ts` and `fr.ts`.
- Tests: `cargo test` (model, core, codec, a new parity fixture), Vitest (keys, shortcuts table, dictionaries), Playwright (a new `e2e/stacking-order.spec.ts` and the scenarios of the modified specs), a desktop smoke spec in `e2e-desktop/`.
- Shell: no new IPC, no `HostAdapter` method, no native menu entry; Electron shows no native context menu, so the page's menu is the menu. Touchy: the gate runs with `--desktop`.
