# Design: shape-lock

## Context

- Every element of a page (unFIX shapes, Post-its, free texts, free shapes, images, connectors, frames, markers) is a `board_model::Shape` record. Optional fields are written only when set (`text_fit`, `fontSize`, …), so a new optional field keeps format version 2 (`document-file`, "Content of the file").
- Since `shape-patches` (#234, decision 0104) every recorded step yields a patch whose shape operations are whole records (`put`); a change of a field of a shape travels as a `put` with no change of `patch.rs`. Since `author-undo` (#235) undo only takes back the session's own steps and skips a step another participant overtook.
- The editor records steps with `History::record`, `record_on` and `record_unpaged`, called from the input arms of `editor*.rs`; agent commands record through `record_command` (`commands/apply.rs`).
- The page shows one style toolbar per selected kind (`ShapeToolbar`, `BaseToolbar`, `PostItToolbar`, `ShapeStyleToolbar`, `ConnectorStyleToolbar`, `FrameToolbar`, `AvatarToolbar`, `StarToolbar`, `BadgeToolbar`, `TeamToolbar`), chosen by `BoardPage.tsx` from the sessions of the gateway. The context menu (`src/app/menu/ContextMenu.tsx`, change `stacking-order`) takes its items as data; `src/app/board/stack-menu.ts` builds the four stacking items.
- Owner's decisions: brief of issue #236 (toolbar, context menu and a shortcut; padlock; selectable but not changeable locally; unlocking free; a shape field, default unlocked; lock and unlock each one step; online roles enforced in `sync-server`; distinct from the presence marker).

## Goals / Non-Goals

**Goals:**

- A saved, optional `locked` field on every element, carried by the patches.
- One lock command (toggle) from the shape toolbar, the context menu and Cmd/Ctrl+Shift+L; one undo step each.
- No user gesture or command changes a locked element; mixed selections change their unlocked part.
- A padlock on the board, not in exports or presentations.

**Non-Goals:**

- Roles: owner-only lock and unlock, and the refusal of guests' operations on a locked element, are `sync-server`'s (#237) and the roles change's; the core applies remote patches whatever the lock.
- Agent commands (`ttufx apply`, the MCP live mode) do not read the lock in this change (D6).
- A lock button in the toolbars of the other kinds (Base, Post-it, free text, frames, connectors…): the context menu and the shortcut cover them (D4).
- A native menu entry for the lock in the desktop shell: the shortcut is handled by the page (D5).

## Decisions

### D1. The field: `Shape.locked: bool`

`crates/board-model/src/lib.rs` gains `locked: bool` with `#[serde(default, skip_serializing_if = "is_false", deserialize_with = "lenient_bool")]` and `tsify(optional)`: written only when true, a non-boolean value reads as false (spec `document-file`, "A lock that is not a boolean reads as unlocked") without refusing the file. Data only: the rules live in `board-core`. Format version unchanged. The name `locked` is kept for the saved lock; the later presence marker of `presence` will use a session-only name (`held`, `editing by`), never a shape field.

Alternative rejected: a document-level list of locked ids. A field of the record travels in the `put` of the patch for free, keeps the lock with the element through copy, page duplicate and remote apply, and needs no new patch operation.

### D2. Enforcement in the core: filter the targets, then guard the step

Two layers in a new module `crates/board-core/src/lock.rs`:

1. **Targets.** `lock::editable(doc, ids)` drops the locked ids. It filters, at the start of each gesture or command, the set it will change: the move set of a press and drag (and the members a moved Base or container carries), the arrow keys, the resize, rotation and connector-end handles (a locked element offers none, so the page draws none: the hit test of handles skips it), the text open (double press, Enter, typing, `EditSelection`), `DeleteSelection` and the delete half of a cut, the style inputs (`SetFill`, `SetIconFill`, `SetFont`, `SetTextColor`, `SetTextSize`, `SetVerticalAlign`, `SetShapeStyle`, `SetConnectorStyle`, `SetBaseKind`, `SetTurfKind`, the avatar, star, team and badge inputs, `ResetTextBox`, `ReduceToMarker`, `EnlargeBase`), `Compose`, `GroupUnits`, `UngroupUnits`, `Arrange`, `RenameFrame`. The selection itself is not filtered: locked elements stay selected.
2. **Guard.** Every user step goes through one editor method, `Editor::record_step` (replacing the direct calls to `history.record`, `record_on` and `record_unpaged` in the input arms), which runs `lock::guard(entry, doc)` before recording: an operation that changes, deletes or reorders an element that was locked before the step and is still locked after it is reverted in the document and dropped from the entry (a `Modify` whose only change is `locked` itself passes); an entry left empty records nothing. Rules (non-overlap, parent recomputation on drop) therefore never move a locked element even when a filter was missed. Undo, redo, remote patches and `record_command` do not go through it.

Derived data (connector routes, frame name heights, legend) is settled in `take_delta` as before and may follow a moved end of a locked connector: the lock protects the element's own choices, not data computed from others.

Alternative rejected: a guard alone, after the gesture. The locked shape would move during the drag and jump back at the release. Alternative rejected: filters alone; the guard is cheap and covers paths a filter would miss (tested by a sweep, task 3).

### D3. The lock command: `Input::SetLocked { locked: Option<bool>, t }`

`None` toggles (the shortcut and the menu item read the state): lock when the selection holds an unlocked element (a selected group gives its elements), unlock otherwise; `Some(v)` sets (the toolbar button names its intent). One `Modify` per changed element in one entry, recorded with `record_step`; no change, no step, redo stack kept. Refused while a text is open, a gesture runs, or in a presentation (the page already sends no input then). The keyboard shortcut is a row `lock` of the page's binding table `src/app/board/key-bindings.ts` (`{ key: 'l', accel: true, shift: true }`, next to `group` and `ungroup`), whose command the gateway turns into `SetLocked { locked: None }`; the context menu and the toolbar send the input through `BoardGateway` too.

The session gains `lockState: 'none' | 'unlocked' | 'locked'` in the delta's selection summary (the page reads it to label the item and the button, and to hide the toolbars, D4), computed in `take_delta`.

### D4. The page

- **Padlock**: drawn in an interface layer of `scene.ts` (next to the selection handles), never in the shapes layer that `Scene.exportParts` reads, so the export does not show it; the presentation hides it like the selection. 16 screen pixels, at the top right corner of the element's box on screen (for a connector, of its route's box), `pointer-events: none`, `role="img"` with the name "Locked" from `src/i18n`. Glyph: Lucide `lock` (ISC), copied to `assets/pictos/ui-lock.svg`, with `ui-unlock.svg` from Lucide `lock-open`; `assets/pictos/README.md` and `assets/README.md` list them.
- **Shape toolbar**: `ShapeToolbar.tsx` gains a divider and the lock button at its end (`data-testid="shape-toolbar-lock"`); for a locked shape it renders the button alone. The brief's "shape toolbar" is read literally as the Crew, Forum and Turf toolbar of `shape-toolbar` (choice without the owner, D7).
- **Other toolbars**: `BoardPage.tsx` renders no style toolbar (and no text box handles) when the selection's `lockState` is `locked` or the single selected element is locked; the composition palette of a multi-selection stays (its commands are filtered by the core).
- **Context menu**: `stack-menu.ts` appends the item `lock` (label Lock or Unlock from `lockState`, shortcut from the platform, always enabled); choosing it sends `SetLocked { locked: None }`.
- **Help**: one row `lock` in the Selection group of `src/app/help/shortcuts.ts`, keys `['shift', 'mod', 'l']`, between ungroup and delete.
- **i18n**: keys `lock.lock`, `lock.unlock`, `lock.locked`, `help.shortcut.lock` in `fr` and `en`.

No shell-dependent part: nothing goes through the `HostAdapter`, the preload or the native menu. In the desktop app the shortcut reaches the page like Cmd+G (no menu accelerator registers it), the context menu is the page's, and save and open use the existing `HostAdapter` paths unchanged.

### D5. Copies

Paste, duplicate and Alt-drag build new records from the copied ones: the copy code clears `locked` on each new record (one place, the function that issues the copy ids). Alt with a drag on a locked element is a duplicate, not a move, so it is allowed: the copy moves, the original stays. A cut copies every selected element and deletes through the filter of D2.

### D6. Agent commands ignore the lock in this change

`record_command` does not run the guard: a command names its shapes explicitly and the CLI edits files where the lock means "do not touch by mistake in the UI". The command schema exposes `locked` as any shape field (it is read from `board-model`), so an agent can see and set it. Whether commands must respect the lock is left to the owner (recorded in the decision record).

### D7. Choices made without the owner (nobody could be asked)

- Shortcut: Cmd+Shift+L on macOS, Ctrl+Shift+L elsewhere (the lock shortcut of Figma; Cmd+L is the address bar habit of browsers), a toggle.
- The lock button lives only in the Crew, Forum and Turf toolbar; other kinds use the context menu and the shortcut.
- A locked element stays in place when its Base or container moves, and the moved container may no longer hold it (its parent is recomputed by the next drop of something else, not forced).
- Undo and redo ignore the lock: undoing back past the lock step unlocks first (the order of the history), and an own step recorded before another participant's lock is skipped by `author-undo` since the lock's `put` overtook it.
- Copies are unlocked. Page deletion and page duplication are page-level and are not stopped by locked elements on the page; a duplicated page keeps the locks.
- The decision record is written during apply with the next free number (0106).

### D8. Choices made during apply (nobody could be asked)

- **The written keys**: the Help row and the menu item write the shortcut `Shift+Cmd+L` on macOS and `Shift+Ctrl+L` elsewhere, the order of the one table of the Help dialog (Shift, Alt, the accelerator, the key), as Redo and Export already are (their spec says Cmd+Shift+X, their row shows Shift+Cmd+X). The delta specs `help-dialog` and `stacking-order` name the written form; the keys pressed are the same.
- **The Help row lands with the binding**: the table test of the key handler (`shortcuts.test.ts`) demands one Help row per binding, so the row `lock` and its label were written with the binding of 2.4, after the failing Vitest test of the row (task 8.1 moved before 2.4).
- **Filters and guard**: the filters of layer 1 cover the move set (drag, arrow keys, members carried), the handles (resize, rotation), the text open (double press, Enter, typing, the edit command, a frame name), Delete and the delete half of a cut, and Arrange. The style, composition and group inputs reach the guard of layer 2 instead of a filter each: their Modify of a locked element is taken back and dropped before the step is recorded, which the sweep test proves; a step that deletes or reorders a locked element, or that regroups while a Modify of a locked element was dropped, is taken back whole. A side effect: while the corner radius slider previews, a locked free shape of a mixed selection follows the preview until the release, where the guard takes it back.
- **Steps that bypass the guard**: undo, redo, remote patches, `record_command` (D6), the page commands (`editor_pages.rs`, D7) and the document-wide steps of the document colours and the text sizes of the document (`editor_document_colors.rs`, `editor_document_style.rs`): they settle a reference or a family size on every element, derived data the lock does not freeze.
- **Module**: `lock.rs` is a submodule of the editor (`crate::editor::lock`), like the other `editor_*.rs` files, so that it reaches the session; `LockState` is exported from the crate root.
- **The menu item** is built by `lockMenuItem` beside `stackMenuItems` (which keeps its four items and its unit tests); the page concatenates them.
- **A locked connector attached to a deleted shape** is deleted with it (the connectors attached to a deleted shape go with it in `delete_shapes`, which the filter of Delete does not change). Left as it is; to revisit with the owner if it matters.

## Risks / Trade-offs

- [A filter forgotten on one input path lets the shape change during a gesture] → the guard of D2 reverts it at the step; a native sweep test runs every selection input on a locked shape and asserts its record unchanged.
- [`record_step` touches many call sites] → mechanical replacement, guarded by `npm run test:core` and the parity fixtures (no locked shape in them, so the guard is a no-op there).
- [A locked member left outside its moved Base looks odd] → accepted: the user locked it to keep it in place; unlocking is free.
- [Remote patches can change a locked element until `sync-server` enforces roles] → by design (non-goal); the server is the authority online.
- [The padlock hides a part of a small element] → 16 screen pixels at the corner, no press taken.

## Migration Plan

None: an optional field, absent in older files; no format version change; rollback is reverting the change.
