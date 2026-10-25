# Design

## Context

See `proposal.md` — Why. What the current code gives, and what constrains the approach:

- `board-model` holds `Shape` (`id`, `kind`, `parent`, box, `rotation`, optional text/avatar/fill/textFit) and `Document` (`shapes` in paint order, `settings`, `next_id`, `assets`, `meta`), with `serde` and `skip_serializing_if` on every optional field. `Settings` has four booleans. `Fragment { shapes }` is the data of a copy.
- `board-core` owns the rules: `Editor.selection: Vec<ShapeId>` (ordered, session state), `Editor.hit` (reverse paint order, role-based hit), `pointer_down` (armed tool, handle, forced brush, hit target), `moving_set` (selection plus members of selected Bases), `Translating` (snapshot plus accepted offset), `editor_brush.rs` (`touched_by`, live selection sorted by top edge then left edge), `editor_copy.rs` (`copy_fragment` with local `c0`, `c1` ids, `insert_copies` with new ids and placement), `editor_lifecycle.rs` (`delete_selection`, `members_of`, `parent_for`), `editor_compose.rs` / `compose.rs` (units by shape, reference, eight commands, ordered non-overlap sweeps), `history.rs` (`Entry { ops }`, `Op::Create/Delete/Modify`, `Entry::between`), `ids.rs` (`issue_id` from `doc.next_id`, `"{kind}-{n}"`).
- `Delta` carries `changed`, `removed`, `order`, `selection`, `camera`, the settings, `handles`, `editing`, `resizing`, `dragging`, `brush`, `measure`; `boards-core` has the only history and the only rules. `board-core/tests/layering.rs` keeps the model data-only.
- The page draws from the delta: `Scene.drawOutlines` draws one per selected shape from `delta.selection`, `Scene.drawHandles` draws the eight handles when `delta.handles`, `BoardGateway` derives `avatar`, `base` and `composition` sessions from the last delta, and `CompositionPalette` holds eight `IconButton`s. `src/i18n/en.ts` defines the keys `fr.ts` is typed against.
- The desktop shell builds its menu from `electron/menu-template.ts` and `electron/keys.ts`, with `registerAccelerator: false`; `e2e-desktop/helpers/menu.ts` can read every item and its accelerator.
- Settings and shapes are already optional fields with defaults, written by `skip_serializing_if`; the format version is 1 and `document-file` demands a document with no new data be written byte for byte as before.

Constraints: `board-core` stays deterministic, clock-free and file-free; `src/app/board/gateway.ts` is the only module that imports values from `core-pkg`; every user-visible word goes through `src/i18n/`; every scenario is a test named `<Requirement> › <Scenario>`; one gesture is one undo step; `unfix/` is only cited. Grouping is an editor feature, not an unFIX element: nothing is added to the symbol library or to the visual norm (`unfix/02-lire-le-schema.md` stays the reference for what a Base, a member and a group of shapes are).

## Goals / Non-Goals

**Goals:**
- Groups are data in the model and rules in the core, with the format version at 1 and a document without groups written exactly as before.
- One definition of the unit of the selection and of the level of a click, derived from the selection itself, used by click, Shift-click, rectangle, lasso, move, compose, delete, copy and paste.
- Group and Ungroup are one input each and one history entry each; the normalization belongs to the gesture that caused it.
- The palette, the dashed outline and the desktop menu follow the existing patterns (session from the delta, screen-space overlay, command entries).

**Non-Goals:**
- No automatic grouping, no group of one, no group label, no group-level fill or colour, no group in the palette, no group entry in the file manifest.
- No change to membership of a Base, to the footprint, to the non-overlap rules, to the paint order, to the resize handles of a shape or to the hit test.
- No select-all command (it does not exist today), no Alt-drag clone, no group-aware export.
- No new `HostAdapter` call, no new IPC, no change to the file format version.

## Decisions

### D1: Groups are data in the model, ids come from the one counter

`crates/board-model` gains:

