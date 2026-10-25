# Design

## Context

See `proposal.md` — Why for the motivation and `specs/` for the requirements. The current state that shapes the approach:

- `Settings` (`crates/board-model/src/lib.rs`) holds `non_overlap`, `member_non_overlap`, `scale_members`, `shadows`, `grid` and `snap`; the three optional on-by-default ones carry `#[serde(default = "enabled")]`, the off-by-default ones `#[serde(default)]`, and every one is always written. `Delta` (`crates/board-core/src/delta.rs`) relays each one to the page, `UiState` (`src/app/board/gateway.ts`) publishes it and `src/app/Toolbar.tsx` shows it as an `IconButton` with `checked` (`aria-checked`), an on/off icon pair, an accessible name and a tooltip.
- A move is `Translating` (`crates/board-core/src/editor.rs`): `start_translating` keeps `moving_set` — the selection plus the members of a selected Base, in paint order — as a snapshot; `translate` computes the offset from the press point at every move, snaps it to the grid with `grid::snap` when the magnet is on (`snapped_offset`, one box for the whole set), then lets the `TranslateClamp` of `base-non-overlap` stop a Base at contact, and `apply_offset` writes snapshot plus accepted offset. Nothing is accumulated.
- A resize is `Resizing` (`crates/board-core/src/editor_resize.rs`): `apply_resize` computes a delta from the press point, snaps it with `snapped_resize_delta` (per dragged side, never with Alt nor with Shift on a corner), asks `resize::resized` for the box (modifiers, minimums, no flip), lets `ResizeClamp` stop a Base or a member at another Base footprint, then scales the members with `member_box`. `ResizeClamp::clamp` takes a closure that builds the footprint of a candidate box, so anything the guide snap does must happen before it.
- The camera is `Delta.camera`; the page knows the zoom, the core keeps it too (`self.camera.zoom`), so a threshold in screen pixels is a document distance in the core: `6.0 / zoom`.
- The page draws with `Scene` (`src/app/board/scene.ts`): the root SVG holds `<defs>`, the grid layer, then a camera group with the shapes and the `overlay` that holds the per-shape selection outlines, then screen-space groups for the group outlines, the brush and the handles. `Scene.apply` receives one `Delta` per input and caches a signature per overlay so an unchanged view is not rebuilt. Shapes are `[data-shape-id]` groups with `data-testid="shape-<id>"`; the grid, the group outlines, the brush and the handles already show the pattern of a `data-testid` per drawn aid.
- `unfix/` states no alignment or spacing rule (`unfix/02-lire-le-schema.md`, "Not established"; `unfix/17-regles-implicites.md`): the guides are an editor aid and add no rule to the model, exactly like the grid.

## Goals / Non-Goals

**Goals:**
- One pure module decides every distance, every shift and every guide; the two gestures only say which lines feed it.
- The guides are derivable state: the core returns them with each delta, and no guide is stored in the document, the history or the selection.
- The magnet, the Base clamps and the minimum sizes keep their owners: the guides insert themselves in the chain before them, never after.
- The page draws what it is given, and a test reads the guides from the DOM and from the delta, never from pixels.

**Non-Goals:**
- No guide outside a move or a resize: no placement, paste, duplicate, composition command or creation snaps to an alignment.
- No distribution of equal spacing between shapes, no guide on a rotated edge (no kind rotates yet; the box is axis-aligned and the rotation is ignored), no per-document adjustment of the threshold, no alignment between two shapes that are both moving.
- No unFIX rule: nothing in the interface presents the guides as a model requirement, and the "Not established" list of `unfix/02-lire-le-schema.md` stays true — the guides only help the user place shapes where the model already allows them.

## Decisions

### D1: One setting, `guides`, on by default, with the usual chain

`crates/board-model/src/lib.rs`:

```rust
pub struct Settings {
    // …
    /// The alignment guides of a move or a resize (spec `alignment-guides`). A document setting,
    /// written with the shapes and not an undo step; on by default, so an older file reads with
    /// the guides on.
    #[serde(default = "enabled")]
    pub guides: bool,
}
```

