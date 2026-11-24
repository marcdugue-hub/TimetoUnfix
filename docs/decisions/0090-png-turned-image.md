# 0090 — A turned picture is drawn turned in a PNG

- **Date**: 2026-11-24
- **Status**: Accepted pending the owner's review (owner's decisions of 2026-11-23, issue #211)
- **Change**: `png-turned-image` (issue #211, UI batch 2026-11-22)
- **Builds on** the picture layers of the PNG (`export`, design D4), the rotation of an image and a
  card (`image-shadow-rotation`, decision 0071) and the canvas shadow of a picture (decision 0086).

## Context

The PNG draws the picture of an imported image or of a card from its blob URL with the canvas,
between two SVG runs, because the policy of the desktop page lets an image load no `data:` address.
That draw put the picture into the axis-aligned box of the element, which for a turned element is
the box of its turned outline: a turned image came out upright and stretched, while the board, the
SVG and the PDF drew it turned. Found during the visual check of `shadow-direction` (decision 0086).

## Decisions

1. **A picture layer carries the frame of its shape.** `ExportPart` gains the origin of the shape
   and the angle its group is drawn with (the angle of a kind that rotates, else 0). A picture
   layer holds `rect` = the origin, the width and the height of the picture element (the whole box
   for an image, the top above the strip for a card) and `angle`. Rejected: parsing the
   `transform` of the copied group (fragile), keeping the outline box plus an angle (the size of
   the picture cannot be recovered from it).
2. **The canvas turns about the same point as the SVG.** For an angle other than 0: translate to
   the origin in the pixels of the file, scale by the scale of the file, rotate, draw the picture at
   `(0, 0)` at its own size. It is the transform of the SVG group (`translate(x y) rotate(angle)`)
   under the scale the SVG runs are drawn with, so the two cannot drift, and the picture of a card,
   which is not centred on the card, needs no extra offset. The owner's wording (translate to the
   centre, rotate, draw centred) is the same transform written about the centre.
3. **An unturned picture keeps the exact call of before.** The angle 0 draws with the same single
   `drawImage` call and the same numbers, so an unturned image or card is pixel-identical.
4. **The shadow is set before the transform.** The offsets and the blur of a canvas shadow are in
   canvas pixels and are not transformed by the current matrix, so the shadow of a turned picture
   falls 4 units right and 4 units down whatever the angle (`shape-shadows`). No second pass.
5. **The box and the clip are unchanged.** The box of the export already holds the turned outline
   and the shadow extent; a Frame export is cut by its frame, as before.
6. **Every PNG path shares the one rasterization.** The Whole drawing, Selection and Frame scopes
   and each file of all pages go through `snapshotExport`, `buildFromSnapshot` and `rasterize`; one
   scenario per path checks it.
7. **Pixel probes, not a board screenshot.** Each scenario reads pixels of exact expected colours
   (a picture with a red and a blue half, the board color), chosen where the upright, stretched
   draw colours them differently, so the tests do not depend on the camera or the anti-aliasing of
   the board. The two unturned scenarios were regression guards, seen failing against a
   deliberately broken local draw.

## Choices made without the owner

- **No presentation PNG (D6 of the design).** The brief names "the PNG images of the presentation
  slides": the product has none. The presentation is exported as a PDF printed from the SVG of each
  slide, already right, and the presentation mode shows the board itself. The Frame scenario stands
  for a slide.
- **Cards rotate (D7).** The brief says a card picture is unchanged because "cards do not rotate";
  since decision 0071 a card rotates like an image. A turned card is drawn turned (scenario "A
  turned card is drawn turned in a PNG"); an unturned card is drawn exactly as before.
- **x4, not x3 (D8).** The dialog offers x1, x2 and x4; the transform has no branch per scale, and
  the scenarios read x1 and x2.

## To check by the owner

Put an image and a card on a page, turn both by 30 degrees, export the page as a PNG at x1 and x2
with the shadows on, and open the files beside the board: the pictures are turned like on the board,
not stretched, and their shadows fall down and to the right.
