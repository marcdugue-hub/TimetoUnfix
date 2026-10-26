# Design

## Context

See `proposal.md` for the motivation and `specs/` for the requirements. The current state that shapes the approach:

- `ShapeDef.role` (`crates/board-model/src/definitions.rs`) is one enum with three values: `Container` (a Base), `Member` (a Crew, a Forum, the avatar) and `Free` (the Turf, the Post-it, the free text). The rules read it through `membership::role_of` and branch on it in the hit test (`editor.rs`), the moving set and the clamp parts (`editor.rs`), creation, the parent search, the footprints and the deletion (`editor_lifecycle.rs`), the children scaled on a resize and the member clamp (`editor_resize.rs`), the carried shapes and the reference (`compose.rs`, `editor_compose.rs`), the copy (`editor_copy.rs`) and the kind check of the Base toolbar (`editor_base.rs`).
- `Shape.parent: Option<ShapeId>` already exists in the model (`crates/board-model/src/lib.rs`) and is written in `document.json` (`#[serde(default)]`, no skip), so a file already carries the tree. The format version is 1 and stays 1.
- `Editor::open` (`crates/board-core/src/editor.rs`) already runs one document-level rule on an opened document — `groups::normalize` — then resets the session with `replace_session`; the history is cleared and the page is told to redraw everything (`reset`). The place for a second open-time rule already exists.
- A move is `Translating`: `moving_set()` gives the selection plus the direct members of a selected Base; `pointer_up` builds the undo entry with `Entry::between(&t.snapshot, &self.doc)`, and `Entry` compares whole `Shape` values, so a field changed during the gesture is recorded without extra work. The non-overlap clamp walks `Part { owner, moving, poly }`, where `owner` is the Base a shape belongs to.
- A resize (`editor_resize.rs`) scales `members_of` (direct members), and the member clamp applies when `role_of == Member`; a resize already never reparents.
- The page reads the role in `src/app/board/gateway.ts` for the three toolbars (Base, shape, text) and `src/app/BaseToolbar.tsx` lists the Base types by `role === 'container'`.
- Layering is enforced: model is data, `board-core` is the rules, the page relays and draws. Parity fixtures are recorded real sessions replayed by `cargo test` and in Chromium.

## Goals / Non-Goals

**Goals:**

- One pure tree module in `board-core` that answers the four questions every rule needs: what the parent of a shape is, what a shape contains, what contains it, and which Base it belongs to.
- One definition property per question, so a new kind is a row and no rule changes: the new `contained` property alone decides whether a kind can be given a parent (a star, a badge, an image are rows with `contained: true`), and `contains` alone lets a new kind gather shapes.
- No new field in the document and no format change: the tree lives entirely in `Shape.parent`, which already travels.
- Selection, groups, hit testing and the paint order untouched: the change rewrites who follows whom, not how a shape is found or drawn.

**Non-Goals:**

- Copy, paste and duplicate of a subtree, and the scaling of a subtree on a resize: `nested-copy-resize`. This change keeps copy and duplicate at today's reach; the cut is the one command that follows the deletion, so that it holds everything it removes (D6).
- No change to the paint order, no z-order gesture, no new i18n string, no toolbar switch, no new document setting.
- Nothing shell-dependent: no `HostAdapter` function, no Electron main-process code, no file codec change. The Open path already hands a decoded `Document` to `Editor::open`, which is where the parents are recomputed; the shell only moves bytes.
- No unFIX rule: `unfix/` states no containment rule between shapes (`unfix/02-lire-le-schema.md`, "Not established"); the nesting is the user's drawing, and the model stays free of constraints.

## Decisions

### D1: `Role` becomes three independent properties, not a fourth variant

`crates/board-model/src/definitions.rs`:

```rust
/// How a shape is hit: inside its closed outline (a Base) or on its whole surface.
pub enum HitArea { Outline, Surface }

/// What a kind does in the rules. The three parts are independent: a Crew both
/// contains the shapes drawn on it and is contained by the Base under it.
pub struct Role {
    /// The shapes drawn inside it, in front of it, are contained by it.
    pub contains: bool,
    /// A parent may be given to it (every kind but the Post-it).
    pub contained: bool,
    pub hit: HitArea,
}
```

The rows: the four Bases `{ contains: true, contained: true, hit: Outline }`; the Turf, the seven Crews and the ten Forums `{ contains: true, contained: true, hit: Surface }`; the avatar and the free text `{ contains: false, contained: true, hit: Surface }`; the Post-it `{ contains: false, contained: false, hit: Surface }`.

Rationale: the three classes the rules actually need are "contains and is contained", "is contained only" and "neither", and the hit area cuts across them (a Base is hit by its outline, the Turf is not). One enum would need a fourth value (`Container`/`Contained`/`Note`), and each rule would branch on the value to know which property it reads; three fields let every rule read exactly the one it needs, and the generic parent rule reads `contains` and `contained` only.