`enabled()` already exists for the optional settings that are on by default, so a document written before this change has no field and opens with the guides on; the field is always written, like the others, and the format version stays 1 (additive, optional, a previous version ignores it).

The chain copies `shadows` and `snap` end to end: `Input::SetGuides { enabled, t }` in `input.rs`, routed in `Editor::handle` to `self.doc.settings.guides` with no history entry; `Delta.guides`; `UiState.guides` and `setGuides` in `gateway.ts`; a `guides` state value in `BoardPage.tsx`; an `IconButton` in `Toolbar.tsx`. The value travels in the recorded log, so a replay reproduces the switch.

Alternative rejected: a `Guides` enum with an off/always/never mode. The brief asks for one optional boolean and one switch, and a mode would add a state to the file and to the toolbar that no requirement needs.

### D2: The data the core returns

`crates/board-core/src/delta.rs` gains two lists, filled only while a move or a resize runs:

```rust
/// The orientation of a guide: `vertical` lines run along y and `horizontal` lines along x.
pub enum GuideAxis { Vertical, Horizontal }   // "vertical" | "horizontal" in JSON

/// A guide the page draws as one line, in document coordinates. `at` is the line (x for a
/// vertical guide, y for a horizontal one); `from` and `to` are the ends of the span on the
/// cross axis, the 8 screen-pixel margin already included by the core.
pub struct Guide { pub axis: GuideAxis, pub at: f64, pub from: f64, pub to: f64 }

/// The box of a shape a size marker is drawn on, in document coordinates.
pub struct GuideBox { pub x: f64, pub y: f64, pub w: f64, pub h: f64 }

/// A size match: the axis says which size is matched (`vertical` lives on x and marks a width,
/// `horizontal` on y and marks a height); `value` is the common size, `boxes` the two shapes.
pub struct SizeGuide { pub axis: GuideAxis, pub value: f64, pub boxes: [GuideBox; 2] }
```

`Delta { guides: Vec<Guide>, size_guides: Vec<SizeGuide>, … }`. Both are view data: they are in no document, no history entry and no `Entry`, so undo and redo never restore a guide. They follow the pattern of `brush` and `group_outlines` — computed at `take_delta` from the running gesture.

The margin is added by the core, in document units (`8.0 / zoom`), because the brief puts the margin in screen pixels and the core already owns the zoom for the threshold; the page then draws the `from`/`to` it receives without arithmetic. Alternative rejected: leaving the margin to the page; it would make the DOM test read a span that fails to match the document, and it would put a drawing constant of the spec in the page while the threshold constant lives in the core.

### D3: The pure module, and the move

A new module `crates/board-core/src/guides.rs`, declared in `lib.rs`, with no clock, no random source and no page, tested by `cargo test`:

```rust
/// Screen pixels within which a line or an edge snaps to a reference line (`alignment-guides`).
pub const GUIDE_THRESHOLD: f64 = 6.0;
/// Screen pixels of margin at each end of a guide.
pub const GUIDE_MARGIN: f64 = 8.0;
/// Document units within which two lines count as coincident.
pub const GUIDE_TOLERANCE: f64 = 0.01;

/// The three vertical (left, center, right) and the three horizontal (top, middle, bottom) lines
/// of an axis-aligned box.
pub fn lines(b: &Bounds) -> ([f64; 3], [f64; 3]);

/// The offset that puts a line of `moved` on the nearest reference line on each axis, when the
/// distance is at most `threshold`; zero on an axis with no candidate. `moved` already carries the
/// pointer offset.
pub fn shift(moved: &Bounds, refs: &[Bounds], threshold: f64) -> Pt;

/// Every coincidence between a line of `moved` and a line of a reference, one guide per axis and
/// coordinate, the span being the union of the boxes involved ± margin.
pub fn alignments(moved: &Bounds, refs: &[Bounds], margin: f64) -> Vec<Guide>;

/// The correction a dragged edge takes on one axis, and the size match it implies.
pub fn edge_shift(edge: f64, refs: [f64; 3], threshold: f64) -> Option<f64>;

/// The correction that gives a dragged size the size of a reference, with the distance it costs.
pub fn size_shift(size: f64, refs: &[f64], threshold: f64) -> Option<(f64, f64, usize)>;

/// The size markers of a match, for the resized box and the reference box.
pub fn size_guide(axis: GuideAxis, value: f64, a: &Bounds, b: &Bounds) -> SizeGuide;
```