```rust
pub struct GroupId(pub String);                    // transparent, like ShapeId
pub struct Group { pub id: GroupId,
                   #[serde(default, skip_serializing_if = "Option::is_none")] pub parent: Option<GroupId> }
pub struct Shape { …, #[serde(default, skip_serializing_if = "Option::is_none")] pub group: Option<GroupId> }
pub struct Document { …, #[serde(default, skip_serializing_if = "Vec::is_empty")] pub groups: Vec<Group> }
pub struct Fragment { pub shapes: Vec<Shape>, #[serde(default, skip_serializing_if = "Vec::is_empty")] pub groups: Vec<Group> }
```

`Group` and `GroupId` implement `Tsify` and camelCase like the other model types. A document with no group therefore writes neither `groups` nor a `group` on any shape, which `document-file` checks byte for byte; `Fragment` writes no `groups` when the copy carries none, so a copy of a plain shape is the same text as before. The model holds no rule: whether a group is valid, how it nests, what a unit is, all live in `board-core`.

Group ids come from the same counter as shape ids, through `crates/board-core/src/ids.rs`:

```rust
pub fn issue_group_id(doc: &mut Document) -> GroupId   // "group-{n}", n from doc.next_id
```

The loop takes the counter, increments it, and skips an id already held by a shape or a group, exactly like `issue_id`. One counter means no id is ever reused, a replay is deterministic, and a group id can never collide with a shape id. A group id is not a shape: it is never drawn, hit or selected on its own.

### D2: The unit and the level of a click, derived from the selection

`crates/board-core/src/groups.rs` holds the arithmetic, pure like `compose.rs`:

- `chain(doc, shape) -> Vec<GroupId>`: the groups of a shape from the outermost to the innermost, `[]` for a shape in no group.
- `shapes_of(doc, group) -> BTreeSet<ShapeId>`: every shape below a group, its subgroups included.
- `outermost(doc, shape) -> Option<GroupId>`: the first group of the chain.
- `unit_group(doc, selection, shape) -> Option<GroupId>`: the first group of the chain, outermost first, whose `shapes_of` is contained in the selection — the largest group of the chain whose every shape is selected. It is the outermost group of a plain click, and it is an inner group once the selection has gone down to it, because no larger group of its chain is wholly selected then.
- `unit(doc, selection, shape) -> Unit`: `unit_group` or the shape itself when no group qualifies. A `Unit` is either `Shape(ShapeId)` or `Group(GroupId)`.
- `selected_groups(doc, selection) -> Vec<GroupId>`: the `unit_group` of every selected shape, deduplicated, in selection order. These are the **selected groups**, outermost or inner: the Ungroup command takes them, the palette counts them and the scene draws one dashed outline per group. A selection of a whole outermost group yields that group only, never its inner groups, because the outermost group is the largest group wholly selected.
- `units(doc, selection) -> Vec<Unit>`: the units of the selection, in selection order, deduplicated. This is what the Group command takes and what the palette counts.

**The level rule**, recorded exactly as the brief asks. Let `C = [g1, …, gk]` be the chain of the clicked shape `s`, outermost first, and `S` the set of the selected shape ids. If there is an `i` such that `S == shapes_of(gi)`, the click selects `shapes_of(g(i+1))` when `i < k`, and `{s}` when `i == k`. Otherwise the click selects `shapes_of(g1)`, `{s}` when the chain is empty. The rule reads only `S` and the chain, so nothing is stored; a selection that is not exactly one group of the chain, including a multi-selection that happens to contain the whole group, falls back to the outermost group. Shift is not a level descent: a Shift-click toggles `shapes_of(g1)` as a whole. When `S == shapes_of(gi)`, the selected group is `gi`: the groups above it are not wholly selected, and the groups below it are not the largest group wholly selected. Going down therefore moves the unit group inwards, and every command that reads the selected groups follows that level without extra state.

Consequences, all taken from the same rule:

- An unselected shape in a group selects the whole outermost group at the press; dragging it moves that unit.
- A click on a shape of an already selected group narrows one level **on release**, so that a press-and-drag on a selected group still moves the whole selection (the existing `narrow_on_release` behavior, now holding a selection instead of a single id).
- A selected inner group is a selected group at every level: it is a unit for Group (a descended selection can be grouped with another unit), it draws its own dashed outline, and the palette offers Ungroup for it, which removes that group only and leaves the outer group in place with its other children. The count of groups in the palette is the number of selected groups, so a descended selection of one inner group is one group for the palette even though it is not outermost.
- A Shift-click on a unit whose shapes are all selected removes all of them on release (no drag); otherwise it appends `shapes_of(g1)` at the end of the selection, in paint order, so the order stays deterministic.
- A rectangle or a lasso expands every touched shape to `outermost`, sorts the units by the top edge then the left edge of their bounding box (the existing rule, now per unit), and then lists the shapes of each unit in paint order. Retreat and Shift keep their rules because the selection is recomputed from the touched set at every pointer move.
- Clicking empty canvas clears the selection; a click at the last level selects the shape alone, which hides the palette and shows the handles of that single shape as usual.

Alternative rejected: a stored "entered group" path. It would have to be kept in sync with deletion, undo, undo of a group and a new window, and the brief explicitly asks for a rule derived from the selection.

### D3: Group, Ungroup and the normalization

`crates/board-core/src/editor_groups.rs` handles the inputs; `groups.rs` holds the arithmetic.

**Group** (`Input::GroupUnits`): requires `Gesture::Idle`, no open text, and two units or more; otherwise it changes nothing. It takes `units(doc, selection)` and issues one new group id `new_id`, appended to `doc.groups` with no parent. Each unit that is a **shape** gets `group = Some(new_id)`. Each unit that is a **group** `g` keeps `g` as the group of its own shapes and gets `parent = Some(new_id)`, so an existing group becomes a child of the new one. An inner unit group therefore leaves its former outer group; the outer group keeps its other children and is dissolved by normalization when it falls below two, in the same step. The selection is untouched, so it keeps the same shape ids in the same order. Then normalization runs (below) to repair any old group that lost a child. One `Entry` records the touched shapes and the group list.

**Ungroup** (`Input::UngroupUnits`): the selected groups are `G = selected_groups(doc, selection)` (D2), outermost or inner. With `G` empty it changes nothing. For each `g ∈ G`: remove `g` from `doc.groups`; for each direct child of `g`, a shape gets `group = g.parent`, a child group gets `parent = g.parent`. `g.parent` is `None` when `g` is outermost and the outer group when the click went down to `g`, so the children take the place of `g` at its own level: a shape of an outermost group leaves every group, and a shape of an inner group becomes a direct child of the outer group. The selection is unchanged, so every freed child is still selected. One `Entry`. Then normalization runs, so an outer group left with one child is dissolved in the same step.

**Normalization** (`groups::normalize(doc) -> bool`), called after Group, Ungroup, Delete, Cut, Paste, Duplicate and Open, and never inside undo/redo (the recorded states are already normalized):

1. A shape whose `group` is not a known group loses it (`group = None`).
2. A group whose `parent` is not a known group becomes a root (`parent = None`).
3. A cycle of parents is cut: walking the groups in document order, the first parent link that closes a cycle is set to `None`. A cycle therefore becomes a chain of roots, deterministic for a given document.
4. Repeat until stable: for each group in document order whose direct child count (shapes with `group == g`, plus groups with `parent == g`) is below two, remove it and give each child the parent of the removed group. A group with no child is simply removed. Removing a group can make its parent fall below two, hence the loop. Every other group and shape is untouched, so no shape moves, no membership changes and the paint order is untouched.

Normalization is idempotent and terminates: each step removes one group or one parent link.

Alternative rejected: refusing a file with a group of one child. The brief allows dissolving it without an error, and the codec's existing refusals are structural (not a ZIP, no document, unknown kind); group consistency is a rule, and rules live in the core. So `Editor::open` normalizes the document it receives, `check_file` keeps answering "valid", and the existing `document-file` scenario that `check_file` agrees with `open` stays true.

### D4: Moving a group is the existing multi-selection move

A group is a sticky multi-selection: `moving_set` already returns the selection plus the members of every selected Base, as a `BTreeSet`, so a member that is both in the group and a member of a Base in the group is moved once, with the Base's offset. `Translating` already snapshots those shapes and applies one offset; Escape already restores the snapshot; `pointer_up` already records one `Entry::between`. Nothing is added for the move, which is also why grouping changes neither membership nor the paint order. Membership after a drop is the one the existing move leaves (a member keeps its Base); grouping only adds a `group` field, which the move never touches.

