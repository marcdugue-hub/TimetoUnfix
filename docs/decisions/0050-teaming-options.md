# 0050 — The Teaming Option stamps

- **Date**: 2026-10-29
- **Status**: Accepted pending the owner's review of the chosen values
- **Change**: `teaming-options` (issue #84), after `lifecycle-badges`
- **Builds on** 0028 (the role read by every rule), 0032 (the palette groups), 0047 (the stars: same
  role, same toolbar pattern), 0048 (the badges)

## Context

Cards 111 to 114 (`unfix/07-annotations-du-schema.md` section 3, texts in `unfix/cartes/README.md`)
annotate a team with a circle of dots and two arrows: plain or dashed circle (members rarely or
often change), long or short arrows (long-lived or short-lived team). The norm lists them among the
cards that are not drawn on the diagram (A6 in `unfix/02-lire-le-schema.md`). The owner wants them as
small stamps next to a team, as the editor already does for the stars and the badges.

## Decisions

1. **Four rows, one primitive, a family of their own.** `teamSteady`, `teamDynamic`, `teamMission`
   and `teamLiquid`, `Family::Teaming`, `Primitive::Team { dashed, long_arrows }` (the two axes of
   the cards are data of the table, serialized as `dashed` and `longArrows`): Steady plain and
   long, Dynamic dashed and long, Mission plain and short, Liquid dashed and short. A family of its
   own so that the star toolbar, the star command and the star session, which filter on
   `Annotation`, never see a team; the palette group takes the two families. One tile (the Steady
   Team); the other three are reached from the toolbar.
2. **Departure from A6.** The stamp is an editor choice made by the owner; `unfix/` is read-only
   and still says these are cards. Every proportion below is an editor choice.
3. **A vector drawing** (`team.ts`, `figure.ts`): a white circle of 0.75 of the height, black
   outline (0.06 of the height, in document units so that the dashes follow the box; dash and gap
   0.1 of the diameter for a dashed kind), four black dots at 0.5 of the radius turned by 20
   degrees (the same four for every kind: the cards draw three or four, the count means nothing),
   and an arrow on each side from the circle outwards, a long one reaching the edge of the box,
   a short one 0.4 of it, shaft 0.08 of the height, head at most 0.3 of the height and 0.6 of
   the arrow. Parts carry `data-part` (`team-circle` with `data-dashed`, `team-dot`, `team-arrow`
   with `data-length` and `data-side`) so that tests read the drawing. No image of the cards.
4. **A ratio instead of a square.** `ResizeSpec.keep_square` becomes `keep_ratio: Option<f64>`
   (1 on the stars and the badge, 2 on the teams). A corner follows the diagonal, a side handle
   gives the size on its axis and the other axis grows about its centre, the minimum (32 by 16)
   is checked in the ratio. The member scaling and the size commands read `keep_ratio.is_some()`,
   so a stamp keeps its size with its Base and no size command changes its ratio.
5. **The star's role.** Contained, contains nothing, hit on its box, layer 80, `footprint: false`
   (an annotation next to a Crew must not stop a Base: the brief is silent, same reading as the
   stars), 56 by 28 by default, no text, no shadow, no rotation.
6. **In place, one step.** `Input::SetTeamKind` calls `change_kind(Family::Teaming, ..)`; the
   `TeamToolbar` is the star toolbar's pattern with four buttons drawing their kind; the
   `TeamSession` is built by the gateway from the selection.
7. **Names.** English: the card titles ("Steady Team"...). French: the card titles with the noun
   the English ones carry ("Équipe stable", "Équipe dynamique", "Équipe à mission", "Équipe
   fluide"), since "Stable" alone is an adjective in a tooltip; toolbar "Teaming option" /
   "Composition d'équipe". The name is also the tooltip and the accessible name of a stamp on the
   board. The tile has the figure of the Steady Team, no pictogram file.
8. **The file.** Nothing: the kind key is the whole of what is written, format version 1.

## Consequences

- Existing tests that count the kinds (37 to 41), the palette tiles (27 to 28), the Annotations
  group (2 to 3 tiles), the non-peers (20 to 24), and the ones that named `keep_square` changed with
  the same intention.
- The rank 90 stays reserved; the stamps share the rank 80 with the avatars, stars and badges.