`cargo test` covers the arithmetic directly: the three lines of a box, the smallest distance on each axis, a tie between two references (both kept by `alignments` after the shift), a distance just under and just over the threshold, a negative coordinate, an empty reference list, the margin of a vertical and of a horizontal guide, and the size-match correction on both sides.

**Move (`crates/board-core/src/editor.rs`).** `Translating` gains `guides: Vec<Guide>` (empty for a move, no size matches in a move). `translate` becomes:

1. `moved` = the bounding box of `moving_set` translated by the pointer offset. Its bounds come from the snapshot boxes (`x, y, w, h`), not from the polygons: a Base's box is what the guides align on, its ellipse is not (`grid-snap` uses the polygon box for the magnet and gets the same numbers; the normal shape of a kind is its box for the guides, as the brief says).
2. References = every shape not in `moving_set`, taken alone, plus the parent Base of every moved shape when it is not in `moving_set` (a moved member's Base is already in that list; the rule states it explicitly so an implementation never takes a Base's members as references). Their boxes are `x, y, w, h` with the rotation ignored.
3. `shift = guides::shift(&moved, &refs, 6.0 / zoom)`; `target += shift`.
4. The magnet applies **per axis** on the axes where `shift` is zero, from the unsnapped pointer (`grid-snap`, modified): the offset of `snapped_offset` on that axis is used, the other axis keeps the guide result. When the setting is off, both axes run the magnet exactly as today.
5. The non-overlap clamp runs on the resulting offset as it does today, and its result wins.
6. `apply_offset` writes the accepted offset.
7. `t.guides = guides::alignments(&moved_by(&moved, accepted), &refs, 8.0 / zoom)` — computed from the **final** position, so a clamp that pulled the Base off the line draws nothing for it.

The computation is stateless: `snapshot` is the state at the press and the pointer is the position of this move, so a back-and-forth ends where the last pointer position puts the box, with no drift (the same argument as the magnet). The order is fixed for a reason: the guide is computed from the pointer and the reference shapes, so the clamp must see the guide already applied — a guide that would overlap never appears (see `base-non-overlap`).

Alternative rejected: computing the guides before the shift and reusing them; they would show an alignment the clamp took away. Alternative rejected: snapping the axes with two independent passes over the document; one pass keeps three lines × references on both axes and is enough for 200 shapes (the baseline of decision 0008).

### D4: The resize, its modifiers and its size matches

`Resizing` gains `guides: Vec<Guide>` and `size_guides: Vec<SizeGuide>`. In `apply_resize`, the raw delta stays the pointer delta minus the press point; then, per axis with a dragged side (`sx != 0` on x, `sy != 0` on y):

1. **Edge candidate.** The dragged edge is `start.x` for `sx < 0` and `start.x + start.w` for `sx > 0`; its candidate position is that edge plus `delta.x`. `guides::edge_shift` gives the correction and the distance to the nearest of the three reference lines of that orientation.
2. **Size candidate, only when neither Alt nor Shift is held**: the size the pointer gives is `start.w + sx * delta.x`; `guides::size_shift` compares it to the widths of the references and gives the correction that makes it equal, with the distance it costs. (Alt doubles a delta, Shift projects it on the diagonal: a size correction would fight the modifier, so neither takes one — the brief says so.)
3. **The smaller distance wins; a tie goes to the edge.** The chosen correction is added to `delta.x`.
4. `resized(start, handle, delta, shift, alt, limits)` then does what it does today: Alt doubles the delta, Shift projects on the diagonal, the minimum floors the size. On an axis with **no** guide candidate, the magnet's `snapped_resize_delta` applies as today, with its own Alt and Shift exceptions.
5. The `ResizeClamp` runs on the modifier-applied delta, as it does today, and its result wins.
6. **Guides from the final box.** For each dragged side, every reference line coinciding within 0.01 with the final dragged edge gives one `Guide`, the span being the union of the final box and that reference box ± `8 / zoom`. For each axis with an accepted size match, when the final size still equals the reference size within 0.01, one `SizeGuide` is emitted, otherwise no marker at all — the minimum or the clamp won.

