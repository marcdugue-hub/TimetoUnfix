# Design

## Context

- The paint order is the order of `Document.shapes` (and of `Page.shapes` for a parked page): first drawn first. The page receives it in `Delta.order` whenever it changes and draws the SVG children in that order; the hit test of the core walks it from the top.
- The order is kept by insertion only: `Editor::paint_index(layer)` (`editor_lifecycle.rs`) and `membership::layer_index` put a new shape after the last shape whose *effective* layer rank is the same or lower (a Base drawn as a marker takes the avatars' rank 80, `membership::effective_layer`). `settle_mode` and `place_by_effective_layer` move a shape whose mode changed. Nothing sorts the shapes at open: `Editor::open` runs `normalize_page` on each page (groups, angles, markers, marker places, parents), and the codec reads the array as written.
- Ranks today (`crates/board-model/src/definitions.rs`): Base 20, Forum 30, Turf 40, Value Stream 50, Governance and Platform 60, Capability and vertical Crews 70, avatars, stars, lifecycle badge and teaming options 80, image and card 90, Post-it and legend 100, free text 110. So a document written by the application always holds its shapes sorted by rank, and its free elements always after its unFIX elements.
- History: `Op::Reorder { id, from, to }` already exists (used by `settle_mode`), and an `Entry` of several ops is undone in reverse order.
- Copies: `insert_copies_unrecorded` (`editor_copy.rs`) inserts each copy of a fragment, in fragment (paint) order, at `paint_index(effective_layer(copy))`. The image and the legend use `paint_index(def.layer)`.
- Keys: `src/app/board/key-bindings.ts` is the one table of the keys the page handles (`KEY_BINDINGS`, `commandFor`), shared with the Help table `src/app/help/shortcuts.ts`, which `shortcuts.test.ts` checks against it. Bindings match `KeyboardEvent.key` only. Every other key goes to the core as `keyDown`.
- The page has no context menu: the board's `contextmenu` listener only prevents the default with Control (the lasso). Right-button presses are ignored by the gateway and by the core (`PointerDown { button: 0 }` only). The Electron shell installs no `context-menu` handler, so no native menu appears over the page. `src/app/pages/ActionsMenu.tsx` is the one menu of the page today (pages actions), specific to its row.
- See `proposal.md` for the owner's decisions (issue #139).

## Goals / Non-Goals

**Goals:**

- One rule, read from the definitions table, says which shapes are free; the existing insertion rule keeps working unchanged and gives "new free element on top" for free.
- The four commands, their availability and the normalisation are pure functions of the core, tested by `cargo test` first, and one undo step each.
- A context menu component of the page that later changes extend with data only.
- An older file looks the same; a file of this version is never normalised again.

**Non-Goals:**

- No reordering of the unFIX elements, no "lock", no layers panel.
- No native application menu entries for the four commands (D13).
- No change to the drawing code: the scene already draws `Delta.order`.
- No format version bump: `stack` is an optional field.

## Decisions

### D1. One free rank in the table: `FREE_LAYER = 100`

`board-model` exports `pub const FREE_LAYER: u8 = 100`. The rows `image`, `card` and `text` take `layer: FREE_LAYER` (from 90, 90 and 110); `postIt` and `legend` already hold 100 and are written `FREE_LAYER`. The highest unFIX rank stays 80, and 90 stays free. A shape is a **free element** when its effective layer equals `FREE_LAYER` (`membership::is_free(shape)`, beside `effective_layer`), so a marker (rank 80) is an unFIX element and the rule never reads a key. `DEFINITIONS` keeps its order (non-decreasing ranks, the palette order is unchanged).

With one rank, `paint_index` and `layer_index` need no change: a free shape goes after every free shape (top of the free stack), an unFIX shape goes after its rank and before every free shape. That covers creation, image import, cards, the legend, paste, duplicate, Alt drag and pasted plain text.

Alternatives: a boolean `reorderable` on `ShapeDef` (rejected: two facts that must agree, the rank and the flag; the brief puts the free kinds on one rank anyway); keep distinct ranks and reorder across them (rejected: a new Post-it would go under existing free texts, against "a new element goes on top").

### D2. The former rank is data of the row: `legacy_layer`

`ShapeDef` gains `legacy_layer: u8`, "the rank of the kind before `stacking-order`, read only to normalise a document written before it". Every unFIX row and the Post-it and the legend hold their own rank; the image and the card 90; the free text 110. The row helpers (`base`, `forum`, `turf`, `crew`, `avatar`, …) set it to their `layer`. A future free kind sets it to `FREE_LAYER` (it cannot appear in an older file). It is serialised to the page with the rest of the definition (`legacyLayer`), which lets the e2e hook check it.

Alternative: a table of former ranks keyed by kind name inside the normalisation (rejected: a rule must read the row, never the key, `AGENTS.md`).

### D3. The invariant and the module `stacking.rs`

Invariant of every page after this change: the unFIX elements first (in the layering by type the insertion rule keeps), then the free elements, in the user's order. A new module `crates/board-core/src/stacking.rs` holds pure functions on a `Document`:

- `free_start(doc) -> usize`: the index of the first free element (the length when there is none).
- `plan(doc, selection, command) -> Option<Vec<ShapeId>>`: the new order of the free zone, or `None` when the command changes nothing. The selection's free elements are the selected shapes and the shapes of the selected groups whose effective layer is free (the core already expands the selection into units for the other commands).
- `available(doc, selection) -> StackCommands`: `plan(...).is_some()` for each of the four commands.
- `normalise(doc, legacy: bool)`: D9.

The rules of the specs, written once:

- **Front / back**: the selected free elements, in their order, appended after (or put before) the unselected free elements, in theirs. `None` when the result equals the current free zone.
- **Forward**: walk the selected free elements from the topmost down; for each, scan upward from its current index to the index of the next selected free element above it (exclusive) or the end, and stop at the first unselected free element whose polygon overlaps it (`geometry::polygons_overlap(shape_polygon(a), shape_polygon(b), 0.0)`, which counts touching as apart and includes the rotation, the same polygons as the hit test); move the element to just after it. **Backward** mirrors it, scanning down to the next selected free element below or to `free_start`. Processing in that order with that bound is what keeps the relative order of the selection (spec scenarios "… keeps the order of a multi-selection").

Overlap is the drawn outline, not the axis-aligned box, so that a turned Post-it behaves as it looks (spec "A rotated Post-it overlaps by its drawn outline"). A free text's polygon is its box, the box the hit test uses.

### D4. `Input::Arrange` and its history entry

`Input::Arrange { command: StackCommand, t }` with `StackCommand` = `BringToFront | BringForward | SendBackward | SendToBack` (serde camelCase, Tsify), in the pattern of `Compose { command }`: one variant in the log. Ignored while a gesture runs or a text is open. When `plan` returns an order, the editor turns it into `Op::Reorder` operations by moving one shape at a time from the current array to the target (each op's `from`/`to` valid at the moment it is applied, so the reverse application in undo is exact), records them as one `Entry`, and leaves the selection as it is. No order, no entry: the redo stack is kept (spec `undo-redo`). Parents never change: free elements contain nothing and every container is an unFIX element below them, so `parent_for` gives the same answer before and after.

### D5. `Input::ContextPress` and the delta flag

A right click is an input, so that its selection change replays (spec `board-core`): `Input::ContextPress { x, y, t }` (screen point, like `PointerDown`). The core hit-tests the point exactly as a plain click would and finds the unit a click would select (the outermost selected-or-not group of the hit shape, as `pointer_down` does). If the selection already holds that unit or the hit shape, nothing changes; otherwise the selection becomes that unit, as a plain click does. An empty place changes nothing. Ignored (no flag) while a gesture runs or a text is open. The delta of that input carries `context_menu: true` when the press hit a shape; every other delta carries `false` (transient session view, never in the document or the history).

Alternative: let the page send a synthetic left click before opening (rejected: a press on a selected shape in a multi-selection would start a drag and may reduce the selection on release; the rule belongs to the core).

### D6. The availability is a query, not a delta field

`Board.stackCommands()` (binding, `crates/board-wasm`) returns `StackCommands { bringToFront, bringForward, sendBackward, sendToBack }` from `stacking::available` for the current selection. The page calls it when the menu opens. Computing it in every delta would run overlap tests during every drag frame (spec `board-core`, "Interaction stays fluid at baseline size"); the menu is closed by any press, so the value cannot go stale while it is shown. `BoardGateway.stackCommands()` relays it (the gateway is the only module that imports values from `src/core-pkg`).

### D7. The keys: what was chosen for other layouts

The brief asks to say what was chosen. `KeyBinding` gains two optional members, and `KeyPress` gains `code`:

- `code?: string`: the physical key (`KeyboardEvent.code`, lowercased), matched instead of `key`. Bring forward is `{ code: 'bracketright', alt: true, accel: false }`, send backward `{ code: 'bracketleft', alt: true, accel: false }`.
- `typed?: true`: the binding matches the character typed (`key`), Shift and Alt are not checked (the layout may need them), and the accelerator refuses it except when it is AltGr: on `other`, Ctrl together with Alt is AltGr; on `darwin` Cmd always refuses. Bring to front is `{ key: ']', typed: true }`, send to back `{ key: '[', typed: true }`.

The two `code` bindings come before the two `typed` ones in `KEY_BINDINGS`, so that on a US layout Alt and `]` (which types `]` on Windows and Linux and `‘` on macOS) is bring forward, and on the French layout of macOS Alt+Shift+5 (which types `[` on `Digit5`) is send to back. Consequences, written in the decision record: on a layout where a bracket sits on the physical `BracketRight` or `BracketLeft` key and needs Alt to be typed, that key with Alt is read as the step command, not the end command; on the French AZERTY layouts the end commands come from the typed bracket (AltGr+5 / AltGr+° on Windows and Linux, Alt+Shift+5 / Alt+Shift+° on macOS) and the step commands from Alt with the keys right of P (`^` and `$`). `commandFor` receives the platform already; `matches` takes it too for the AltGr rule. Two more page commands: `contextMenu` (`{ key: 'f10', shift: true }`, `{ key: 'contextmenu' }`), handled in the page (D8). None of these runs while a modal dialog is open (`modalDialogOpen()`, first line of the gateway's `keydown`) or while a text is open: they are handled after the editing guard of `keydown`, so a bracket typed in a text reaches the text. Like the page keys, they act only when the board owns the key event (the focus on the board or on a button, not in a text field, the page list or the open context menu, whose own keys stop at the menu).

Alternative: `event.code` only (rejected by the brief: a layout that types the bracket elsewhere would not reach the end commands); `event.key` only (rejected: Option+] types `‘` on macOS and `]` needs AltGr on AZERTY).

### D8. The context menu component and its wiring

- `src/app/menu/ContextMenu.tsx`: a generic menu. Props: `items: { id: string; label: string; shortcut?: string; disabled: boolean }[]`, `at: { x: number; y: number }` (client pixels), `onChoose(id)`, `onClose()`. `role="menu"`, items `role="menuitem"` with `aria-disabled`, test ids `context-menu` and `context-menu-<id>`. Placed with a layout effect that measures it and shifts it into the window. Focus on the first item at open; Up/Down wrap, Home/End, Enter/Space choose, Escape closes. A press outside is caught on `document` in the capture phase, closes the menu and is stopped there (spec: "with nothing else done"). The pages `ActionsMenu` is left as it is (its placement next to a button and its tooltips differ); a later change may port it.
- `src/app/board/stack-menu.ts` (pure, Vitest): the four items from `StackCommands` and the dictionary: ids `bringToFront`, `bringForward`, `sendBackward`, `sendToBack`, label keys `arrange.bringToFront` … (en "Bring to front", "Bring forward", "Send backward", "Send to back"; fr "Mettre au premier plan", "Avancer", "Reculer", "Mettre à l'arrière-plan", the words of PowerPoint and tldraw in French), shortcuts rendered by `renderKeys` of the Help table so the two never differ (`]`, `Alt+]`, `Alt+[`, `[`).
- `gateway.ts`: the `contextmenu` listener always prevents the browser default; on `darwin` with `ctrlKey` it returns (the lasso keeps Control); otherwise it sends `ContextPress` with the local point and, when the delta says `contextMenu`, calls an `onContextMenu({ x, y })` callback with the client point. The `contextMenu` key command calls the same callback with the center of the union of `Delta.selection` outlines, converted to client pixels, when the selection is not empty. `BoardPage.tsx` holds `{ at } | null`, asks `stackCommands()` when it opens, and sends `Arrange` through `gateway.arrange(command)` on a choice, then gives the focus back to the board. No menu opens while a text is open, a gesture runs (`dragging`, `resizing`, `brush`) or a modal dialog is open (`modal-dialog.ts`).

### D9. The normalisation and the `stack` marker

- `Document` gains `stack: Option<u32>`, `#[serde(default, skip_serializing_if = "Option::is_none", deserialize_with = "lenient_stack")]`: absent or `null` reads `None`; a number reads `Some(n)`; any other value reads `Some(0)` (present, unknown), so the field never refuses a file (pattern of `lenient_export`). `Document::default()` holds `None`.
- `board_file::encode` writes the document with `stack` set to `Some(STACK_FORMAT)` (`STACK_FORMAT = 1`, in `board-model`), whatever the in-memory value, so that every file written from now on carries the marker, including a document that the e2e hook seeded. It writes a copy of the document with that one field changed, so the byte layout of the other fields is untouched.
- `Editor::open`, inside its existing loop over the pages (after `normalize_marker_places`, before `recompute_parents`): `stacking::normalise(&mut doc, doc.stack.is_none())`. It always does a stable partition (unFIX elements in their order, then free elements in theirs); when `legacy` is true it also stable-sorts the free elements by `legacy_layer`. Then `doc.stack = Some(STACK_FORMAT)`. `replace_session` clears the history and snapshots the saved state after it, so it is no undo step and the document is unmodified (spec "Opening an older file adds no step and leaves it unmodified").
- `seed` (test bench and parity fixtures) does not normalise: a fixture replays the document it recorded.

Why this marker: it is written by every save, so its absence identifies exactly the files written before this change; the stable sort is the identity on any file the application wrote before (they were always sorted by rank), so an older file looks the same; and a file of this version always has it, so the user's order is never sorted again. Alternative considered: write the marker only when the order differs from the former ranks (rejected: the codec would need the rule of the former ranks at every save, and the correctness would rest on two functions agreeing).

### D10. Copy, paste and duplicate need no new code

With one free rank, each copy of a free element goes to the top in fragment order (`Fragment.shapes` is in paint order), which is exactly "on top of the free stack in their relative order". The tasks still write the tests first; if a test passes at once, the commit says so and keeps it as a guard.

### D11. Help dialog

A ninth group `arrange`, between `move` and `text`, with five rows: `bringToFront` (`[']']`), `bringForward` (`['alt', ']']`), `sendBackward` (`['alt', '[']`), `sendToBack` (`['[']`), each linked to its `KeyCommand`, and `contextMenu` (`['rightclick']`, `['shift', 'f10']`, `['contextmenu']`). `KEY_NAMES` adds `rightclick` → "Right click", `contextmenu` → "Menu"; `f10` and the brackets use the existing upper-casing. `shortcuts.test.ts` learns to map a `code` binding to its token (`bracketright` → `]`, `bracketleft` → `[`) and a `typed` binding to its key. Group label key `help.group.arrange` ("Arrange", "Organiser"), row label keys reuse `arrange.*` plus `help.shortcut.contextMenu` ("Open the context menu", "Ouvrir le menu contextuel").

### D12. Specs looked at and left unchanged

- `image-import`: no requirement states the rank of an image; its paint-order requirement lives in `shape-lifecycle` (modified). "An image is exported in the paint order of the board" stays true.
- `selection-composition`: the composition commands do not touch the paint order and the palette gets no button (the brief puts the commands in a context menu and keys); the rule "the commands act on the free elements of a mixed selection" is in `stacking-order`.
- `clipboard`: "A copy goes in front of its original" stays true; the free-stack rule of copies is in `stacking-order`.
- `document-file`: "Content of the file" names the archive entries and the manifest, not the fields of `document.json`; the `stack` field and the order are in `stacking-order`. The format version does not change.
- `i18n`: labels go through the dictionaries; the language scenarios of the menu are in `stacking-order`.

### D13. Shell and HostAdapter

Nothing goes through the `HostAdapter`: the menu is drawn by the page, the commands are core inputs, the file field is written by the codec. The application menu gets no entry for the four commands in this change (the brief makes it conditional; the menu, the keys and the Help dialog cover them, and a later change can add an Arrange submenu in the pattern of Group and Ungroup). The desktop smoke checks that a right click opens the page's menu, that the main process registers no `context-menu` handler on the window's `webContents` (`electronApp.evaluate`, `listenerCount('context-menu') === 0`), and that `]` reaches the page (no accelerator registered for it).

### D14. Parity fixture

A new scenario `stacking` in `e2e/replay-fixtures.spec.ts` (the session of the `board-core` scenario), recorded once with `UPDATE_FIXTURES=1 … -g "stacking"`, committed under `crates/board-core/tests/fixtures/stacking.json`, and replayed by `crates/board-core/tests/replay.rs`. No existing fixture creates two free kinds in an order that the new rank changes (checked: only `post-it-text` holds free kinds, two Post-its), so none is regenerated.

### D15. Tests that change because the spec changed

Each is edited with the same intention and the reason in its commit: `e2e/unfix-shapes.spec.ts` ("A Post-it created later stays behind a free text"), `e2e/image-import-more.spec.ts` ("An image goes behind a Post-it", "The image is painted below the Post-it and above the avatars"), `e2e/unfix-cards.spec.ts` ("A card is painted below the Post-it"), and the Rust tests that assert the old ranks or the old order (`definitions.rs`: `layer_ranks_follow_the_layering_in_steps_of_ten`, `the_image_is_painted_below_the_post_it_and_above_the_avatars` and the rank asserts of the text, legend, card and image rows; `crates/board-core/tests/images.rs` `an_image_goes_in_front_of_the_crews_and_avatars_and_behind_the_post_it`; `crates/board-core/tests/cards.rs` `a_card_goes_in_front_of_the_crews_and_behind_the_post_it`; `crates/board-core/tests/clipboard.rs` around the layer read at line 340). The Help dialog tests of the group order and the group count follow the ninth group.

## Risks / Trade-offs

- [Chromium fires a `contextmenu` event after Shift+F10 or the Menu key, which would open the menu twice or at the wrong place] → the key command prevents the default of the keydown; the `contextmenu` listener ignores an event while a menu is open, and the e2e scenarios check that one menu opens over the selection.
- [On macOS, Control+click is a secondary click and would open the menu instead of starting the lasso] → the listener returns on `darwin` with Control (spec scenario "A Control press draws a lasso and opens no menu"); on another system Control+drag fires no `contextmenu`.
- [A file written by this version but edited by hand without `stack` is sorted by the former ranks] → accepted: the field is the documented marker; the sort only reorders free elements among themselves.
- [A layout that types a bracket on the physical bracket key with Alt reads it as the step command] → accepted and documented (D7); the context menu always offers the four commands.
- [Overlap tests over many free elements on each command] → `plan` runs only on the command and on menu opening, never per frame; the free zone is small next to the baseline document.
- [Tests elsewhere assume an image under a Post-it or a text over a later Post-it] → D15 lists the known ones; the full e2e run before the apply step ends finds the rest, each edited with the reason in its commit.

## Migration Plan

No step for the user: an older file is normalised in memory at open and written with `"stack": 1` at the next save. An older version of the application opening a new file ignores the unknown field (serde ignores unknown fields of `Document`) and draws the order of the array, which keeps every free element above every unFIX element; it only loses the guarantee that its own insertion rule keeps the user's order.

## Choices made during apply

- `stacking::plan(doc, selection, command)` takes no separate list of groups: a selected group is the selection of all its shapes, so its free elements are in the selection already (task 2.1 named a `groups` argument).
- A `code` binding keeps its `key`: the key is the character the Help dialog names, the code is what the match reads (D7, D11). The Help table test maps `]` and `[` to `BracketRight` and `BracketLeft` and leaves the pointer gestures of a row (the right click) out of the binding checks.
- The availability flags are read when the menu opens; the menu items show `aria-disabled="true"` or `"false"`.
- A right press outside the open menu closes it and also swallows the browser's context menu event of that press, so that it opens no second menu.
- `Delta.context_menu` is reset at every delta (taken by `take_delta`).
- The tests that compared an opened or reopened document with the one given (`assets.rs`, `codec.rs`, `pages.rs`, `document-file.spec.ts`) now expect the `stack` marker that an open and a save add (D9).
- Not covered by a scenario and left as it is: a right press outside an open text ends the edit first, as any press outside does, then opens the menu over the pressed shape (decision record, "To check by the owner").

## Open Questions

- To check by the owner: the French labels (Avancer, Reculer), the shortcut spelling "Alt" on macOS (the Help dialog writes Alt, not ⌥), and whether the commands should also appear in the application menu (D13).
