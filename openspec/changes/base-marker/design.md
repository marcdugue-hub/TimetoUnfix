# Design

## Context

See `proposal.md` for the motivation and `specs/` for the requirements. The current state that shapes the approach:

- `crates/board-model/src/definitions.rs` holds one row per kind. `ShapeDef.role` (contains, contained, hit) was split by `nested-containment` (decision 0028); every rule reads it through `membership::{role_of, contains, contained, is_base}`, and `base_owner` walks `Shape.parent`. The layer rank is `ShapeDef.layer`, read at creation by `paint_index` (`editor_lifecycle.rs`) and by nothing else: the paint order is the order of `doc.shapes`.
- `crates/board-core/src/membership.rs` is the tree: `parent_for`, `children_of`, `descendants_of`, `closure`, `base_owner`, `recompute_parents`. `Editor::open` runs it once, in memory.
- The resize (`editor_resize.rs`) applies the minimum of the kind through `Limits`, then the magnet, then the guides, then the non-overlap clamps: the member clamp for a shape with a Base ancestor (`base_owner`), the Base clamp for a Base (`footprint`). `editor_compose.rs` runs the same clamps for the composition commands.
- The history (`history.rs`) records `Create { shape, index }`, `Delete { shape, index }`, `Modify { before, after }` and `Groups { before, after }`. It has no operation for a change of place in the paint order.
- The page draws every shape from its definition (`figure.ts`, `scene.ts`) and the tiles with the same function. The text spec comes from `textSpecFor(def, shape)` (`src/app/text/spec.ts`), the area from `textArea` (`src/app/text/area.ts`), and the core has no layout: the page measures and hands the extents to the core (`extentOf`, `TextExtent`). `textbox::spec_of` and `textbox::storable` are the core's answer to "does this shape have a text box".
- The Base toolbar (`src/app/BaseToolbar.tsx`) renders a `BaseSession` the gateway builds from the `Delta`; every button sends one command and the core makes the single history entry.

## Goals / Non-Goals

**Goals:**

- One rule that answers "is this shape a marker", in the core and in the page, read by the drawing, by every rule of interaction and by the legend change that follows.
- No field, no migration, no format change: the mode is the box.
- One place that decides what a mode change does to the paint order and to the parent, so that a resize, a composition command, a toolbar command and an open agree.
- The page keeps deciding nothing: it draws what the definition and the mode give and relays a command.

**Non-Goals:**

- A separate kind "Base marker" in the table, a tile in the palette, or a second drawing of the Base type.
- A link from a marker to the detailed Base it stands for: `docs/prd.md` keeps it out of v1.
- A z-order gesture, a new document setting, a new switch of the toolbar.
- Nothing shell-dependent: no `HostAdapter` function, no Electron main-process code, no `.ttufx` change. The mode and the two commands live in the editor; the shell only moves bytes.
- No unFIX rule beyond the drawing: B4 (`unfix/17-regles-implicites.md`) gives no size, no outline and no link, and the editor keeps the user free (`unfix/02-lire-le-schema.md`, "Not established").

## Decisions

### D1: the mode is a function of the box, described by a `marker` part of the definition

`crates/board-model/src/definitions.rs`:

```rust
/// How a kind becomes a marker when its shape is small (base-marker, design D1).
pub struct MarkerSpec {
    /// A box under this on either side draws the marker, in document units (96).
    pub threshold: f64,
    /// The size the toolbar gives a reduced Base, square (64).
    pub size: f64,
    /// The share of the smaller side of the box that the house takes inside the ring (0.5).
    pub icon_share: f64,
    /// The name below the ring: one plain line, the field and the fit of an avatar name.
    pub text: TextSpec,
}

pub struct ShapeDef {
    // …
    /// Present when the kind is drawn as a marker under a threshold.
    pub marker: Option<MarkerSpec>,
}
```

The four Base rows carry it; no other row does. The mode is `w < threshold || h < threshold`: a box that does not reach 96 by 96 is a marker. The threshold is data of the kind, so a future kind that shrinks into a token is a new row and no rule change, and the page and the core read the same number from the generated types.