Consequences to look for, because several call sites used `Role::Container` to mean "is a Base":

- `editor_base.rs` (the type-change guard) and `BaseToolbar.tsx` read `Family::Base`, not `contains`: a Turf contains too, and it has no Base toolbar.
- `gateway.ts`: `baseSession` uses `family === 'base'`, `shapeSession` excludes `family === 'base'`, and `textSession` (the Post-it and the free text) uses `family === 'note'`.
- The hit test, the brushing and the drawing still read `hit`, so a Turf, a Crew or a Forum stays hit on its whole surface and is still drawn and selected exactly as before.

### D2: The tree module (`crates/board-core/src/membership.rs`), pure and `cargo test`ed

```rust
/// The parent a shape at `center` takes: the last shape of the paint order that lies
/// strictly before it, whose definition contains, and whose outline holds the center.
pub fn parent_for(doc: &Document, index: usize, center: Pt) -> Option<ShapeId>;

/// The shapes a shape contains, at every depth, in paint order.
pub fn descendants_of<'a>(doc: &'a Document, id: &ShapeId) -> impl Iterator<Item = &'a Shape>;

/// The union of `ids` and of everything those shapes contain, in paint order.
pub fn closure(doc: &Document, ids: &BTreeSet<ShapeId>) -> BTreeSet<ShapeId>;

/// The Base a shape belongs to: the shape itself when it is a Base, the nearest Base
/// ancestor otherwise, none when it has no Base ancestor.
pub fn base_owner(doc: &Document, shape: &Shape) -> Option<ShapeId>;

/// The shapes whose parent is `id`, at any kind: the children a resize scales.
pub fn children_of<'a>(doc: &'a Document, id: &ShapeId) -> impl Iterator<Item = &'a Shape>;
```

`parent_for` walks the shapes before `index` in paint order and keeps the **last** one that contains and whose `shape_polygon` (the same polygon the hit test uses: the ellipse for a Base) holds the center. No visited set is needed: a parent always comes earlier in the paint order, so the containment graph is acyclic by construction, and a descendant is always later than its ancestor and therefore never a candidate. The rule's "never the shape itself nor one of its own descendants" is thus a property of the rule, not a special case; the code keeps an explicit `i < index` test so the property is visible at the call site.

`descendants_of`, `closure` and `base_owner` share one index-and-children pass built from `Shape.parent`, so a move, a deletion or a footprint costs O(n) per shape and not a walk of the whole document per level.

Alternative rejected: store a depth or a path in the document. It would duplicate what `parent` already gives, would have to be migrated, and would break the format stability the project keeps.

### D3: One parent rule, four call sites

`parent_for` is called with the shape's current center at:

1. **Creation** (`editor_lifecycle.rs`): the existing `parent_for(def, center)` becomes the generic one, on the paint index of the shape to insert (the box after the magnet and after the Base placement, as today).
2. **Drop** (`editor.rs`, `pointer_up` on `Translating`): after the move is applied and before the entry is built, every moved shape whose parent is not itself in the moving set gets a new parent. A shape whose parent moved with it keeps it, which is what "a container moving with its descendants reparents none of them" means; since the moving set is the selection closed under descent, a selected shape's parent is in the set exactly when the parent is selected or carried. The recomputation happens before `Entry::between`, so the parent change belongs to the move's single undo step with no extra history operation.
3. **Paste and duplicate** (`editor_copy.rs`): the current fallback "a member with no parent among the copies belongs to the Base that holds its center" becomes "a shape that can be contained and has no parent among the copies takes the parent its place gives". The clipboard text and its format do not change.
4. **Open** (`Editor::open`): after `groups::normalize`, one pass from the bottom of the paint order to the top sets the parent of every shape that can be contained. It writes in memory only, is not an entry, and the next Save writes it. A `parent` naming an unknown shape or not following the rule is simply overwritten, so no file is refused for it.

Alternative rejected: recompute on every delta. It would reparent during a resize (forbidden), during a pan (an avatar could jump container while the pointer moves) and on every frame, and it would fight the user's intent.

### D4: The moving set, the deletion and the clamps walk the closure

- `moving_set()` becomes "the selection closed under descent" (`closure`). `start_translating` snapshots that set, and the magnet, the guides and the clamp already work on the whole set by one offset, so a Base, a Turf and a Crew move rigidly with no new arithmetic. `moving_set` is shared with the deletion and with the copy, so the copy stops using it and takes its own set (D6): only the move and the deletion widen.
- `delete_selection` already deletes `moving_set()`; with the closure it deletes the whole subtree in the same entry, so one undo brings it all back and the groups normalization stays in that step.
- `owner_of` becomes `base_owner`, so `clamp_parts` gives the same `Part` list as today for a Base with direct members and the right one for a Base with a Turf and a Crew under it. `TranslateClamp` does not change: a moved shape that belongs to a Base stops the whole footprint at contact, which keeps the "a member dragged alone stops at contact" behavior and extends it to a shape under two containers. A shape with no Base ancestor is still `owner: None` and never constrains.
- The creation placement (`footprints`) and the composition clamps build the footprint of a Base from `base_owner`: the Base plus every shape whose owner it is, at every depth, which is the spec's definition.

