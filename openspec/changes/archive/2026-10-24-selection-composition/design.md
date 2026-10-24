# Design

## Context

See `proposal.md` - Why. What the current code already gives:

- The selection is a `Vec<ShapeId>` in the Rust `Editor` (`crates/board-core/src/editor.rs`): a plain click replaces it, Shift-click pushes or retains, and the brush (`editor_brush.rs`) rebuilds it at each pointer move in **paint order** (`Editor::touched_by`), which is not a spatial order. `Delta.selection` is emitted in that vector's order.
- Floating toolbars already exist and share one pattern: the gateway derives a session from the delta (`AvatarSession`, `BaseSession`, in `screen` pixels from the camera and the outline), the component places itself above the anchor, below when there is no room, clamped inside the board, through `clearOfZoomCluster` (`src/app/zoom.ts`), with `IconButton` for the accessible name and the tooltip, and a press that never reaches the board.
- The arithmetic of a size already exists: `ResizeSpec` (`min_w`, `min_h`) per kind in `crates/board-model/src/definitions.rs`, `Scale`/`member_box` in `crates/board-core/src/resize.rs` and `editor_resize.rs`, floored at the member minimum.
- The non-overlap rules already have their geometry: `Part`, `TranslateClamp` and `ResizeClamp` in `crates/board-core/src/geometry.rs`, with a sampled segment, a bisection to `CLAMP_TOLERANCE` (exact contact), no sliding, and the exemption of a pair of footprints that already overlap when a gesture starts. The footprint of a Base is its outline plus its members (B2 in `unfix/17-regles-implicites.md`).
- The core has no layout: the page measures text and hands the numbers over as data (`Input::TextMeasured`, `Input::TextExtent`), and a recorded session replays with no layout engine. `Scene::neededHeight` answers "the height this text needs at this width".
- Three document settings already exist (`non_overlap`, `member_non_overlap`, `scale_members`) and are read by the core only.

Constraints: `board-core` stays deterministic and clock-free (no clock, no random, no file library); `src/app/board/gateway.ts` is the only module that imports values from `src/core-pkg`; every text shown to the user goes through `src/i18n/`; every scenario is a test named `<Requirement> › <Scenario>`; one user gesture is one undo step. `unfix/` says nothing about aligning shapes: a palette or an alignment rule of the editor is not an unFIX element, and nothing here is added to the symbol library or to the visual norm (`unfix/02-lire-le-schema.md` stays the reference for what a Base and a member are).

## Goals / Non-Goals

**Goals:**
- The order of the selection is core state, readable by every rule, and a selection without order reads from the top-left-most shape.
- One `compose` input per button, one pure arithmetic of the eight commands, one history entry.
- The carried members, the minimum sizes, the text minimum and the two non-overlap rules reused as they are, not re-implemented.
- A palette that follows the pattern of the two existing toolbars, with eight icons, two languages and no new `HostAdapter` call.

**Non-Goals:**
- No distribution (equal gaps), no rotation, no flip, no snapping, no guides, no keyboard shortcut per command, no settings, no new document field.
- No alignment of a whole selection as a rigid body, no grouping.
- No new unFIX shape, no change to the file format, the codec or the Electron shell.

## Decisions

### D1: The order of the selection lives in the core, and a brush sorts what it touches

`Editor.selection` is already an ordered `Vec`; no new field is needed. The click paths already give the wanted order (a click replaces with one id, Shift-click pushes at the end, a removal retains the order of the others). The brush is the only source of an unordered selection: `brush_move` will sort the ids it builds by the top edge and then the left edge of the shape (`y`, then `x`). Sorting at each move, instead of once on release, keeps the live selection and the final one identical and leaves no flag to synchronize, and a Shift-brush gives the same total order for the same reason (the brush carries no order at all, as the brief says).

Alternative rejected: a `selection_ordered: bool` flag set by the brush and cleared by the next click. It duplicates what the vector can hold by itself, and every future selection source would have to remember to clear it. Alternative rejected: always sorting the selection on read. It would lose the order the user built with Shift-clicks, which the brief makes the reference rule.

`Delta.selection` keeps its order, so the end-to-end tests read the order with the existing `selectedIds` helper, and the palette needs nothing new from the core.