### D5: Composition works on units

`compose.rs` changes from targets by shape to targets by unit (a unit group, outermost or inner, or a shape):

```rust
pub struct TargetUnit { pub unit: Unit, pub ids: Vec<ShapeId>, pub before: Rect, pub after: Rect }
```

The reference is the first unit of the selection that is not a carried member (the existing exclusion by `carried`); its box is the union of the boxes of its shapes, a group included, and it never moves. For each other unit, the command computes the unit's box and, for the six alignments, one offset `(dx, dy)` that puts the unit's box edge or center on the reference's box edge or center. Every shape of the unit takes that offset, so a group moves as one rigid body. `sameWidth` and `sameHeight` skip a group (no resize part for a group) and keep the existing rules for a single shape: minimum of the kind, text minimum measured by the page (D4 of `selection-composition`), avatar skipped. A group can be the reference of the two size commands, and the other shape then takes the width or height of the group's box.

The editor applies the plan with the existing split: a unit of one shape that is not a Base is placed freely (a member stops at another Base when `member_non_overlap` is on); a unit of one shape that is a Base is swept by `place_bases`; a unit that is a group is translated rigidly, and while `non_overlap` is on its Bases' footprints are swept together by the single axis value of the alignment, with the same nearest-first order, pair exemption and pending-set rule as today. Applying an offset to a group also carries the members of any Base of the group that is outside the group, and deduplicates by shape id, so no shape is moved twice. `apply_target`'s member scaling stays for a single Base.

Alternative rejected: composing each shape of a group independently. It would stretch a group instead of moving it, contradicting "treat a unit by the bounding box of its shapes and move all of its shapes".

### D6: The palette learns the units from the delta

The page cannot derive units from `delta.selection` alone: a group of two shapes and a group plus a free shape both give one group outline. `Delta` therefore gains one small data field:

```rust
pub struct Composition { pub units: usize, pub groups: usize }   // groups = selected groups (D2)
pub struct Delta { …, pub composition: Composition }
```

`groups` counts the selected groups, outermost or inner (the Ungroup condition); `units` is the length of `units(doc, selection)` (the Group condition). `BoardGateway.compositionSession` shows the palette when `units >= 2 || groups >= 1`, and `CompositionPalette` receives the session with `units`, `groups` and the anchor:

- `units >= 2`: the eight existing buttons, then `Group`; `Ungroup` too when `groups >= 1`.
- `units < 2` and `groups >= 1`: `Ungroup` only. This is exactly one selected group, outermost or descended inner, since a group has two shapes or more.
- otherwise no palette. One shape in a group is a descended selection at the last level: `units == 1`, `groups == 0`, so no palette; one free shape: no palette.

The session stays the same object while nothing in it moved, like the three other sessions. The page relays `groupSelection()` and `ungroupSelection()` as one input each; the core decides everything (D3). The two new buttons are `IconButton`s with test ids `compose-group` and `compose-ungroup`, keys `compose.group` / `compose.ungroup` ("Group"/"Ungroup", "Grouper"/"Dégrouper") and two Lucide pictograms in `src/app/icons/` next to the eight existing ones.

### D7: One dashed outline per selected group, drawn from the delta

The core computes, for every delta, the list of selected groups (D2: an outermost group, or an inner group the click went down to) and their boxes in document coordinates:

```rust
pub struct GroupOutline { pub id: GroupId, pub x: f64, pub y: f64, pub w: f64, pub h: f64 }
pub struct Delta { …, pub group_outlines: Vec<GroupOutline> }
```

