# 0070 — One free stack above the unFIX elements, four commands and a context menu

- **Date**: 2026-11-09
- **Status**: Accepted pending the owner's review (owner's brief of issue #139); see "To check by the owner"
- **Change**: `stacking-order` (issue #139, UI batch 2026-11-05)
- **Builds on** the layer ranks of `unfix-shapes` (L, `unfix/02-lire-le-schema.md`), the pages of
  `pages-model` (the order lives in each page) and the key table of `help-dialog` (decision 0039).

## Context

Everything that is not an unFIX element was stacked by a fixed rank per kind: an image always under
a Post-it, a Post-it always under a free text. A workshop board needs to send a Post-it below an
image or bring a card above a note. The owner decided on 2026-11-04 to give these elements one free
stack, reordered with the four commands of tldraw's Arrange menu, while the unFIX elements keep the
layering by type of the norm.

## Decisions

1. **Two zones, one free rank (D1).** `board-model` exports `FREE_LAYER = 100`. The Post-it, the free
   text, the image, the card and the legend share it; every unFIX kind keeps its rank (80 or lower).
   A shape is a free element when its effective layer is `FREE_LAYER` (`membership::is_free`), so a
   Base drawn as a marker (rank 80) is an unFIX element and no rule reads a key. The insertion rule
   (`paint_index`, `layer_index`) is unchanged and gives "a new free element on top of the free
   stack, a new unFIX element below every free element" for creation, import, cards, the legend,
   paste, duplicate and Alt drag.
2. **The former rank is data of the row (D2).** `ShapeDef.legacy_layer` holds the rank of the kind
   before this change (image and card 90, free text 110, every other kind its own rank); it is read
   only to normalise an older file, and serialised to the page (`legacyLayer`).
3. **The invariant and the rules (D3).** Every page holds its unFIX elements first, then its free
   elements in the user's order. `crates/board-core/src/stacking.rs` holds the pure functions:
   `free_start`, `plan(doc, selection, command)` (the new order of the free zone, or nothing when the
   command changes nothing), `available` and `normalise`. Bring to front and send to back put the
   selected free elements at an end, keeping both relative orders. Bring forward walks the selected
   free elements from the topmost down; each scans up to the next selected element (not included)
   and passes the nearest unselected free element whose drawn outline overlaps it
   (`polygons_overlap` on `shape_polygon`, rotation included, touching counts as apart). Send
   backward mirrors it down to the bottom of the free stack. A selected group is the selection of
   all its shapes, so `plan` takes no separate list of groups (the task wording named one; the
   selection already holds the members).
4. **One input, one step (D4).** `Input::Arrange { command }` turns the plan into `Op::Reorder`
   operations of one shape at a time, each valid when applied, recorded as one entry; a plan of
   nothing records nothing, so the redo stack is kept. Ignored during a gesture or with a text open.
   The selection and every parent are kept.
5. **The right click is an input (D5).** `Input::ContextPress { x, y }` hit-tests like a click: the
   selection becomes the unit a click selects unless it already holds the pressed shape; the delta
   of that input carries `context_menu: true` when a shape was hit. No history entry.
6. **The availability is a query (D6).** `Board.stack_commands()` gives the four flags when the menu
   opens, relayed by `BoardGateway.stackCommands()`; computing it in every delta would run overlap
   tests during every drag frame.
7. **The keys on other layouts (D7).** A `KeyBinding` may read the physical key (`code`) or the
   character typed whatever Shift or Alt the layout needs (`typed`, refused with the accelerator,
   except Ctrl with Alt on Windows and Linux, which is AltGr). Bring forward is Alt with
   `BracketRight`, send backward Alt with `BracketLeft`, checked first; bring to front is the
   character `]`, send to back `[`. A code binding keeps its `key` (the character the Help dialog
   names). Consequences: on the French AZERTY layouts, the end commands come from the typed bracket
   (AltGr+5 and AltGr+° on Windows and Linux, Alt+Shift+5 and Alt+Shift+° on macOS) and the step
   commands from Alt with the two keys right of P (`^` and `$`); on a layout that types a bracket on
   the physical bracket key with Alt, that key with Alt is the step command. The keys act on the
   board and the buttons of the page, not in a text field or the page list (`pageKeyOwner`), and not
   while a text is open or a modal dialog is open.
8. **A generic context menu (D8).** `src/app/menu/ContextMenu.tsx` takes its items as data (id,
   label, shortcut, disabled): `role="menu"`, items `role="menuitem"` with `aria-disabled`, test ids
   `context-menu` and `context-menu-<id>`, placed at the pointer or at the centre of the selection
   and moved as little as needed into the window, focus on the first item, Up and Down wrapping,
   Home, End, Enter, Space and Escape, a press outside caught on the document in the capture phase
   (a right press outside also swallows its own context menu event). `src/app/board/stack-menu.ts`
   gives the four items, their labels in the document's language and their shortcuts written by
   the renderer of the Help table. The gateway always prevents the browser's menu, opens nothing on
   a Control press on macOS (the lasso), while the menu or a modal dialog is open or during a
   gesture; Shift+F10 and the Menu key open the menu over the selection and send no input. The pages
   `ActionsMenu` keeps its own placement (no refactor: its anchor and tooltips differ).
9. **The marker and the normalisation (D9).** `Document.stack` is optional, read leniently (absent
   or `null` is `None`, a number itself, anything else `Some(0)`). Every save writes `"stack": 1`
   last in `document.json`, whatever the document held. `Editor::open` normalises every page after
   the marker places and before the parents: a stable partition (unFIX then free, each in the order
   of the file) and, for a file without the marker, a stable sort of the free elements by
   `legacy_layer`; it then records the marker on the document. No undo step, no modified state. A
   file written by this application before the change was always sorted by rank, so the sort is the
   identity on it. `seed` does not normalise (fixtures replay their document). The format version
   does not change.
10. **Copies (D10).** No new code: with one free rank, copies go to the top in fragment order.
11. **Help (D11).** A ninth group, Arrange, between Move and Text: the four commands and "Open the
    context menu" (Right click, Shift+F10, Menu).
12. **Specs left unchanged (D12).** `image-import`, `selection-composition`, `clipboard`,
    `document-file` and `i18n` state no rank of a free kind.
13. **No shell part (D13).** No `HostAdapter`, IPC or application menu entry. Electron registers no
    `context-menu` handler, so the page's menu is the menu; the desktop smoke checks it and the `]`
    key.
14. **Parity fixture (D14).** `crates/board-core/tests/fixtures/stacking.json`, recorded once: a
    right click, Bring to front from the menu, `[`, Alt+], Alt+[, undo and redo. No other fixture
    changed.

## To check by the owner

- The French labels Avancer and Reculer (and Mettre au premier plan, Mettre à l'arrière-plan).
- The shortcut spelling "Alt" on macOS (the Help dialog and the menu write Alt, not ⌥).
- Whether the four commands should also get an Arrange submenu in the application menu.
- A right press outside an open text ends the edit first (as any press outside does), then opens
  the menu over the pressed shape; the spec says no menu opens "while a text is open".