### D2: One `compose` input, one pure arithmetic module

`Input::Compose { command, text_mins, t }` is added to `crates/board-core/src/input.rs`, with `ComposeCommand` (`sameWidth`, `sameHeight`, `alignLeft`, `alignCenter`, `alignRight`, `alignTop`, `alignMiddle`, `alignBottom`, camelCase) and `TextMin { id, width, min_height }`. It travels in the recorded log like every other command, so a replayed session composes identically.

`crates/board-core/src/compose.rs` holds the pure arithmetic: which shapes take part, which one is the reference, and the target box of every other shape, from a snapshot of the document. `crates/board-core/src/editor_compose.rs` handles the input: guard, snapshot, apply, one history entry. The split follows `resize.rs` / `editor_resize.rs`: the arithmetic is testable with `cargo test` alone and knows nothing about `Editor`.

Alternative rejected: computing the boxes in the page and sending them as data. The page would then hold the rules of the reference, of the minimums and of the carried members, which `AGENTS.md` puts in the core, and a replay would trust numbers the log cannot justify. Alternative rejected: one input per command (eight variants). One variant with a command key keeps the log, the guard and the history code single.

### D3: The plan of a command

From the snapshot and the selection order:

1. **Reference**: the first selected shape that is not a member whose Base is also selected (D5). If there is none, the command does nothing.
2. **Others**: every other selected shape, in selection order, minus the shapes carried by a selected Base (D5). A selected shape whose parent is not selected stays an "other": a member alone is aligned and resized on its own, as a lone member already moves on its own.
3. **Target box** of an "other", by command:
   - `sameWidth`: `w = reference.w`; when the kind has no `resize` part (the avatar) the shape is skipped; `x`, `y`, `h` unchanged.
   - `sameHeight`: `h = reference.h`, same skip, same anchoring.
   - `alignLeft` / `alignCenter` / `alignRight`: `x = reference.x`, `x = reference.x + (reference.w - w) / 2`, `x = reference.x + reference.w - w`; `y`, `w`, `h` unchanged.
   - `alignTop` / `alignMiddle` / `alignBottom`: the same on `y` with `reference.y` and `reference.h`.
   - A size is floored at the minimum of the kind (`ResizeSpec`), and at the text minimum for `sameHeight` (D4). When the floor is already met the shape does not change, which is what makes "a command that changes nothing" happen with no special case.
4. The reference is never in "others", so it can neither move nor resize by construction, not by a guard.

`Scale` and the member box of `resize.rs` are reused for a Base whose size changes (D6), so the row of the table stays the only place that says how a member follows.

### D4: The text minimum is measured by the page and travels with the command

A Post-it or a free text may not shrink below the height its text needs, and the core cannot compute that height (fonts, wrapping). `Input::Compose` therefore carries `text_mins`, the same way `TextMeasured` carries one number per pointer move: the gateway asks `Scene::neededHeight(id, outline.w)` for every selected shape of a kind that grows its text, and sends the answers. The core uses an entry whose `id` matches and whose `width` equals the current width of the shape, and ignores the rest; a shape with no answer keeps the minimum of its kind. This is only ever needed by `sameHeight`, which leaves the width untouched, so the width the page measured is the width the shape ends with.

Alternative rejected: storing a measured minimum height in the document. It would add a field to `Shape`, to the file format and to every codec test for a number that is derived from the text and the machine's fonts, and it would go stale when the text or the width changes. Alternative rejected: a two-phase input (compose, measure, finish). It needs a pending plan in the session, a rollback path and a second name in the log, for a number that the page already knows before the command.

### D5: A selected Base carries its members, and only a Base constrains a Base

**Carried** shapes are the members of every selected container (`members_of`, as in `moving_set`). They are not in "others", so they are never aligned or resized on their own; they follow their Base in the same write. A carried member cannot be the reference either, so a selection of a Base and its members composes from the Base.

For a Base that moves, every member moves by the same offset, selected or not. For a Base whose size changes, the members follow the scaling of `shape-resize` when `scale_members` is on (`Scale::between` from the start box to the target box, `member_box` for the size and the minimum), and stay still when it is off. A member is never scaled by a command that changes neither the width nor the height of its Base.