### D5: A resize scales the children, never the tree

`members_of` (direct members of a Base) becomes `children_of` and is used by the resize and by the composition resize: the children of the Base are scaled by the factors of the box and keep their relative place, as today. `descendants_of` is deliberately not used there: scaling a whole subtree is `nested-copy-resize`, and this change keeps the current behavior until it lands. The consequence, recorded as a known limitation, is that a Crew inside a resized Turf stays where it is; the spec states it ("A grandchild keeps its size and place").

The member resize clamp (`ResizeClamp`) applies when `base_owner(shape) != Some(shape.id)`, that is to every shape with a Base ancestor, whatever its kind; the moving footprint is the one of that Base, built from the same `base_owner` index.

### D6: Copy, paste and duplicate keep today's reach

The two filters in `editor_copy.rs` that read `Role::Container` (which Bases are copied with their members, and which copies count as a Base footprint) read `Family::Base`. This is the one place where the new `contains` property is deliberately **not** used: copying a selected Turf with its Crews would be the subtree copy that `nested-copy-resize` owns, and this change keeps "a copy of a container copies what it copies today" — a Base copies its direct children. `copy_fragment` therefore stops reading `moving_set` (now the closure) and keeps its own set, the selection plus the direct children of the selected Bases, which is exactly what it copies today. The parent recomputation of D3.3 is the only part of paste and duplicate that changes.

The cut is the one command that cannot keep that narrow set, because it deletes what it copied and the deletion now takes the whole subtree: a narrow cut would delete the grandchildren without putting them on the clipboard. The page already runs the cut as "copy, then Delete" (`gateway.ts`), so the core gains a cut fragment built from the closure, and the cut's undo step stays the deletion's single entry. The clipboard format does not change. The alternative — leaving the cut narrow — would silently lose the shapes nested deeper than a direct child, which no requirement of this project accepts; the alternative of making the plain copy carry the subtree too is `nested-copy-resize`'s work and is deferred.

Alternative rejected: use `contains` and copy whatever a container holds. It is the right end state, but it would ship half of a change whose undo, selection and placement rules are specified elsewhere, and the batch keeps the two changes apart on purpose.

### D7: The properties and the page

No new `Input`, no new `Delta` field: the tree is inside the document the page already receives, and the page keeps drawing from it. The only page changes are the three toolbar predicates of D1 in `gateway.ts` and the Base type list in `BaseToolbar.tsx`. `src/i18n/` is untouched (no user-visible text changes), `electron/` is untouched, and nothing goes through the `HostAdapter`: saving and opening a file still move bytes, and the parent recomputation happens in `board-core` after the codec has decoded `document.json`.

### D8: What happens to requirement and scenario names

The toolchain refuses a `MODIFIED` requirement that drops a scenario, so a scenario whose name states the old behavior has to be handled explicitly. Two routes are used, both already taken by this repository (`2026-10-25-base-hit-shadows`, `2026-10-21-unfix-shapes-icon-toolbar`):

- When the **requirement name itself** becomes false, the requirement is `REMOVED` with a Reason and a Migration and a new one is `ADDED`: "A free text is a free shape…" becomes "A free text is a contained shape…", and its inverted scenario becomes "A free text created inside a Base is contained by it".
- When the requirement stays true but one **scenario** does not, the scenario keeps its name and its case is narrowed to one that is still true under the new rule. "A Turf created inside a Base is not a member" stays, and now tests the Turf drawn on a **Forum** inside the Base: the Forum is below the Turf, so the Turf belongs to the Forum and not to the Base. The ordinary case gets the new scenario "A Turf created inside a Base with nothing drawn below it is contained by it". The same treatment applies to the three "free shape" scenarios of "Every kind has a definition": they now use the Post-it, the only free kind left, and new scenarios cover the Turf.

Every other scenario keeps its name. The tests whose exact case changes are reseeded with the same intention, and the commit says why.

## Risks / Trade-offs