**Why this reading of the brief.** The brief says "a Base whose box is smaller than 96 by 96 document units on both sides" and, two sentences later, "a Base with descendants cannot go below the threshold (its resize stops at 96 on that axis, so its members never disappear)". Only the per-axis reading makes both true: a Base must reach 96 on both sides to be a Base, and a side that would go under 96 is clamped at 96. The choice is recorded in the decision record: a Base stretched flat under 96 on one side is a marker, which is visible, reversible with the Enlarge command, and never loses a member (the clamp of D4 forbids a Base that holds a shape from crossing).

Alternatives rejected: a stored `marker: bool` (a field, a migration, a size to keep in sync, a file rewritten); a size test written in each rule (drift between the core and the page, and the kind key of `shape-definitions`).

### D2: the effective role, one function every rule calls

`crates/board-core/src/membership.rs` gains three functions and the predicates read them:

```rust
/// True when a shape of a kind with a marker part has its box under the threshold.
pub fn is_marker(shape: &Shape) -> bool;

/// The role a shape plays: the one of its definition, or a member's for a marker.
pub fn effective_role(shape: &Shape) -> Role; // marker => { contains: false, contained: true, hit: Outline }

/// The rank a shape takes in the paint order: the one of its definition, or the avatars' for a marker.
pub fn effective_layer(shape: &Shape) -> u8; // marker => the rank of the avatar rows (80)

pub fn contains(shape: &Shape) -> bool;  // effective_role(shape).contains
pub fn contained(shape: &Shape) -> bool; // effective_role(shape).contained
pub fn is_base(shape: &Shape) -> bool;   // family Base && !is_marker
```

`is_base` becomes "a Base that is not a marker", which is the single change that makes the non-overlap rule, the footprints, the creation placement, the member clamp, the Base clamp and the composition commands skip a marker: they all already read it. `parent_for` reads `contains`, so a marker is never a parent and a shape dropped on it takes the container below. The hit test (`editor.rs`) reads `effective_role(s).hit` and, for a marker, also the box of the drawn name below (`name_hit`), so that a click and a double click on the name act on the marker; the name polygon uses the marker text spec (D5).

The list to audit, because each reads a role and must read the effective one: `editor.rs` (hit test, moving set, clamp parts), `editor_lifecycle.rs` (creation parent, footprints, paint index), `editor_resize.rs` (the member clamp and the Base clamp), `editor_compose.rs` and `compose.rs` (the reference, the carried shapes), `editor_copy.rs` (the copies that count as a Base), `editor_base.rs` (the type guard, by family), `textbox.rs` and `editor_text_box.rs` (the box), `avatar` naming. Nothing there tests the key of a kind.

Alternatives rejected: a fourth `Role` variant — a role is data of a definition and the mode is not, so the marker role would have to be recomputed at every read and every rule would branch on the variant; a `KindId` test — forbidden by the brief and by `shape-definitions`.

### D3: a mode change re-places the shape and recomputes its parent, in the same step

The paint order is `doc.shapes`. When the mode of a Base changes, the editor removes it and re-inserts it at the index of its `effective_layer`, by the rule of the creation ("in front of every shape whose effective layer is the same or lower, behind every higher"), then recomputes its parent with `parent_for` on that index. Both happen:

1. at the end of a resize gesture and of a composition command that changed the width or the height of a Base (in the same entry as the size);
2. at the end of the two toolbar commands (D6);
3. at `Editor::open`, for every marker whose place does not match its effective layer, before `recompute_parents` — a document written by hand or by another version draws its markers in front of the Bases like any other.

`history.rs` gains one operation:

```rust
/// A shape changed its place in the paint order (`from` and `to` are indexes of `doc.shapes`).
Reorder { id: ShapeId, from: usize, to: usize },
```

applied forward as "remove at `from`, insert at `to`" and backward as the reverse. It sits in the entry beside the `Modify` of the same shape, so one undo gives back the box, the place and the parent, and redo gives them again without running a rule.

