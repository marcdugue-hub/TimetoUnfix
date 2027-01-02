# 0086 — Shadow direction: the light comes from the top left

- **Date**: 2026-11-22
- **Status**: Accepted pending the owner's review (owner's decisions of 2026-11-22, issue #176)
- **Change**: `shadow-direction` (issue #176, UI batch 2026-11-22)
- **Supersedes** the point "The light direction" of decision 0071 (`image-shadow-rotation`).
- **Builds on** the one shadow of `shape-shadows` and its fixed direction on a turned element
  (decision 0071, design D3 of `image-shadow-rotation`).

## Context

`image-shadow-rotation` gave every element one fixed shadow with the Post-it's values: black at
15 %, blur 5, offset (0, 3) in document units, so the light came from straight above, while its
brief said "the light stays at the top left". Decision 0071 left the point to the owner. Several
scenario names kept by the former validator also said the opposite of their text ("A star casts
no shadow and does not rotate" for a star that casts the shadow).

## Decisions

1. **One constant, offset (4, 4).** `SHADOW` in `src/app/board/shadow.ts` becomes `dx 4`, `dy 4`;
   the blur (standard deviation 5) and the colour (black at 15 %) do not change. The board, the
   SVG export (which clones the filter) and the PNG read it. The shadow still does not turn with
   the element: the filtered group of a turned shape is turned back (`shadowTransforms`), so the
   horizontal offset is applied in board axes like the vertical one. A light angle and a distance
   were rejected: the owner gave the offset in document units, and `feDropShadow` takes `dx` and
   `dy`.
2. **The export box takes the larger offset.** `shadowExtent(shadow = SHADOW)` is
   `3σ + max(|dx|, |dy|)`, one distance on the four sides: 19 units instead of 18. A distance per
   side was rejected: a few units of margin cost nothing, and one distance keeps a turned shape
   safe.
3. **The filter region stays at -100 % / 300 %.** The visible shadow ends about 14 units beyond the
   body on the offset sides (at 2σ beyond the shifted edge the alpha is under one level of 255).
   The smallest bodies (the star at its minimum of 16, the badge and a free text line of 20.8)
   leave at least 16 units of region. A wider region was rejected: it enlarges the filter raster
   of every large shape for no visible gain. The visual check below found no cut.
4. **The picture of an image or a card casts the shadow in the PNG.** The PNG draws a picture from
   its blob URL with `drawImage` (the desktop policy refuses a `data:` image inside an SVG drawn as
   an image), outside the SVG filter, so no picture showed its shadow in a PNG since
   `image-shadow-rotation`. The new scenario "The PNG shows every shadow down and to the right"
   caught it. A picture layer now carries the shadow flag of its part, and the canvas draws its
   shadow from the same constant: `rgba(0, 0, 0, 0.15)`, offset `dx` and `dy` times the scale,
   blur `2σ` times the scale (a canvas blur of `2σ` is a Gaussian of deviation `σ`).
5. **The tests read the sides of the turned outline.** "6 pixels right of the middle of the right
   side of its outline box" is read, for a turned shape, on the side of its turned outline whose
   middle lies furthest right (and the one furthest left): the middle of the side of the axis-aligned
   box of a Post-it turned by 30 degrees is 17 units away from the paper, out of reach of any
   shadow. "Darker" is more than 2 levels darker, the rounding a symmetric shadow can show.

## The name audit

A script (design D6 of the change) compared every scenario title of the former specification with its
THEN and AND lines: the note "(the scenario keeps its name ...)", titles that claim an absence or a
position their THEN contradicts, and, as a second pass, a count in the title that the THEN
contradicts. It flagged 24 scenarios plus one from the count pass. 17 were renamed, plus the 2 of
the offset; 7 were kept because the title agrees with the THEN lines (`export` "A connector casts
no shadow in the file", `frames` "A frame casts no shadow", `shape-shadows` "A connector has no
shadow on the board", `image-import` "An image has no text", `unfix-cards` "A card has no text",
`presentation` "Present changes nothing in the document yet", `text-style` "The default is top").

| Spec | Old scenario | New scenario |
|---|---|---|
| `connectors` | A connector opens no text | Enter opens the empty label of a connector |
| `export` | The Export button is the last of the File group and opens the dialog | The Export button sits between Properties and Help and opens the dialog |
| `icon-toolbar` | The palette shows the five groups in order | The palette names its groups in order |
| `icon-toolbar` | The Display group is one button | The Display group holds the Presentation button and the settings button |
| `icon-toolbar` | The six switches are six different controls | Every switch of the panel is a different control |
| `investment-stars` | A star casts no shadow and does not rotate | A star casts the shadow and does not rotate |
| `lifecycle-badges` | A badge casts no shadow and does not rotate | A badge casts the shadow and does not rotate |
| `teaming-options` | A team stamp casts no shadow and does not rotate | A team stamp casts the shadow and does not rotate |
| `legend` | The legend casts no shadow | The legend casts the shadow under its card |
| `legend` | The exported legend has no shadow | The exported legend casts the shadow under its card |
| `shape-definitions` | The table holds 32 kinds | The table holds the shown and the hidden kinds |
| `shape-definitions` | The image has no text, no shadow and no rotation | The image has no text, casts the shadow and rotates |
| `shape-definitions` | The card has no text, no shadow and no rotation | The card has no text, casts the shadow and rotates |
| `shape-definitions` | Every definition casts the shadow | Every definition but the connector and the frame casts the shadow |
| `shape-definitions` | Only four definitions rotate | Only the Post-it, the free text, the image, the card and the free shapes rotate |
| `unfix-cards` | A card has no rotation handle and no shadow | A card has a rotation handle and casts the shadow |
| `unfix-shapes` | A Post-it created later stays behind a free text | A Post-it sent to the back goes behind a free text |
| `shape-shadows` | The shadow is black at 15 % and offset downwards | The shadow is black at 15 % and offset down and to the right |
| `shape-shadows` | The shadow of a turned Post-it falls downwards | The shadow of a turned Post-it falls down and to the right |

Each renamed scenario moves its requirement to a new name (REMOVED + ADDED, as the validator
requires), and the requirements that quote an old name are MODIFIED. The tests, describe blocks
and doc comments follow; no assertion changed in a rename. `image-import` and `stacking-order`,
named in the brief, hold no contradicting name (the image scenario is in `shape-definitions`, the
Post-it scenario in `unfix-shapes`). The requirement "The Display group is one button that
unfolds a panel of the behavior settings" in `icon-toolbar` keeps its stale name (quoted by six
specs, not asked by the brief): a follow-up for the owner.

## Fluidity

`TTUFX_PORT=5191 npx playwright test e2e/fluidity.spec.ts --project=chromium-fluidity --no-deps`,
three runs before and three after, medians in milliseconds (MacBook, Chromium of Playwright):

| Scenario | p95 move before | p95 move after | p95 draw before | p95 draw after | median frame before / after | idle frame before / after |
|---|---|---|---|---|---|---|
| free drag | 0.7 | 0.7 | 0.3 | 0.3 | 16.7 / 16.7 | 16.7 / 16.7 |
| drag against an obstacle | 4.3 | 4.4 | 0.3 | 0.3 | 16.7 / 16.7 | 16.7 / 16.7 |
| camera zoom | - | - | - | - | 16.7 / 16.7 | 16.7 / 16.7 |
| resize of a shape with text | 2.4 | 2.3 | 1.7 | 1.6 | 16.7 / 16.7 | 16.7 / 16.7 |
| resize of a member against an obstacle | 1.4 | 1.3 | 0.4 | 0.3 | 16.7 / 16.7 | 16.7 / 16.7 |
| **free drag with every shadow** | **1.2** | **1.0** | **0.5** | **0.4** | 16.7 / 16.7 | 16.7 / 16.7 |
| free drag with free shapes | 0.8 | 0.8 | 0.3 | 0.3 | 16.7 / 16.7 | 16.7 / 16.7 |
| drawing a shape | 0.5 | 0.4 | 0.2 | 0.2 | 16.7 / 16.7 | 16.7 / 16.7 |
| free drag with connectors | 1.4 | 1.3 | 0.6 | 0.6 | 16.7 / 16.7 | 16.7 / 16.7 |
| drawing a connector | 0.9 | 0.9 | 0.5 | 0.5 | 16.7 / 16.7 | 16.7 / 16.7 |
| dragging a shape across many frames | 0.8 | 0.8 | 0.3 | 0.3 | 16.7 / 16.7 | 16.7 / 16.7 |
| drawing a frame on many frames | 0.9 | 0.8 | 0.6 | 0.5 | 16.7 / 16.7 | 16.7 / 16.7 |
| dragging a shape with the panel open on many slides | 0.8 | 0.8 | 0.3 | 0.3 | 16.7 / 16.7 | 16.7 / 16.7 |

Every case passes the three runs before and the three after (13 passed, the lasso case skipped as
before): every p95 stays far under 8 ms and every median frame equals the idle interval. The
offset changes no cost: the filter region and the blur are the same.

## Visual check

At 100 % zoom, a Base with no fill holding a filled Turf with a Crew, an avatar in the Base, a
Post-it, an imported image, a Post-it turned by 30 degrees, a Maintenance star at its minimum size
of 16 and an Improvement star of 28 (2026-11-22, Chromium of Playwright, through a throwaway spec
on port 5191), then the same page exported as SVG and as PNG at x1 and x2:

- Every shadow falls down and to the right, on the board and in both files; the turned Post-it
  keeps the same direction as the upright one.
- No shadow is cut by the filter region: on the star of 16, the shadow fades from 223 to the board
  colour 242 within 14 units of the body (read on the PNG at x2, 2 units apart), before the edge of
  its region, 16 units away. The export box holds every shadow: the outer rows and columns of the
  PNG are the background (also checked by "The PNG shows every shadow down and to the right").
- Nothing hides a member: the Crew and the avatar are drawn over the shadows of the Turf and of
  the Base, and their own shadows fall on their container, to the right.
- The image casts its shadow in the PNG now (decision 4).

Seen during the check, outside this change: a turned image is drawn unturned in a PNG, stretched
into the box of its turned outline (the picture layer is drawn with `drawImage` into the bounding
box, `src/app/export/build.ts`); the SVG is right. Left as a follow-up.

## To check by the owner

- **The picture shadow in the PNG** (decision 4) is drawn by the canvas, not by the SVG filter:
  same constant, same look within the rounding of the two blurs.
- **A turned image in a PNG** is drawn unturned (see "Visual check"), a gap of the PNG export
  since images rotate; not fixed here.
- **The stale name** "The Display group is one button that unfolds a panel of the behavior
  settings" is left as it is (see the name audit).