- **The paint order carries the tree.** A parent is always earlier in the paint order, which is what makes the rule cheap and acyclic. A later change that reorders shapes by hand would have to move a subtree with its container or recompute the tree; v1 has no z-order gesture (`groups`, `shape-lifecycle`), so the invariant holds for now. → Recorded in the decision record so the change that adds z-order knows it.
- **A drop can surprise the user.** A Turf dropped on a Crew does *not* go into the Crew, because the Crew is drawn above the Turf. This is the rule of "Membership of a created shape" ("the topmost container drawn *below* it"), not an accident; it also keeps the rule readable from the picture. → The scenarios state it explicitly, including the Forum on a Turf.
- **A grandchild left behind by a Base resize.** Until `nested-copy-resize`, scaling a Base moves its children but not what those children contain, so a resized Turf can leave its Crews outside it. → The spec states this as the current behavior, and the task list names the change that removes it; no test asserts a nicer behavior.
- **Cost of the recomputations.** Creation and drop are O(n) per moved shape; opening a document is O(n²) worst case in the number of shapes, on a document of a few hundred shapes. → Measured against the existing `fluidity` and `board-core` budgets; if a large document suffers, the parent search can be limited to the bounding boxes of the containers, which is a local change in `parent_for`.
- **Parity fixtures.** Recorded sessions where a Crew or a Turf is dragged while an avatar, a text or another container sits inside it now give a different document. → Regenerate only those scenarios, one by one, and explain each diff in the commit; never regenerate to make a red test green.
- **A copy is shallower than a cut.** Copying a Base brings its direct children only, while cutting the same Base brings what those children contain as well, because the cut deletes them. → Stated in the `clipboard` delta and in the record; `nested-copy-resize` makes the two agree. A test pins both reaches so the asymmetry cannot drift silently.
- **Existing tests.** Several e2e tests seed a fixture where a free text or a Turf has no parent while lying in a Base; the seed bypasses the rules (`Editor::seed`), so those tests still pass, but the ones that assert "A free text created inside a Base is not a member" or "A Turf created inside a Base is not a member" state the replaced behavior and are reseeded with the same intention. → Listed in `tasks.md`.

## Migration Plan

The document format does not change: `parent` is already written, the version stays 1, and no file is refused for its parents. A file written before this change opens with its parents recomputed once in memory (D3.4), and the next Save writes the tree the board shows. There is nothing to roll back: an older version of the application reads the same fields and ignores nothing, and a file saved after this change keeps the same shape fields. The desktop and web hosts are untouched, so no packaging or shell migration is involved.


## Choices made during apply

Decisions taken while implementing, where the artifacts left room. Nobody could answer questions during the run; each one is the simplest reading consistent with the brief.

- **`Role` keeps its field name.** `ShapeDef.role` stays the field and its type is the struct `Role { contains, contained, hit }`, so a call site that only needs the role still reads `d.role` and the page reads `def.family` for the Base toolbar. The alternative — three fields on `ShapeDef` — would have spread the same three values over every row constructor with no gain.
- **The tree module is called from `editor.rs`, not mirrored.** `membership::parent_for` takes the paint index and the center and builds the outline with the same `shape_polygon` the hit test uses (`pub(crate)` now), so the rule and the hit test can never disagree on a Base's ellipse.
- **`descendants_of` sorts by index.** The walk collects indexes and sorts them before yielding the shapes, so the iterator is in paint order without a second pass of the document.
- **The creation parent is computed after the Base placement.** The old code computed the parent before the magnet for non-Bases; a created Base can now be contained, so its parent is read at the place the non-overlap rule gave it (design D3.1 said "after the magnet and after the Base placement").
- **The Base resize clamp counts the deeper descendants.** A resize scales the children of a Base only, but the descendants those children contain keep their place and still belong to the Base's footprint; they are snapshot at the press (`Resizing::rest`) and added to the footprint of the candidate box. The footprint of *other* Bases, for a move, a resize and the composition, is built from `base_owner` and therefore counts every depth.
- **The cut asks the core for its own fragment.** `Editor::cut_fragment` is the closure of the selection and the page's cut handler calls `cut_text()`; `copy_fragment` keeps its own set (the selection plus the direct children of the selected Bases) instead of the widened `moving_set`. The clipboard format and the "copy, then delete" order of the page are unchanged.
- **Post-it that a hand-edited file gives a parent.** The recomputation at open clears it (a kind that cannot be contained has no parent); the drop leaves a Post-it alone.
- **A Turf or a Crew moved by a composition command carries its descendants.** Only a Base scales children on a size command; an alignment of a container moves everything it contains, which is what "a container that a command moves moves every shape it contains" requires.
- **Tests reseeded with the same intention.** `crates/board-core/tests/roles.rs` uses the Post-it where it used the Turf as the free kind; the two lifecycle tests that stated "a Turf/Base created inside a Base is not a member" are reseeded to the case the spec keeps (a Turf on a Forum) plus the new case (a Turf or a Base contained by the Base). `e2e/unfix-shapes.spec.ts` "Every Crew type is carried by its Base" creates each Crew at a distinct point of the Base, because a Crew drawn on the previous one is now contained by it — which is the new rule working.
