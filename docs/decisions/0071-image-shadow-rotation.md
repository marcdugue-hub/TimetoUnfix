# 0071 — One shadow under every element, that does not turn; images and cards rotate

- **Date**: 2026-11-09
- **Status**: Accepted pending the owner's review (owner's brief of issue #140); see "To check by the owner"
- **Change**: `image-shadow-rotation` (issue #140, UI batch 2026-11-05)
- **Builds on** the shadow of `shape-shadows` (one shared `feDropShadow` filter, archived change
  `2026-10-25-base-hit-shadows`), the rotation of `rotation` (archived change `2026-10-27-rotation`)
  and the free stack of `stacking-order` (decision 0070).

## Context

Only the kinds with a filled surface cast a shadow (Crews, Forums, Turfs, Post-its, avatars, a
filled Base), and only the Post-it and the free text rotated. A board mixed elements that float
and elements that look printed on it, and a picture or an official card pasted for a workshop
could not be tilted like a note. The owner decided on 2026-11-04 to give every element the same
fixed shadow and to let images and cards rotate.

## Decisions

1. **Every row casts, with no fill condition (D1).** `style.shadow` is true in every row of the
   table (`crates/board-model/src/definitions.rs`), the stars, the badge, the team stamps, the
   legend, the image, the card and the free text included; the scene casts when the row says so,
   and no longer looks at the colour of the surface. The field stays so that a later kind with no
   body (a connector, a presentation frame) opts out by data.
2. **The body of a shape (D2).** `bodyOf(def, marker)` in `src/app/board/shadow.ts` reads the
   definition and the mode, never the key; the scene wraps that body in the filtered group and
   draws everything else after it, unfiltered:

   | Drawing of the kind | Body (filtered) | Outside the body |
   |---|---|---|
   | Figure kinds (Base filled or not, Turf, Crew, Forum, Post-it, star, badge, team stamp) | the fill of a Base and the figure | pictogram, its disc, label |
   | Base drawn as a marker | the ring | the house in its disc, the name below |
   | Avatar | disc and rings | face, name below |
   | A figure that paints nothing (the free text) | its text (`foreignObject` label) | nothing |
   | Image and card | the output of `drawImage` (picture or placeholder, banner of a card) | the `<title>` |
   | Legend | the card | clip path, header, rows (miniatures and names) |

   Chromium paints a `foreignObject` inside a filtered group, so the free text needed no SVG text
   fallback (design D5). `legendLayer` returns `{ card, rest }`.
3. **The shadow does not turn (D3).** A filter works in the user space of its element, which
   includes the `rotate()` of the shape group. The filtered group of a turned shape carries
   `rotate(-angle)` and holds the body in a group that carries `rotate(angle)`
   (`shadowTransforms`); an upright shape keeps the drawing it had. The content key of a shape
   holds its angle so that the wrapper follows a gesture. The export copies the groups, so the file
   has the same structure; its box measures the body of a turned shape in its own frame
   (`localBox` in `scene.ts`), since the box of a group maps the two cancelling turns as
   axis-aligned boxes and widened it.
4. **Images and cards rotate by their rows (D4).** `rotatable: true` in the rows `image` and `card`.
   No other code: the handle, the gesture, Shift, the double click, Escape, the history entry, the
   hit test, the regions, the turned resize with the kept ratio, the copy, the parent from the
   centre and the export box read the flag or the turned outline already. The unFIX kinds still do
   not rotate (V6).
5. **The values (D7).** The Post-it's: `dx 0`, `dy 3`, `stdDeviation 5`, black at 0.15, in document
   units. The screenshot at 100 % of a Base with no fill of 416 by 400 holding a filled Turf, a
   Crew, an avatar and a free text, beside a Post-it, an image and a card, shows a thin soft line
   along the Base outline and a soft band under the filled shapes; nothing hides a member. The
   values were kept.
6. **Departure from the norm.** V3 of `unfix/02-lire-le-schema.md` describes a Crew with no shadow.
   The editor draws one soft shadow under every element by the owner's decision of 2026-11-04
   (issue #140); visual rules are defaults, not constraints (`AGENTS.md`). `unfix/` is not edited;
   the row V3 of the `unfix-model` skill carries the note.

## Performance (D6)

`TTUFX_PORT=5191 npx playwright test e2e/fluidity.spec.ts --project=chromium-fluidity --no-deps`,
three runs before any implementation and three after, medians (p95 move / p95 draw / median frame /
idle, ms). The new case, `The shadows keep the board fluid › Free drag with every shadow at
baseline size`, drags a Base on a baseline variant in which every kind of the table is drawn.

| Case | Before | After |
|---|---|---|
| Free drag at baseline size | 0.7 / 0.3 / 16.7 / 16.7 | 0.8 / 0.3 / 16.7 / 16.7 |
| Drag against an obstacle at baseline size | 4.3 / 0.3 / 16.7 / 16.7 | 4.3 / 0.2 / 16.7 / 16.7 |
| Camera zoom at baseline size | – / – / 16.7 / 16.7 | – / – / 16.7 / 16.7 |
| Resize of a shape with text at baseline size | 2.2 / 1.5 / 16.7 / 16.7 | 2.2 / 1.5 / 16.7 / 16.7 |
| Resize of a member against an obstacle at baseline size | 1.4 / 0.3 / 16.7 / 16.7 | 1.4 / 0.3 / 16.7 / 16.7 |
| Free drag with every shadow at baseline size (new) | 0.9 / 0.4 / 16.7 / 16.7 | 1.0 / 0.4 / 16.7 / 16.7 |

Every case stays within the 8 ms p95 and the 10 % frame tolerance: the one filter is kept, and the
fallback ladder of design D6 (region, attributes, another technique) was not needed.

## To check by the owner

- **The light direction.** The brief asks for the Post-it's values and says "the light stays at the
  top left". The values put the light straight above (offset straight down); the reading kept is
  "the light does not move with the element". A top-left light is a horizontal offset in one
  constant of `shadow.ts` and one scenario.
- **The shadows switch.** The brief says "no setting, no per-element switch". The existing document
  setting `shadows` and its switch in the Display panel are kept (no new setting); removing them
  would change six specs, the file reader and the panel, which the brief does not list.
- **The table holds 45 rows**, the spec `shape-definitions` still says 44 (the robot avatar was
  added after the spec text); the tests read every row.