Only shapes whose definition has `Role::Container` take part in the non-overlap rules (D7); free shapes and members move and resize freely, as they already do when dragged or resized with a handle.

### D6: One history entry, and a command that changes nothing records none

The editor snapshots every shape the command may change — the selection and the members of the selected Bases — applies the plan, then records `Entry::between(&before, &doc)`. `Entry::between` skips the shapes that did not change and `History::record` drops an empty entry without clearing the redo stack, which is exactly "a command that changes nothing adds no step and keeps the redo stack", with no extra code. Undo and redo apply the recorded states directly, so a Base stopped at contact comes back at the same stopped place without re-running the rule. The selection is not touched by the command, so undo and redo change nothing about it either.

The input is ignored while a gesture runs or a shape is open for editing, as `change_base` already does for the Base toolbar, so one undo step can never hold half a command and half a drag.

### D7: The non-overlap stop is a one-axis sweep, nearest Base first

An alignment moves a shape on one axis and a size change grows or shrinks it on one axis, so each command is monotone in a single scalar: the target `x`, `y`, `w` or `h` between the start value and the value the command asks for. `geometry.rs` gains `farthest_free_scalar`, the scalar twin of `farthest_free`: sample the interval, then bisect the first blocked part to `BISECT_TOLERANCE`, so contact is exact and nothing slides. The scalar version is used instead of the two-point one because the motion is one-dimensional by construction; reusing `farthest_free` would mean building two fake points and reading back one coordinate.

For each command, while `non_overlap` is on:

1. The **moving set** is the selected shapes that change place or size, plus the members they carry; it is placed in order of distance from the reference's footprint (gap between the two footprints before the command, ties broken by paint order, so the order is deterministic).
2. The **fixed set** is every other part of a footprint: the reference, the shapes the command does not touch, and the movable Bases already placed.
3. A Base in the moving set sweeps its scalar from its start box to its target box; `blocked` is "the footprint of this Base at that value overlaps any part of the fixed set" — the outline polygon plus the members as the same value puts them (`Scale` for a resize, a pure offset for a move), which is the arithmetic that is actually written.
4. A pair of footprints that already overlap when the command starts never constrains it, the same exemption as `TranslateClamp`/`ResizeClamp` (a document may hold an overlap, and the user must always be able to get out of it). It is decided once, before the sweep.
5. The accepted value is the farthest free one on the segment: the Base keeps `w` (or `h`, `x`, `y`) at that value, and its members are placed from their snapshots with the same value.

For a member whose Base is not selected, a size change is clamped against the footprints of the other Bases while `member_non_overlap` is on, with the same scalar sweep and the same exemption; this reuses the rule of `base-non-overlap` for a resize with a handle, which the spec now states for a composition command too.

Alternatives rejected: `TranslateClamp`/`ResizeClamp` as they are. They take a two-point pointer delta and a candidate closure, and they treat the gesture as a rigid move; a command needs one scalar, a fixed set that grows as Bases are placed, and an order of placement. Wrapping them would be more code than the scalar sweep for the same result. Alternative rejected: stopping the whole command at the first contact. The brief asks for the other Bases to be placed one by one, nearest first, and accepts that the result is not perfectly aligned.

### D8: The palette is a page component fed by the delta, like the two other toolbars

`src/app/CompositionPalette.tsx` follows `AvatarToolbar` and `BaseToolbar`: a `role="toolbar"` with `data-testid="composition-palette"`, eight `IconButton`s with `data-testid="compose-<command>"`, a press that keeps the focus off the button, placement after each render from the measured size (above the box, below when there is no room, clamped inside the board, then `clearOfZoomCluster`), and a `ResizeObserver`. The gap to the box is 8 pixels: with two or more shapes there are no resize handles to keep clear (unlike the 12 of the Base toolbar, which shares its anchor with them).