This is the one exception to "a resize reparents nothing" (`shape-resize`): a Base that becomes a marker holds no shape — the clamp of D4 guarantees it — so the reparent takes nothing away, and a marker that becomes a Base holds none either. A group, the selection and the text box are untouched.

Alternatives rejected: a page-side layer for the markers above the shapes (the hit test, the selection and the next creation would disagree with the drawing); recomputing the order at every delta from the effective layer (a sort per frame, and it would fight "shapes of equal rank keep the creation order").

### D4: the threshold clamps

- A Base that holds at least one shape gets `min_w = min_h = max(minimum of the kind, threshold)` from one helper of `editor_resize.rs`, used by the resize and by the composition commands (`editor_compose.rs` reads the same `Limits`). The limits are applied after the magnet and the guides and win over them, as they do today, and the footprint clamp runs on the box the limits give.
- A marker being resized has no threshold limit — it may stay under it, it owns no footprint — and the non-overlap rule does not stop it while it stays a marker. When the box reaches the threshold, the shape is a Base: the Base clamp then runs on the candidate box, and a box that would overlap another Base with the rule on stops at the threshold (`min(96)` on the axes that cross, so a corner drag stops at 96 by 96). With the rule off nothing stops it.
- The footprint of a Base excludes its markers: `footprints()` and the clamp parts filter `is_marker` out. `base_owner` keeps answering the membership question for a marker, so the selection, the text box and the name are unaffected.

### D5: the drawing and the text of a marker, in the page

- `src/app/board/marker.ts` (new, Vitest): `isMarker(def, w, h)`, and `markerTextSpec(def)` returning the `TextSpec` of the name.
- `src/app/text/spec.ts`: `textSpecFor(def, shape)` returns the marker spec when the shape is a marker, so the scene, the fit, the overlay and the extents agree on one spec. `src/app/text/area.ts` gives the field below the ring with no change: it already knows `TextPlacement::Below`.
- The stored text box is ignored for a marker: the scene passes no box, `hasTextBox(def, shape)` is false, so no box is selected, no handle is drawn, no reset button appears, and the four numbers stay in the document for the Base that comes back.
- `src/app/board/figure.ts` gains `markerLayer(def, iconFill, w, h)`: the disc of the icon colour and the house at `min(w, h) × icon_share`, centered in the box. `scene.ts` draws, back to front: the fill layer of the shape (inscribed ellipse), the figure of the kind (the ellipse outline and its dash pattern), `markerLayer`, and the name in a `foreignObject` below the ring, from the marker spec, with `data-part="label"`. The group of a marker carries `data-marker="true"`, so that a test reads the mode from the drawing. The palette keeps `iconLayer` and the Base tile is unchanged.
- The core's `textbox::spec_of` returns the marker spec too, so the name polygon of the click and of the double click (`editor_avatar.rs`) lies where the page drew the name; `textbox::storable` is false for a marker.
- The name is plain (`plain: true`): no mark, one line, a line feed becomes a space, as the name of an avatar.

Alternative rejected: a second kind per Base type for the marker. It would duplicate four rows, need a type button of its own, a migration and a rule for the round trip, where the mode gives all of it from the size.

### D6: the two commands and the slot of the toolbar

- `crates/board-core/src/editor_base.rs` gains `reduce_to_marker()` and `enlarge_base()`: the guard of `change_shape` (one selected Base, no gesture), the box set around the centre (`MarkerSpec.size` = 64 by 64, or `default_size` of the kind), the mode change of D3, and one entry (`Op::Modify` and, when the place changed, `Op::Reorder`). The enlarge goes through the threshold stop of D4.
- `Delta` gains `base_marker: Option<BaseMarkerCommand>`, computed from the only selected shape when it is a Base: `Enlarge` for a marker, `Reduce` for a Base that holds no shape, `None` otherwise. The page never counts descendants.
- `src/app/BaseToolbar.tsx` renders the slot after the text colour button and after a divider: one `IconButton`, `data-testid="base-marker"`, a `UiIcon`, the name and the tooltip of the command. `src/i18n/en.ts` and `fr.ts` gain `base.reduceToMarker` ("Reduce to marker" / "Réduire en marqueur") and `base.enlarge` ("Enlarge" / "Agrandir"). Two pictograms `ui-marker-reduce` and `ui-marker-enlarge` join `assets/pictos/` with their row in `assets/pictos/README.md`, and `UI_ICON_KEYS`.
- `BaseSession` gains `marker: boolean` and the command; the reset button of `text-box` is offered only when `session.textBox` is true, which is false for a marker.