**The exact choice of the modifiers**, as the brief asks to record:

- **Alt** (resize about the center): the edge candidate is applied to the raw delta and `resized` doubles it, so the dragged edge lands **exactly** on the reference line and the opposite edge moves by the same amount, the center staying put. Size matching is off, because a width correction would mean a half-correction on each side and would no longer be "same width as the shape beside".
- **Shift on a corner**: the edge candidates are applied to the raw delta on both axes, then `resized` projects on the diagonal from the anchor; the **ratio is applied after the snap and decides the final size**. An edge the projection pulled off its line therefore draws no guide on that axis, and no size is ever matched. This keeps one rule per modifier: the ratio is stronger than the alignment. An edge handle under Shift is not a corner, so Shift changes nothing and the edge aligns as without it.
- Neither modifier ever matches a size, and neither ever suspends the edge alignment: Alt is read only by the resize gesture here, and Alt never reaches a press on the board because it starts a rectangle (`board-interaction`); a press on a handle is tested before the modifiers, so Alt on a handle still resizes.

Size matching compares the new width to the widths of the reference boxes and the new height to their heights; a reference is every shape except the resized one and, when it is a Base, its members (they move with it). The six lines and the ignore-rotation rule are the same as for a move.

Alternative rejected: snapping the **opposite** edge too and letting the box move; the brief says the opposite edges stay, and moving them would make a resize a translation.

### D5: Priority — the guide, then the magnet, then the clamps, then the minimum

The chain of each gesture, in order, is now:

| Step | Move | Resize |
|---|---|---|
| 1 | guide shift, per axis (6 px / zoom) | guide edge or size, per axis (6 px / zoom) |
| 2 | magnet on the axes the guide left free | magnet on the axes the guide left free, with its Alt / Shift exceptions |
| 3 | Base non-overlap clamp | minimum size, then `ResizeClamp` |
| 4 | accepted offset | final box and scaled members |
| 5 | guides from the accepted position | guides and markers from the final box |

The guides are computed at step 5 and never at step 1, so the last rule that changes the geometry is the one that decides what is drawn. The minimum size therefore wins over a size match (a match below the minimum is never drawn, and the shape stops at its minimum), and a Base stopped at contact draws no guide for the alignment the contact took away.

Alternative rejected: drawing the guide of the candidate even when the clamp wins. It would show a line the shape is not on, which is worse than no feedback.

### D6: Drawing: a camera-space layer with one-pixel strokes

`Scene` gains one group, inside the camera group **between the shapes and the overlay**:

```
<g class="camera">
  <g> shapes … </g>
  <g data-testid="guides" pointer-events="none"> … </g>
  <g pointer-events="none"> selection outlines (overlay) </g>
</g>
```

That order is the requirement itself: above the shapes (later sibling), below the selection outline (earlier than `overlay`). The layer stays in the camera group so the document coordinates of the core need no conversion; a line is drawn with `stroke="#ff2d95"`, `stroke-width="1"` and `vector-effect="non-scaling-stroke"`, which keeps it one screen pixel at every zoom. A `width`/`height` recomputation would have been the alternative (screen space, like the grid layer), but it would put the guides above the selection outline, which the brief forbids.

