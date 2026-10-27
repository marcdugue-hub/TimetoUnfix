# 0044 — A Base under the threshold is a marker

- **Date**: 2026-10-27
- **Status**: Accepted pending the owner's review of the chosen values
- **Change**: `base-marker` (issue #81, nineteenth change of the UI batch 2026-10-26)
- **Builds on** 0012 (the layers and the document), 0028 (the role and the containment tree),
  0034 (the text box), 0037 (`fill_source`), 0041 (the dictionaries)
- **Cites** `unfix/17-regles-implicites.md` B4, `unfix/02-lire-le-schema.md` V8 and L

## Context

B4 of `unfix/17-regles-implicites.md` draws a Base that belongs to another Base as a small ring
with a house inside and its name below; its detail lives in a separate Base. The editor had no such
shape: a Base shrunk small kept the drawing of a full Base and kept behaving as a Base — it was hit
only through its outline, it owned a footprint that must not touch another Base (B1, B2) and it
contained the shapes drawn on it. Issue #81 asks for the marker.

## Decisions

1. **The mode is read from the box, and nothing is stored.** A Base whose width or height is under
   **96 document units** is a marker. The threshold, the size the toolbar gives it (64), the share
   of the smaller side the house takes (0.5) and the text of its name are a `marker` part of the
   definition (`ShapeDef.marker`, `MarkerSpec`), present on the four Base rows and on no other row.
   No field of the document records the mode, the format version stays 1, and a copy, a paste, a
   save and an open keep a marker as they keep a size. The page computes the same rule from the same
   number (`src/app/board/marker.ts`), and a test on each side pins the boundary (95.9 is a marker,
   96 is not).

   **The threshold is read per axis**: a Base must reach 96 on *both* sides to be a Base. The brief
   says "a Base whose box is smaller than 96 by 96 on both sides", then "a Base with descendants
   cannot go below the threshold (its resize stops at 96 on that axis)". Only the per-axis reading
   makes both true, and the clamp of decision 4 keeps a Base that holds a shape from ever crossing
   it.

2. **One function gives the effective role and the effective layer.** `membership::is_marker`,
   `effective_role` and `effective_layer` replace every reading of a role by the definition:
   `contains`, `contained` and `is_base` read them, and `is_base` becomes "a Base that is not a
   marker". A marker contains nothing and is contained like an avatar, is hit on its outline (and on
   the box of its name, which the page measured), and takes the rank 80 of the avatars in the paint
   order. No rule names the key of a kind. This single change makes the non-overlap rule, the
   footprints, the creation placement, the member clamp, the Base clamp and the composition commands
   skip a marker, since they all already read `is_base` or a role.

3. **A change of mode re-places the shape and recomputes its parent, in the same step.** The paint
   order is the order of `doc.shapes`: the shape moves to the index its effective layer gives it
   (the rule of the creation) and takes the parent its new place gives (`parent_for`). This happens
   at the end of a resize gesture, at the end of a composition command that changed a size, in the
   two toolbar commands, and once at `Editor::open`, in memory, for a file written by hand or by
   another version. The history gains `Op::Reorder { id, from, to }`, recorded beside the `Modify`
   of the same shape, so that one undo gives the box, the place and the parent back without running
   a rule.

4. **The threshold clamps.** A Base that holds at least one shape, at any depth, gets a minimum of
   96 by 96 (one helper, `membership::minimum_size`, read by the resize and by the composition
   commands). An empty Base keeps the minimum of its kind, 40 by 40. A marker resized while its box
   stays under the threshold is free: it owns no footprint and may overlap any Base. A marker that
   grows into a Base while the non-overlap rule is on stops at the threshold when the requested Base
   would overlap another Base, and the axes that cross stop at 96. The footprints of a Base, and the
   parts of the move and resize clamps, skip markers.

5. **The drawing and the text.** The page draws, back to front, the fill layer (the inscribed
   ellipse), the figure of the kind (the ellipse outline with the dash pattern of its type, V8), the
   house at `min(w, h) × 0.5` on the disc of the icon colour (`markerLayer`), and the name below the
   ring in a field 96 wide, one plain line at font 8, in the font and the text colour of the shape.
   The group of a marker carries `data-marker="true"`. The stored text box of a marker is ignored:
   no box, no handle, no reset button, and the four numbers stay in the document for the Base that
   comes back. Growing the Base back restores the label at the top, the house astride the bottom of
   the outline and the text box.

6. **The two commands and one slot.** `Delta.base_marker` names the command the toolbar offers for
   the only selected shape: `Reduce` for a Base that holds no shape, `Enlarge` for a marker, nothing
   otherwise — the core counts the descendants and the page renders. Reduce sets 64 by 64 around the
   centre; Enlarge gives the default size of the kind (416 by 400) around the centre, subject to the
   stop at the threshold. Each is one undo step with the mode, the place and the parent. The button
   (`data-testid="base-marker"`) sits after the text colour button and after a divider, with the two
   pictograms `ui-marker-reduce` and `ui-marker-enlarge` of the placeholder set. The type, fill,
   icon colour, font and text colour buttons keep working in marker mode.

7. **The mode is exposed once, for the legend change** of the batch: `isMarker(def, w, h)` in the
   page and `membership::is_marker` in the core, and nothing else. No second rule, no field.

8. **Nothing shell-dependent.** No function of the `HostAdapter`, no Electron code, no change of the
   `.ttufx` codec: the mode lives in the editor and in the page, and the shell only moves bytes. No
   parity fixture changes: no recorded session draws a marker.

## Notes taken during apply

- **A marker grown back inside a Turf is behind it.** The Turf is drawn in front of a Base (L in
  `unfix/02-lire-le-schema.md`), so the grown Base takes the layer of its kind, behind the Turf, and
  `parent_for` gives a shape drawn on both the Turf, not the Base. The scenario "A Base grown back
  contains again" is therefore tested with a Base below the marker (the topmost container at that
  place), which is the case the rule describes; the Turf case is the tree of decision 0028, not a
  defect of this change.
- **`Editor::seed` does not normalize the paint order.** The page uses it as a fixture entry point
  that bypasses every rule, so a document seeded with a marker keeps the order it was written in;
  `Editor::open` is the path a real file takes, and it normalizes once, in memory. The scenario "A
  marker of an opened document is drawn in front of the Bases" is therefore tested through a real
  `.ttufx` file.
- **The name of a marker is not clipped by the measurement helper.** The `overflow: hidden` of the
  drawn field clips the painting, not the rectangles a DOM range reports, so the test of "cut at the
  edge of that field" reads the computed style and the field of 96 units instead of the letters.

## Consequences

- A Base stretched under 96 on one side is drawn as a ring, which a user may not expect: the clamp
  keeps a Base that holds a shape from crossing, and the Enlarge command gives the Base back in one
  press.
- The paint order changes with the mode, and an undo restores it through `Op::Reorder`.
- Two implementations of the threshold (core and page) read the same number of the definition, and
  each has a test on both sides of the boundary.
- A marker may not be linked to the Base it stands for: the name is the only correspondence
  (`docs/prd.md`), and a click on a marker selects it and does nothing else.
