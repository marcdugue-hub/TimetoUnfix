# 0047 — The Investment Horizon stars

- **Date**: 2026-10-28
- **Status**: Accepted pending the owner's review
- **Change**: `investment-stars` (issue #82), after `nested-containment` and `palette-reorg`
- **Builds on** 0028 (the role read by every rule), 0032 (the palette groups), 0044 (the marker leaves
  the footprint by the role), 0046 (the `peer` property of the role)

## Context

The unFIX diagram annotates a Crew with 8-point stars that say which investment horizon it works on
(`unfix/07-annotations-du-schema.md` section 1; rules A1 and A2 of `unfix/02-lire-le-schema.md`).
The editor had no annotation: the owner wants four stars, a palette tile for one of them and a
toolbar that changes the type.

## Decisions

1. **Four rows, one family.** `starMaintenance`, `starImprovement`, `starExtension`,
   `starDisruption` are rows of the table in a new `Family::Annotation`, with a `Primitive::Star8`,
   the layer 80 of the avatars, a 28 by 28 default size, the fill of their horizon (`#c20606`,
   `#c29506`, `#1cc206`, `#0633c2`), a black outline, no shadow, no text, no rotation. The letter
   (M, I, E, D) is the optional `letter` of the row, fixed whatever the language. The letters are
   those of the current cards: the kit writes A for the green star and the French library an A for
   the gold one; the colour and the rank are the stable marker (A1). A fifth horizon is a new row.
2. **The type is a kind, not a field.** A `horizon` field on one `star` kind was rejected: the
   Base and the Turf already show that a type is a kind. The file holds the key and nothing else;
   the format version stays 1.
3. **The figure is a primitive.** The board draws a polygon of 16 vertices (8 points, notches at 0.7
   of the outer radius, one point up) and the letter at 55 % of the box height, in white, by
   `figure.ts`. The tile and the toolbar buttons use a star pictogram tinted with the colour of the
   kind (`assets/pictos/star.svg`, an original drawing: Lucide and Tabler hold 5-point stars only).
   The hit area is the whole box.
4. **A square by a flag of the resize part.** `ResizeSpec.keep_square` (true on the star rows, 16 by
   16 minimum). `resize::resized` applies it before the minimum with `Limits.square`: a corner
   follows the diagonal, an edge gives the side on its axis and grows the other axis on both
   sides of its centre, Shift is ignored. The same flag makes the size commands skip the shape and
   makes a scaled Base keep the size of the star (only its centre follows), as for an avatar.
5. **A footprint flag on the role.** `Role.footprint` is true on every row but the stars;
   `membership::in_footprint` reads `effective_role(shape).footprint`, and the marker (a mode) says
   false through the same test: the two cases are one rule. Every reader of the footprint (the
   clamps of a move, a resize and a composition command, the placement of a copy, the marker stop)
   calls it. A star still belongs to its Base (it follows it).
6. **Containment is the avatar's.** Contained, contains nothing, hit on its surface: a star on a
   Crew bar follows it and not the Crew below, with no new code. No automatic arrangement.
7. **The toolbar changes the kind in place.** `Input::SetStarKind` goes through
   `change_kind(Family::Annotation, false, wanted)`: one `Modify`, same id, place, size, parent
   and paint order; the current kind adds no step. `StarToolbar.tsx` follows the Base toolbar
   (above, 12 pixels from the edge, kept inside the board) with four buttons
   `star-type-<key>` and `aria-pressed`, fed by a `StarSession` the gateway builds from the `Delta`.
8. **A sixth palette group, Annotations,** after the Avatars, with one tile (`starMaintenance`).
9. **Names.** "Maintenance star", "Improvement star", "Extension star", "Disruption star" and
   "Étoile Maintenance", "Étoile Amélioration", "Étoile Extension", "Étoile Disruption"; the French
   card says Disruption although the French library says Perturbation, and the card wins.
   "Star type" / "Type d'étoile" names the toolbar.

## Consequences

- The default size (28) is slightly larger than an avatar (20): the number of the brief wins over the
  wording "smaller than an avatar".
- A star shares the rank of the avatars, so the newest of the two is in front; the rank 90 stays
  reserved for the lifecycle badges.
- Existing tests that count the kinds (32 to 36, 25 to 26 tiles, five groups to six) or loop over
  every row changed with the same intention (see the commit messages).
