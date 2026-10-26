# Design

## Context

See `proposal.md` for the motivation and `specs/` for the requirements. The state this change builds on:

- **The tree is real.** `nested-containment` left the parent of a shape in `Shape.parent` alone, with one rule for it (`crates/board-core/src/membership.rs`): the parent is the topmost container drawn below the center, a parent is always earlier in the paint order, and `descendants_of`, `closure`, `children_of` and `base_owner` answer the four questions every rule asks. A move and a deletion walk the closure.
- **Copy is the one command that did not.** `copy_fragment` (`crates/board-core/src/editor_copy.rs`) takes the selection plus the **direct children of a selected Base**; `cut_fragment` takes the closure of the selection, because the deletion would otherwise lose the grandchildren. `insert_copies` is shared by a paste and a duplicate, and does the whole insertion in one place: new ids, remapped parents and groups, the anchor, the Base non-overlap placement, the paint index and the selection. The clipboard text (`crates/board-file/src/clipboard.rs`) already holds a `parent` per shape and a `groups` list, under a mark and `VERSION = 1`; reading drops a `parent` that is not in the copy.
- **A resize scales the direct children of a Base.** `press_on_handle` (`editor_resize.rs`) snapshots, for a Base, its children (`members`, scaled) and its deeper descendants (`rest`, kept still but counted in the footprint); `apply_resize` builds the candidate footprint from `member_box` on the children and `apply_resize`'s `place_members` applies the same arithmetic. `resize.rs` already has the three pure functions the rule needs: `scale_box`, `scale_fixed_center` and `scale_member` (floored at the minimum of the kind). `editor_compose.rs` repeats the rule for "Same width" and "Same height" (`apply_target`, `footprint_at`), with `let base = is_base(...)` as the guard.
- **Undo compares whole shapes.** `Entry::between` compares `Shape` values, so a gesture that changes a subtree is one entry with no extra work; `finish_resize` builds it from the snapshots, `cancel_resize` restores them.
- **Layering**: the rules live in `board-core`, the page draws and relays, and the shell is not involved. Parity fixtures are recorded sessions replayed by `cargo test` and in Chromium.

## Goals / Non-Goals

**Goals:**

- One place that answers "the copy of this subtree", pure and `cargo test`ed, that a duplicate, a cut, a paste and the two next changes (`selection-modifiers`, Alt-drag duplicate; `keyboard-edit`, successive pastes) call.
- One rule for the scaling of a resize: read from the definition (`contains`), applied at every depth, used by the gesture and by the composition commands.
- Nothing new in the document, in the file or in the clipboard text: the tree already travels.

**Non-Goals:**

- Alt-drag duplicate, successive pastes, any new gesture, any new key, any new button.
- No new document setting: `scale_members` keeps its meaning and its file field.
- No change to the clipboard format, to `.ttufx` or to the format version.
- Nothing shell-dependent: no `HostAdapter` function, no Electron code, no native menu entry.
- No unFIX rule: containment is the user's drawing (`unfix/02-lire-le-schema.md`, "Not established"), and `unfix/` is cited, never restated.

## Decisions

### D1: One pure "copy of a subtree", and the cut becomes a copy

`crates/board-core/src/editor_copy.rs` loses its two filters and gains one set:

```rust
/// The shapes a copy of this selection holds: every selected shape and everything
/// it contains, at every depth, in paint order (membership::closure).
fn copied_set(&self) -> BTreeSet<ShapeId> { closure(&self.doc, &self.selection) }
```

`copy_fragment`, `cut_fragment` and `duplicate_selection` all read it; `copy_fragment` and `cut_fragment` become the same function, so the page's cut calls the copy's text and then deletes. `board-wasm`'s `cut_text` and `file::cut_text` go with it, and `src/app/board/gateway.ts`'s cut handler calls `copyText()`. A separate pure module is not needed: `closure` already is the subtree function, and `fragment_of` (local ids, carried groups, remapped parents) already is the fragment function; making them one call is the whole "reusable machinery". Should a later change need a copy without an `Editor` (Alt-drag duplicate does not, successive pastes do not), `fragment_of` can be lifted out of the `impl Editor` as a free function without touching any rule.

Alternative rejected: keep `cut_fragment` and `cut_text` as aliases. Two names for one behavior invite them to drift apart again, which is exactly the asymmetry this change removes.

### D2: A pasted parent must be one the copy can have

`insert_copies` inserts the copies in paint order (one by one at the paint index of their kind, as today), then walks them once and keeps a parent only when the parent is among the copies, is **earlier in the paint order**, and its definition contains; a copy that cannot be contained (the Post-it) gets none. A copy whose parent is dropped takes the parent its place gives, by `membership::parent_for` on the document as it now holds the copies — which is what the spec calls the drop of a copy. A chain that loops cannot survive this test: a loop must contain at least one link from a later shape to an earlier one, and that link is dropped.