### D7: the mode is exposed once, for the legend

`src/app/board/marker.ts` `isMarker(def, w, h)` and the core's `membership::is_marker(shape)` are the only answers; `text-box` and the scene consume them. The legend change of the batch reads `isMarker` and nothing else: no field, no second rule. A Vitest test pins the threshold on both sides of the boundary (95.9 is a marker, 96 is not) so that the two implementations cannot drift silently.

## Risks / Trade-offs

- **A flat Base becomes a marker.** A Base stretched under 96 on one side is drawn as a ring, which a user may not expect. → The clamp keeps a Base that holds a shape from crossing, the Enlarge command gives the Base back in one press, and the choice is recorded in the decision record.
- **The paint order changes with the mode.** An undo restores it through `Op::Reorder`; a file opened by another version keeps its array until this version opens it. → The open normalization runs once, in memory, and the next save writes the new order, as `recompute_parents` already does.
- **Two implementations of the threshold.** The core and the page each compute the mode. → Both read `MarkerSpec.threshold` from the generated types, and both sides have a boundary test.
- **The name hangs outside the box.** Two markers may show overlapping names, and the field of 96 is the one of an avatar name. → `unfix/02-lire-le-schema.md` sets no spacing or alignment rule; the editor adds none.
- **The reparent at a mode change** is the one resize that changes a parent. → It is specified in `shape-resize` and in `shape-lifecycle`, and pinned by the undo scenarios of `undo-redo`.
- **No parity fixture** draws a marker, so no recording changes. → A session that would record a resize across the threshold has to be added on purpose if one is ever wanted.

## Notes taken during apply

- **The mode is read per axis.** A Base must reach 96 on both sides to be a Base; a side under 96
  makes a marker. This is the only reading that keeps "an empty Base may go to 40 by 40" and "a Base
  that holds a shape stops at 96 on the axis" both true. Recorded in decision 0044.
- **The stop of a marker is analytic, not a contact sweep.** A marker resized under the threshold is
  free; when the requested box would be a Base overlapping another Base with the rule on, the axes
  that cross stop at exactly the threshold (`editor_resize::marker_stop`). The polygon clamp is not
  used there: it would stop a hair under 96 and leave a marker instead of the Base the spec asks
  for.
- **`Editor::seed` keeps the order it is given.** It is the fixture entry point and bypasses every
  rule, so the scenario "A marker of an opened document is drawn in front of the Bases" is tested
  through a real `.ttufx` file (`Editor::open`), not through `seed` (task 2.4 said "seeded"; the
  scenario says "opened", and only the open path normalizes).
- **The scenario "A Base grown back contains again" uses a Base below the marker.** A Turf is drawn
  in front of a Base (L of `unfix/02-lire-le-schema.md`): a marker grown back inside a Turf takes the
  layer of its kind, behind the Turf, so the topmost container at that place is the Turf and a shape
  drawn on both belongs to the Turf — the tree of decision 0028. The scenario is verified with a
  Base below the marker, where the grown Base is the topmost container again.
- **The name is cut by the style, not by the measurement.** `overflow: hidden` clips the painting,
  not the rectangles a DOM range reports, so the test of the 96-unit field reads the computed style
  and the width of the `foreignObject` rather than the letters.
- **Reading a marker's centre is not a press on it.** Its hit area is the ring and the name (an
  outline hit, as before for a Base); a test that wants to select or drag one presses its outline.