A group is listed when it is a selected group, that is the unit group of at least one selected shape: every shape below it is selected and no larger group of its chain is wholly selected. A plain click, a Shift-click, a rectangle and a lasso therefore select the outermost group and draw its box, while a second click that goes down an inner group replaces the outer outline with the inner one; Group and Ungroup leave the selection as the command leaves it, so the next delta draws the new level. The box is the union of the boxes of its shapes (unrotated boxes, like the selection outlines). `Scene` gains a `groupOutlines` overlay group above the per-shape outlines; each box is one `<rect>` in screen pixels (`(x - c.x) * zoom`, size times the zoom), `fill: none`, `stroke: #2f80ed`, `stroke-dasharray: 6 4`, `pointer-events: none`, `data-testid="group-outline-<group id>"`. It is rebuilt only when the list, the boxes or the camera change, so the zoom keeps the stroke and the dashes at one screen size. The per-shape outlines stay exactly as they are, and `Delta.handles` needs no change: a group has two shapes at least, so `handles_visible()` is already false.

The scene is not told what a group is; it draws the boxes the core gives it. That keeps the layering and means undo/redo of a group change needs no redraw rule: the next delta carries the new outlines.

### D8: History records groups as one operation of the entry

`history.rs` adds one variant:

```rust
pub enum Op { Create { … }, Delete { … }, Modify { … }, Groups { before: Vec<Group>, after: Vec<Group> } }
```

`Op::id()` becomes `Option<&ShapeId>` (none for `Groups`); `Entry::apply` keeps applying shape operations in order (reverse on undo) and applies `Groups` last on redo, first on undo, so a group and the shapes that point to it come and go together in either direction. `Entry::between` stays the shape-only helper; a new `Entry::between_with_groups(before_shapes, before_groups, doc)` returns one `Modify` per changed shape plus one `Groups` when the list changed. The snapshot is every shape that carries a group, the selected shapes, and `doc.groups`: small, and enough for Group, Ungroup and normalization, which only change `group` fields and the group list. Delete, Cut, Paste and Duplicate build their entry from their own `Create`/`Delete` operations plus `Entry::between_with_groups` for the rest and then `Op::Groups`; the normalization of D3 is applied before the entry is built, so it belongs to the same step.

`History::undo/redo` still return the shape ids they touched, which the editor marks dirty. A group-only change touches no shape: `group_outlines` is recomputed on every delta from the selection, so the page redraws the dashed outline without any extra notification, and the test hook reads the groups from `document()`. Undo and redo never select anything and never normalize again.

### D9: The clipboard carries the groups whose subtree is inside the copy

`copy_fragment` keeps its local `c0, c1…` ids and adds local `g0, g1…` group ids, in `doc.groups` order, for the groups whose **every shape below them** is in the copied set. A group whose subtree is partly outside is not carried, so no copied group can have fewer than two children; a carried group whose parent is not carried is written with no parent. Every copied shape's `group` is remapped to its local group id or dropped. The clipboard text is `{ttufx, version, shapes, groups}`; `board-file/src/clipboard.rs` reads `groups` as it reads shapes, with local ids unique and a shape's group kept only when the fragment holds it, and refuses the whole text on a malformed group. A copy of a plain shape writes no `groups` field (D1), so old copies stay readable and the existing scenarios on the clipboard text hold.

`insert_copies` issues a new id per pasted group, remaps parents and shape groups like shape parents, and normalizes. The selection after a paste or a duplicate is the copies of the outermost units: every shape of each pasted outermost group, and each pasted shape with no group and no parent among the copies. Undo is one `Entry` with the `Create` operations and the `Groups` before/after.

### D10: The file, and the faulty groups of an older or a hand-written file

Saving needs no new codec code: the optional fields of D1 ride in `document.json` through `Document`'s `Serialize`. `README_TEXT` gains one line about `groups` and the `group` of a shape, since the archive describes its own format for people. Reading normalizes: `Editor::open` runs `groups::normalize` on the document before `replace_session`, so a file with an unknown group, an unknown parent, a cycle or a group of one child opens with those groups dissolved, no error, and every shape, membership and paint order untouched. `check_file` still decodes only, so a file with faulty groups passes the check and opens: the two agree, as `document-file` requires.

Alternatives rejected: normalizing in `board-file` (a rule in the codec, against the layering) and refusing the file (the brief allows dissolving, and a file that a user can repair by hand should not be lost).

### D11: Names, icons, keys and the browser

`src/i18n/en.ts` / `fr.ts`:

- `compose.group`: "Group" / "Grouper".
- `compose.ungroup`: "Ungroup" / "Dégrouper".

`src/app/icons/` gains `ui-compose-group` and `ui-compose-ungroup` (two shapes joined / one shape with a dashed outline), from Lucide like the eight others, with their rows in `assets/pictos/README.md`. `BoardGateway.attach` adds `mods.accel && (k === 'g')` to the keys it cancels (with and without Shift), because Chromium uses Cmd/Ctrl+G for Find Next; the event is still forwarded to the core, whose `key_down` handles `g` with `accel` and Shift, before the redo/undo branch and after the existing `d` branch. The core ignores both keys while a gesture runs or a text is open, like the other commands.

### D12: The desktop menu, in the pattern of Undo and Redo

`electron/keys.ts`: `COMMANDS` gains `group` and `ungroup`; `keyFor` gives `{G, [accel]}` and `{G, [accel, shift]}`. `electron/labels.ts`: `group` and `ungroup`, "Group"/"Ungroup" and "Grouper"/"Dégrouper". `electron/menu-template.ts`: two `command(...)` entries after `duplicate`, so they show their accelerators and never register them, and a click sends the key to the focused window, where the page's handler makes the one undoable step. The menu tests (`menu-template.test.ts`, `keys.test.ts`, `labels.test.ts`) gain the two ids, keys and words; the desktop e2e reads the accelerator and `registerAccelerator` through `e2e-desktop/helpers/menu.ts`.

### D13: Shell-dependent parts

**The two menu entries only.** They go through the shell's own menu (`electron/menu-template.ts`), like Undo and Redo, and reach the board as a key event in the page; no new `HostAdapter` method, no preload function, no IPC handler, no dialog, no window and no `app://` route is added. Everything else — the palette, the dashed outline, the selection, the commands, the clipboard, the groups in `document.json` — is page UI and core input, identical in the browser and in the desktop app. A packaged build needs no new permission.

## Risks / Trade-offs

- **The unit rule is subtle.** The exact rule is written in D2 and pinned by the scenarios of "A group is the unit of the selection"; the implementation is one pure function, so a test can call it through the editor and through the UI. The main risk is a selection that holds part of a group (only reachable through a hand-written fixture or a bug): the rule falls back to the outermost group, which is safe.
- **The selected group is read from the selection, at every level.** A descended inner group is recognized only because its shape set is exactly selected; if a selection holds an inner group and a shape of its outer group, the outer group is the unit group of that shape, which is the intended reading of the largest wholly selected group. The dashed outline, the palette's Ungroup and the Ungroup command all read the same `selected_groups`, so they cannot disagree about the level.
- **Ungrouping an inner group can dissolve its outer group.** When the outer group held only the inner group and one other child, removing the inner group leaves one child and normalization promotes it, in the same undo step. That is the two-children rule of D3; the scenario "Ungrouping a descended inner group frees its children" pins the case where the outer group keeps two children and survives.
- **Normalization can cascade.** Deleting one shape can dissolve a group, which can dissolve its parent. The loop of D3 is bounded by the number of groups, and the scenarios pin the cascade; the entry records the whole result as one step.
- **Composition with groups and the non-overlap rule is the most complex path.** A group is swept as one rigid body per axis; the existing sweep, exemptions and ordering are reused, and the scenarios "A Base in a moving group carries its member once" and the `base-non-overlap` suite guard it. If a case proves ambiguous, the fallback is to skip the non-overlap clamp for a group unit — but that changes `base-non-overlap`, so it would come back to the owner rather than be decided silently.
- **Group ids share the counter with shapes.** The counter therefore skips values on a group creation, as it already does for any kind; ids stay deterministic and unique, and no fixture that does not group changes.
- **The group list grows in `document.json`.** Each save writes it only when groups exist; a document without groups is unchanged, which the round-trip and byte-for-byte scenarios check.

## Migration Plan

No migration: `groups` and `group` are optional fields with defaults, the format version stays 1, an older file opens with no group, and a document without groups is saved byte for byte as before. A document written by this version carries `groups` only when it has groups; an older build reads the unknown fields with serde's default behavior and keeps every shape. Rolling the code back loses the groups and nothing else. The apply step updates `docs/open-questions.md` only if it lists grouping as open (it does not today) and checks that `src/layering.test.ts` and `crates/board-core/tests/layering.rs` still pass with the new modules.