`BoardGateway` gains a `composition` session in `UiState`, built in `publish` from the last delta: shown when `delta.selection.length >= 2`, not `delta.dragging`, not `delta.resizing`, not `delta.editing`; the anchor is the union of the selected outlines in screen pixels (`(x - camera.x) * zoom`, `(y - camera.y) * zoom`, `w * zoom`, `h * zoom`), and the session object is kept while the numbers do not move, so the palette does not re-render on every frame. The command relay is `compose(command)`, which measures the text minima of D4 and sends one input; nothing else of the page learns the rules.

The eight pictograms are Lucide 1.55.0 rows (`assets/pictos/ui-compose-*.svg`, ISC) added to `assets/pictos/README.md` and to the icon keys: `same-width` (`stretch-horizontal`), `same-height` (`stretch-vertical`), `align-left`/`align-center`/`align-right` (`align-start-vertical`, `align-center-vertical`, `align-end-vertical`) and `align-top`/`align-middle`/`align-bottom` (`align-start-horizontal`, `align-center-horizontal`, `align-end-horizontal`). The labels are new keys `compose.toolbar` and `compose.<command>` in `src/i18n/en.ts` and `src/i18n/fr.ts`, with no visible word, as `IconButton` already enforces.

### D9: Shell-dependent parts

None. The palette is page UI inside the board area, and every command is a core input: no file, no dialog, no window, no menu and no clipboard, so there is no new `HostAdapter` method and nothing goes through the preload or the Electron main process. The shell keeps working with the page it has; a packaged build needs no new permission.

## Risks / Trade-offs

- **A stopped alignment can leave two shapes that look close but not aligned.** The brief accepts it and forbids a message; the palette adds nothing. Mitigation: no UI, but the behaviour is pinned by `base-non-overlap` scenarios, and the setting is one switch away.
- **A brush re-sorts the selection at each pointer move.** The order becomes stable only when the brush stops; a test that reads the order mid-gesture sees the same rule as after the release, which is the point. Risk of a jitter of ids in the delta: none, `Delta.selection` is already rewritten at each move.
- **The text minimum depends on a measurement of the page.** A browser without a layout answer (no `Scene::neededHeight`) leaves the minimum of the kind, so a Post-it may end up shorter than its text in that case only. Mitigation: the same fallback exists for a resize today, and the gateway measures every selected Post-it and free text before sending the command.
- **`farthest_free_scalar` adds a second bisection path** next to `farthest_free`. Mitigation: it is ~20 lines with its own `cargo test` cases (free, blocked at once, blocked in the middle), and it shares the tolerance constants, so contact stays exact.
- **Eight more end-to-end tests for undo/redo and a large spec surface.** Mitigation: they reuse the seeded-document helpers and one palette helper; the full suite runs before the apply step ends.

## Migration Plan

No document, file-format or settings change: the eight commands work on the shapes a document already holds, and an older file opens and composes as it is. The change is additive in the page and the core, so reverting it is a plain revert of the commits of the change: no data written by it depends on it. The apply step updates `docs/open-questions.md` if it still lists alignment as open, and nothing else outside the code and the specs.

## Open Questions

None that could change the specs or the tasks. The exact drawing of the eight icons is a placeholder choice like the rest of `assets/pictos/`, to be replaced with the final set before the first public release (`assets/pictos/README.md`).

## Apply-step choices

Decisions taken while implementing the tasks, where the spec left a detail open:

- **The palette comes back after a text closes only with the selection again.** Opening a text makes
  the clicked shape the only selected one (`board-interaction`, "Selecting shapes": a click without
  Shift makes the clicked shape the only selected one, and `open_for_editing` applies it), so after
  Escape the selection holds one shape and the palette stays hidden. The scenario "The palette hides
  while a text is open" is therefore tested as: hidden while the text is open, then hidden after
  Escape, then shown again once the user Shift-clicks a second shape. Showing it for one shape would
  contradict "The palette is not shown for one shape".
- **The order of the work inside one command.** Shapes that are not Bases are applied first, then
  the Bases are swept nearest-first (D7): a member moved on its own is part of the footprint of its
  Base in the fixed set, so applying it first keeps the footprints the sweeps read honest.
- **A Base with no footprint polygon of its own is still a Base.** Only `Role::Container` shapes take
  part in the non-overlap sweeps; a free shape and a member are aligned and resized freely, as the
  specs say, and only a member resized on its own is clamped (`member_non_overlap`).