- A guide is `<line data-testid="guide-line-<i>" data-axis="vertical|horizontal" data-at data-from data-to>`; the attributes keep document coordinates, so a test compares them to the document and to the margin, not to a pixel.
- A size marker is `<g data-testid="guide-size-<i>" data-axis="vertical|horizontal">` holding one `<line data-part="line">` and two `<line data-part="tick">`, in the same colour and the same one-pixel stroke. A width marker runs along the **top** edge of each of the two boxes (from `x` to `x + w` at `y`), its ticks pointing 4 screen pixels down; a height marker runs along the **left** edge (from `y` to `y + h` at `x`), its ticks pointing 4 screen pixels right. Both markers of a match are drawn, one on the resized shape and one on the reference.
- `Scene.apply` calls `drawGuides(delta.guides, delta.size_guides)` through a cached signature (the concatenated data, no camera in it because the group is in camera space, so a pan or a zoom does not rebuild the lines), and empties the group when the lists are empty. The cost of a pointer move stays one rebuild of a handful of lines.

The e2e reader `readGuides(page)` in `e2e/helpers/editor.ts` returns the lines and the markers with their data attributes (count, order, axis, at, from, to, value), so every drawing scenario reads the DOM and never a pixel.

### D7: One gesture, one step; the switch is no step

The guides change the geometry a gesture writes and nothing about how it is recorded. A move records the `Entry::between` of the snapshot and the document, a resize records the shape and its members, exactly as today, and the extra shift is part of the recorded state. The guides themselves are session view data, cleared when the gesture ends, so undo and redo never have to restore or clear them. `Input::SetGuides` records nothing, like `SetShadows` and `SetSnap`; the switch moves no shape and changes no other setting.

### D8: Existing tests, fixtures and specs

**Tests that a guide could now shift.** The guides are on by default, so a test that ends a drag or a resize within 6 screen pixels of an alignment with another shape may land elsewhere than before. The rule at apply time: run the whole suite, and for each failure that is about something other than the guides, keep the test's intention by seeding the document with `settings: { guides: false }` (the `seed` hook, which is how a test states a document setting today), or by moving the drag away from other shapes when the test itself seeds no document. No assertion is loosened and no test is skipped. The commit message names every test changed for this reason. A test that deliberately exercises the guides is never turned off.

**Parity fixtures.** `withDefaults` in `e2e/replay-fixtures.spec.ts` gains `guides: true`, so a fixture recorded before the change still matches a live session where nothing snapped. A recorded gesture that ends within 6 screen pixels of an alignment now legitimately lands on the line: only those scenarios are re-recorded, with `UPDATE_FIXTURES=1 … -g "<scenario>"`, and the direction and the reason of each diff are written in the commit. A fixture is never re-recorded to hide an unrelated failure.

**Spec bookkeeping.** Every existing scenario name is kept; new scenarios are appended to the requirement that owns them, and the requirement texts are copied whole into the deltas as MODIFIED. Two deliberate acts:

- `icon-toolbar`: the requirement "The toolbar shows icons, not text" gains the guides switch in its enumeration, "The toolbar commands keep their behavior" gains the switch, its name and its two scenarios, and the scenario **"The six switches are six different controls" keeps its name** although its THEN now counts seven switches — the name is the identity the test reuses, and renaming it would move a test for nothing. The requirement "The grid and the magnet are two switches in the toolbar" gains the guides switch in its placement sentence.
- `undo-redo`, `grid-snap` and `base-non-overlap` gain one or two scenarios each, plus a sentence in the requirement that owns the rule; no requirement is removed or renamed. `board-interaction` and `shape-resize` gain a sentence each and no scenario, because the guide scenarios of a move and of a resize live in `alignment-guides` and are named there.

New scenarios are named exactly as `alignment-guides` states them, so every test name is `<Requirement> › <Scenario>` with no invention at apply time.

### D9: Shell-dependent parts

**None through the `HostAdapter`.** The `guides` setting travels inside `document.json`, in the bytes the host already moves; the switch is page UI; the alignment arithmetic is core code. No IPC handler, dialog, menu, preload function, `app://` route or Electron file changes, and the web build and the desktop app behave identically. The e2e hook needs no new function: a test states the setting by seeding a document, which it already does for `nonOverlap`.

## Risks / Trade-offs