This generalizes the one case `board-file::clipboard::read` already handles (a parent that is not in the copy) to the cases a hostile or edited text can carry, and keeps the invariant every other rule relies on: a parent is earlier in the paint order. The codec is untouched: dropping an unknown parent there and dropping an impossible one here are two halves of the same strictness.

### D3: The placement of a group of copies walks the copies' own tree

`insert_copies` builds the polygons of the group that the Base non-overlap rule moves: the copies of the Bases and, for each of them, **every copy that belongs to it**, read from the copies' parents (the nearest copied Base ancestor) rather than from the document. The whole group moves as one rigid body, as today, so a copied Base keeps its distance from the whole tree it brought, and `placement::place` keeps its meaning. The duplicate offset (24, 24) and the paste anchor (the center of the box that holds all the copies) are unchanged and apply to the whole group.

### D4: A resize scales the subtree of every container, from one snapshot

- `Resizing` keeps one list, `subtree: Vec<Shape>`, taken at the press for a shape whose definition **contains** (`role.contains`, so a Base, a Turf, every Crew and every Forum — not `is_base`), in paint order, whatever the state of the setting. `members` and `rest` disappear, and with them the `is_base` branch of `resize_clamp`: the gesture's own footprint is the container and its snapshot subtree.
- Every pointer move applies `member_box(shape, start, next, scale)` to each snapshot of the subtree, where `start` and `next` are the container's boxes and `scale = Scale::between(start, next)`. `scale_member` scales the box and floors it at the minimum of the kind, `scale_fixed_center` moves an avatar (or another kind that cannot be resized) by its center only.
- **The flat walk is the recursion.** With one set of factors for the gesture, position and size are affine, so scaling every descendant relative to the container gives exactly the result of scaling a child and then scaling its children by the child's factors. The choice matters in one place: a container that hits its minimum keeps that size, and its own descendants still take the **gesture's** factors and their scaled centers — the convention `base-resize` set for a member at its minimum ("its center is at the scaled position"). The alternative — recomputing factors from the floored box at each level — would make a deep tree shrink away from the pointer in a way no scenario asks for.
- The setting is read once at the press (`scale_members`, as today). With it off the boxes are not applied at all, but the snapshot is still taken, so the clamp and Escape are uniform. Escape (`cancel_resize`) and the undo entry (`finish_resize`) iterate the snapshot list, container first.
- The member resize clamp and the Base footprint clamp read the **scaled** candidate: the closure that `ResizeClamp::clamp` calls per movement builds the container's polygon and every descendant's polygon from `member_box` when the setting was on, and from the snapshots when it was off. The `own` list given to `ResizeClamp::new` is the container with its snapshot subtree; it only decides which other Bases are already overlapping and therefore exempt, as in `base-resize`.

### D5: The composition commands use the same rule

`apply_target` (`editor_compose.rs`) replaces `let base = is_base(...)` with the `contains` it already reads, and scales every descendant when the command changed the size and the setting is on; a move carries them, unchanged. `footprint_at` builds the candidate footprint the same way. `subtree()` goes away, since there is one list again. A group is still left alone by the two size commands, and a shape that is carried by a selected container is never a target (`selection-composition`).

### D6: What does not change

No field in `Document`, no `Settings` field, no change in `board-model` or `board-file`, no format version bump: the clipboard text keeps its mark and `VERSION = 1` and a copy of a subtree is an ordinary version-1 text — an older build reads it, pastes its shapes and keeps the parents among them. No i18n string changes, no toolbar or palette entry, no `HostAdapter` function, no Electron main-process or preload code. The only page change is the cut handler of `gateway.ts` calling the copy's text.

### D7: Names of requirement and scenario

The toolchain refuses a `MODIFIED` requirement that drops a scenario, and one scenario of `shape-resize` states the replaced behavior ("A grandchild keeps its size and place"). So the requirement whose meaning changes is `REMOVED` with a Reason and a Migration and replaced by an `ADDED` one:

- `shape-resize` "The members of a Base are scaled with it" → "The shapes a container holds are scaled with it", keeping the scenario names that stay true and dropping the one that stated the old reach.
- The other changes are `MODIFIED` requirements with their scenarios kept and new ones appended, so the test names stay stable.

The tests that assert the old reach are rewritten with the same intention, and the commit says which and why:

- `e2e/clipboard.spec.ts`, describe "Copy, paste and duplicate keep their reach": "A copy of a Base copies its direct children and not what those children contain" and "A copy of a Turf copies the Turf alone" become the tests of D1 (the whole tree).
- `e2e/shape-resize.spec.ts`: the describe "The members of a Base are scaled with it" takes the new requirement name, and "A grandchild keeps its size and place" becomes "A grandchild scales with its container".

## Risks / Trade-offs