## Open Questions

None that change a spec, the approach or the tasks. The points the brief left open are recorded as decisions:

- A descended selection's unit group is the inner group (D2): it is a selected group, so Group can take it, it draws its own dashed outline, and the palette offers Ungroup for it. The outermost group stays what a plain click and a region selection produce.
- Grouping a descended inner group with another unit detaches it from its outer group; the outer group keeps its other children and is dissolved by normalization when it falls below two, in the same step.
- Grouping a shape that was alone in its old group moves it to the new group and lets normalization dissolve the old group; the same one step.
- A group can be the reference of same width / same height by its box, and is skipped as a target (D5); the brief only states the skip, and treating the reference as a box is the simplest reading of "the reference is the first selected unit".
- `Composition { units, groups }` in the delta is the smallest data that lets the page choose the buttons without knowing the rules (D6).
- Faulty group data is dissolved at open rather than refused (D10), the option the brief allows and the one that keeps the codec free of rules.
- Select all does not exist today; the change does not add it, and nothing in the grouping rules depends on it.

## Tests

- Rust, first (`npm run test:core`): `groups.rs` (chain, shapes of a group, unit, the level rule, normalization: unknown group, unknown parent, cycle, one child, empty, cascade), `editor_groups.rs` (Group and Ungroup guards and one entry each, selection unchanged, ids from the counter), `compose.rs` (unit targets, group skipped by the two size commands, group as reference), `history.rs` (`Op::Groups` undo/redo), `board-model` (fields written only when present, read back, defaults), `board-file` (round trip with groups, no group field on an old file, `Groups` in the clipboard text, normalization at open, repeatable bytes).
- Vitest: the two new i18n keys in both languages and different from each other.
- Playwright: a new `e2e/groups.spec.ts` (selection, dashed outline at both levels, Group, Ungroup at both levels, the inner-group scenarios, normalization, move), additions to `board-interaction.spec.ts` (the three modified requirements keep their scenarios; the group selection lives in `groups.spec.ts`), `selection-composition.spec.ts` (the four modified requirements and the new buttons, including the palette for a descended inner group), `clipboard.spec.ts` (the group scenarios), `document-file.spec.ts` (the round trip and the faulty files), `undo-redo.spec.ts` (the group steps, including the undo and redo of an ungrouped inner group), and the desktop specs (`e2e-desktop/edit-menu.spec.ts` or a new `e2e-desktop/groups-menu.spec.ts`) plus `electron/menu-template.test.ts`, `keys.test.ts` and `labels.test.ts`.
- Parity fixtures: no recorded session groups a shape, and a document without groups is written as before, so no fixture changes and none is regenerated. `e2e/helpers/fixtures.ts` may gain a `group` option for the new tests; the fixtures themselves are untouched.

## Spec bookkeeping

Four requirements of `selection-composition` keep their names and every one of their scenarios: the text gains the group rules and the scenarios whose expectation names a count ("The eight buttons are in order and named in English") keep their names while the `THEN` says "the first eight buttons … then Group", because the eight composition buttons are still there, in order. `selection-composition` adds one scenario, "A descended inner group shows the Ungroup button only", and its palette rule follows the selected groups at every level. `board-interaction` keeps its three modified requirements and all their scenarios; the group rule is stated in the text and its scenarios live in `groups`. `clipboard` keeps all three modified requirements and adds the group scenarios. `document-file` and `undo-redo` add one requirement each, `desktop-shell` one, and `groups` is new. `groups` adds four scenarios to what the first propose had: a descended inner group is grouped with another unit, a selected inner group draws its own dashed outline, ungrouping a descended inner group frees its children, and its undo and redo live with the other group steps in `undo-redo`. One scenario of `groups` is renamed, before any test was written, from "Ungrouping needs a whole outermost group" to "Ungrouping needs a whole selected group", because an inner group is now enough; no other requirement or scenario is removed or renamed, so no test loses its name.