- **A guide fights the pointer at low zoom** → the threshold is 6 screen pixels whatever the zoom, so at 5 % a move can jump 120 document units. That is inherent to a screen-pixel threshold, and the switch is one press away; the guides are only a help, never a constraint.
- **The magnet and the guides could both pull an axis** → resolved per axis: a guide within the threshold wins that axis, the magnet applies to the other one. Two axes stay independent, so a move can take a guide on x and a grid point on y (the `grid-snap` delta states it).
- **The clamp and the minimum could leave a stale guide** → the guides are recomputed from the final box, so nothing stale can be drawn; the price is that a Base stopped at contact shows no guide, which is the honest feedback.
- **The threshold in document units at 800 %** → 0.75 units; a coincidence within 0.01 is still visible as one line at that zoom. At 5 %, 0.01 units is far below a pixel, and two lines that differ by less than a pixel are one line on the screen anyway.
- **A default-on setting changes existing tests and fixtures** → the rule of D8: seed `guides: false` in the tests that are about something else, re-record only the recorded gestures that legitimately snap, and explain both in the commit. A green suite with a weakened assertion is not acceptable.
- **A resize under Shift may show a guide only on one axis** → the ratio is applied after the snap, so the projection can pull an edge off its line; that is the chosen rule (D4), and the drawing follows the final box, so no line lies about the shape.
- **Cost per pointer move** → three moved lines × two axes against every other shape's three lines: about 6 × n comparisons for n shapes, on top of the existing clamp; the baseline of 200 shapes (decision 0008) stays far below a frame. No allocation per shape and no clock.

## Migration Plan

No migration. A document written before this change has no `guides` field and opens with the guides on, the format version stays 1, and a document written after it opens in the previous version, which ignores the field and keeps every shape. Rolling the code back loses the off state of the guides and nothing else. No shape, no parent, no group, no asset and no setting of the document is rewritten by the change.

## Open Questions

None that change a spec, the approach or the tasks. The choices the brief left open are recorded here: the exact rules of Alt and Shift on a resize (D4), the geometry of a size marker (D6), the margin added by the core in document units (D2), the layer of the guides inside the camera group (D6), the placement of the switch after the snap switch (D1 and the `icon-toolbar` delta), and the kept scenario name "The six switches are six different controls" (D8).

## Applied choices (recorded at apply time)

- **The delta field of the setting.** D1 named `Delta.guides` for the boolean and D2 named `Delta.guides` for the list of lines; one field cannot be both. The list keeps the name of D2 and D6 (`guides`, `sizeGuides`), the setting is `guidesEnabled` in the delta only (the document field stays `guides`). The gateway reads `delta.guidesEnabled`.
- **A guide at the contact is not drawn.** At exact contact the moved box's side and the reference box's side coincide by construction, so "no guide is drawn for an alignment the contact took away" would otherwise be false: a coincidence that is a contact (the boxes touch along that line and overlap on the cross axis) is dropped from the guides of both gestures.
- **A corrected clamp clears the guides.** When the non-overlap clamp had to move the accepted offset of a move, or the accepted delta of a resize, the gesture draws no guide and no marker at all: two same-sized Bases share their three horizontal lines, and the scenario asks for no guide when the contact wins.
- **The end ticks of a size marker are 4 document units long**, not 4 screen pixels as D6 suggested: the guides layer is cached without the camera (task 6.3), so nothing in it may depend on the zoom. The one-pixel stroke still comes from `vector-effect`.
- **Existing tests that the default-on setting legitimately changes.** `board-interaction` "Threshold does not depend on zoom" and "Press on an unselected shape selects it then drags it" (seeded with `guides: false`), `shape-definitions` "A free shape moves alone" (same), the Rust `the_threshold_is_in_screen_pixels_at_every_zoom`, `pressing_an_unselected_shape_selects_it_then_drags_it` and `tests/roles.rs` `a_free_shape_moves_alone` (guides turned off), and the three model "writes unchanged" tests, whose settings text gains `"guides":true` because the field is always written. The `avatars` parity fixture was re-recorded: the avatar now snaps its centre onto the centre of its Base (x 298 instead of 300); the re-record also refreshes the log timestamps, which carry no behaviour.
- **The switch order.** The guides switch sits after the snap switch and before the language separator, the seventh switch of the toolbar, as the `icon-toolbar` delta states.