- **A duplicate of a subtree inside a Base overlaps its original.** The offset of 24 puts the copy on top of the original inside the same container, which is what a duplicated member does today. → Stated by the spec (the non-overlap rule only moves a group that holds a Base).
- **A copy follows the tree, not the picture.** A copy takes what a shape *contains*, read from `parent`, and never a shape that merely overlaps it: a Post-it drawn on a Turf is not copied with it (it cannot be contained), and a Crew whose parent is a Base drawn above the Turf is not copied with the Turf. This is the rule of `nested-containment`, not a new one.
- **Cost.** A resize of a container now walks its subtree on every pointer move, and a copy walks the closure: O(n) each, as the move and the deletion already do. The `fluidity` spec and the existing budgets cover it; if a very large tree suffers, the flat walk is a single pass that can be limited to the bounding boxes of the container.
- **A deep paste can be large.** The 10 000-shape limit of the clipboard is unchanged and applies to the copy, which now holds more shapes for the same selection. A copy that crossed the limit would be refused as a whole today, and it still is.
- **A pasted parent that is dropped changes the tree the user copied.** It only happens for a text this application never writes (a hand-made or edited clipboard); the spec states it as the place rule.
- **Parity fixtures.** A recorded session that resizes a Base with a nested tree, or copies a container that holds shapes, records a different document. → Regenerate only those scenarios, one by one, and explain each diff in the commit; never regenerate to make a red test green.
- **Existing tests.** The two reach tests and the grandchild test state the replaced behavior and are rewritten (D7). Every other test of `clipboard`, `shape-resize`, `undo-redo`, `document-file`, `selection-composition`, `base-non-overlap` and `nested-containment` describes behavior this change keeps, and must pass unchanged; if one of them fails, the change is wrong, not the test.

## Migration Plan

The document format, the file and the clipboard text do not change: the parents are already written in `document.json`, and the clipboard text already holds a parent per shape and a list of groups under version 1. A file saved before this change opens with the tree it had; a copy made before this change pastes as it did, with the parents among its shapes and the place rule for its roots. Nothing is written by this change that an older build cannot read. The shell, the packaging and the desktop tests are untouched.

## Choices made during propose

Nobody can answer questions during the run; each of these is the simplest reading consistent with the brief.

- **The scaling is one flat pass with the gesture's factors.** The brief says "the descendants' centers are scaled with the factors of the box … and its own descendants follow it recursively". A flat pass over the subtree gives the recursion exactly while nothing is floored, and keeps one convention for a shape at its minimum (D4). The alternative, per-level factors, is recorded as rejected.
- **A size command is a resize.** "The rule applies to every container" holds for "Same width" and "Same height" too, since they already delegate to `shape-resize`; `selection-composition` gains one sentence and one scenario. Leaving it out would make a resized-by-command Turf behave differently from a dragged one.
- **The cut's extra binding disappears.** With a copy and a cut carrying the same shapes, `cut_text` has nothing of its own; the page's cut calls `copyText()`. Deleting an internal WASM binding is not a compatibility promise of the project (no external consumer, `src/core-pkg` is generated).
- **A shape selected with its container is copied once.** The copy set is a set, so a Turf and one of its Crews selected together give one copy of each. Stated as a scenario so no later change turns the closure into a list.
- **An "unknown parent" covers every parent the copy cannot have** (not in the copy, later in the paint order, a kind that cannot contain, a loop), because the invariant matters to every other rule and the visible result is the same: the place rule (D2).
- **The save-and-open scenario lives in `document-file`'s "Opening a document in a new window"**, the requirement that already states what an opened document equals.
- **The subtree is snapshotted even when the member scaling is off**, so the clamp and Escape behave the same whatever the setting, and a mid-gesture change of the switch cannot split one gesture into two rules (the setting is read once at the press, as `base-resize` did).

## Choices made during apply

Nobody can answer questions during the run; each of these is the simplest reading consistent with this design.

- **The pure cases of D4 are tested through the editor.** Task 4.1 asked for `resize.rs` "or a new module"; the arithmetic of the flat walk is the three pure functions `resize.rs` already has (`scale_box`, `scale_fixed_center`, `scale_member`), and what is new is that the gesture applies them at every depth. The three cases (a descendant at depth two, a descendant that cannot be resized, a descendant at its minimum) are therefore black-box cases in `crates/board-core/tests/resize.rs`, where they were red before the gesture changed, and no module was added.
- **The guides ignore the whole subtree.** `resize_refs` excluded the direct children of a Base before; it now excludes every snapshot of the gesture, at every depth (D4 says the gesture carries them). Keeping a descendant as a reference would let a guide snap an edge of the container to a shape it is moving.
- **The save-and-open scenario puts the tree at the top-left corner of its Turf.** An opened document recomputes its parents in memory (nested-containment, D3), and the copy of a Turf sits 24 units down and right of it: a Crew whose centre falls inside the copy would come back under the copy. The scenario states that a copied tree survives, so it places the tree where the recomputation gives the saved parents back; the rule itself is `nested-containment`'s and is not changed here.
- **The order of the brief was kept, so the e2e tests of sections 2, 3 and 7 were written after the core they drive.** They passed on their first run; the red state they need was shown by restoring the previous `editor_copy.rs` and `editor_resize.rs` (8 of the 11 new clipboard tests, and all four new resize tests, fail against it). The `cargo test` cases of section 1 and section 4 were written and seen failing before the code, as the tasks asked.

