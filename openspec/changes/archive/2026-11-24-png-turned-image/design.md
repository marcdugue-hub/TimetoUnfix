# Design: png-turned-image

## Context

See proposal.md for the motivation. The PNG export (`src/app/export/build.ts`, `src/app/export/png.ts`) draws the drawing as layers in paint order: a run of shapes is the SVG file it would be, and a picture (an imported image, the picture of a card) is drawn by the canvas from its blob URL between two runs, because the policy of the desktop page lets an image load no `data:` address (design D4 of `export`). A picture layer holds `rect`, the box of the element as `exportParts` measures it (`src/app/board/scene.ts`): for a turned shape that box is the axis-aligned box of its turned outline. `rasterize` draws the picture with `drawImage` into that box, with no rotation, so a turned picture is drawn upright and stretched. The comment of `png.ts` still says "A picture is never turned", which is false since `image-shadow-rotation` (decision 0071): an image and a card rotate.

The board draws a shape in a group with `transform="translate(x y) rotate(angle)"` (`placement` in `scene.ts`): `(x, y)` is the origin of the shape, its top-left corner in its own frame, and the angle turns the frame about that origin; the centre of the shape is `centerOf` of `src/app/board/rotation.ts`. The picture of an image fills its box (`drawImage` of `image-layer.ts`, `preserveAspectRatio="none"`); the picture of a card fills the top of its box, above the banner strip. The SVG run of a card in a PNG already draws its banner turned (the run is the group of the board, picture removed), so only the picture layer is wrong.

The canvas shadow (`castShadow` in `png.ts`, decision 0086 point 4) gives the offset and the blur in pixels. By the HTML canvas specification, `shadowOffsetX`, `shadowOffsetY` and `shadowBlur` are not affected by the current transformation matrix: a shadow cast under a rotation keeps its offset in the axes of the canvas.

## Goals / Non-Goals

**Goals:**
- The picture layer of a PNG is drawn turned about the centre of its shape, at its own size, at every scale (x1, x2, x4).
- Its shadow keeps the offset (4, 4) in the axes of the page.
- The draw of an unturned picture (angle 0) is the same call as today, so its pixels are the same.

**Non-Goals:**
- No change to the SVG or the PDF export, to the box of the export, to the dialog, to the size limits.
- No change to how a card banner is drawn (it is in the SVG run).
- No PNG of the presentation slides (see D6).

## Decisions

### D1. The picture layer carries the frame of the shape, not the box of its outline

A picture layer becomes `{ type: 'picture'; url; rect; angle; shadow }` where `rect` is the picture in the frame of the shape before the turn, in document units, placed so that its turn is about the origin of the shape: `rect.x, rect.y` is the origin `(x, y)` of the shape, `rect.w` its width and `rect.h` the height of the picture (the whole height for an image, the height of the picture above the strip for a card, read from the `height` attribute of `image[data-part="picture"]` as today), and `angle` is the angle the board draws the shape with (0 for a kind that does not rotate). `ExportPart` gains the two things the layer needs and that the drawn group already knows: `origin: { x, y }` and `angle` (the `angleOf` that `exportParts` already computes). For an unturned shape, the origin is the top-left corner of its box and `rect` is exactly the rectangle drawn today (the box of the image, or the top `share` of the box of a card), so D3 can keep the same call.

*Alternative:* parse the `transform` attribute of the copied group. Rejected: the scene already holds the shape and its angle; parsing a string it wrote is fragile.

*Alternative:* keep `rect` as the outline box and add the angle only. Rejected: the unturned size of the picture cannot be recovered from the outline box without the angle and the ratio, and the card's share of the height would be computed on the wrong box.

### D2. The canvas turns about the same point as the SVG

For a layer with an angle other than 0, `rasterize` does: `save`; cast the shadow if any (D4); `translate((rect.x - box.x) * sx, (rect.y - box.y) * sy)`; `scale(sx, sy)`; `rotate(angle in radians)`; `drawImage(image, 0, 0, rect.w, rect.h)`; `restore`. This is the transform of the SVG group (`translate(x y) rotate(angle)`) followed by the scale of the file, exactly as the SVG runs are drawn into the canvas (`drawImage` of the whole SVG into `size.w` by `size.h`, the same non-uniform `sx`, `sy` applied outside the rotation). The picture keeps its own size and ratio. The owner's wording ("translate to the centre, rotate, draw the picture at its own size centred on the origin") is the same transform written about the centre; turning about the origin of the frame is chosen because it is the form the SVG uses, so the two cannot drift, and it handles the card, whose picture is not centred on the shape, with no extra offset.

### D3. An unturned picture keeps the exact call of today

For `angle === 0` the branch draws `drawImage(image, (rect.x - box.x) * sx, (rect.y - box.y) * sy, rect.w * sx, rect.h * sy)`, the call of today with the same numbers (D1), and no `translate`, `scale` or `rotate`. A transform of identity could round differently in the rasterizer at the edges; keeping the call guarantees the pixels of an unturned image or card do not change ("An unturned image is drawn as before", "An unturned card is drawn as before").

### D4. The shadow is set before the transform, and the canvas keeps its offset in page axes

`castShadow` stays as it is and is called before `translate`, `scale` and `rotate`. The offsets and the blur of a canvas shadow are in canvas pixels and are not transformed by the current matrix (HTML canvas specification), so the shadow of a turned picture falls 4 units right and 4 units down whatever the angle, as `shape-shadows` asks, and its blur stays `2σ` in pixels at the scale of the file. No second pass is needed. "The shadow of a turned picture falls down and to the right" checks it with an image turned by 180 degrees, where a turned offset would fall up and to the left.

*Alternative:* draw the shadow in a separate pass (an offscreen canvas of the turned picture, drawn back with the shadow). Rejected: more code for the same pixels, given the property above.

### D5. The box and the clip are unchanged

`exportParts` keeps measuring the box of a part from its turned outline, and the box of the export adds the shadow extent and the margin (`rotation`, "The box of the export follows the turned outline"; decision 0086). Only the picture layer changes. A Frame export is cut by the canvas, whose size is the frame, as today.

### D6. Every PNG path goes through the one rasterization; there is no PNG of the presentation

The PNG of the Scopes Whole drawing, Selection and Frame, and every file of an export of all pages, are built by `snapshotExport` then `buildFromSnapshot` then `rasterize` (`gateway.ts`). Fixing the layer and the draw fixes them all; one scenario per path checks it. The brief names "the PNG images of the presentation slides": the product has none. The presentation is exported as a PDF (`presentation`, "The sequence gives the pages of the PDF of the presentation"), printed from the SVG of each slide, which already draws a turned picture turned; the slides shown in presentation mode are the board itself. Choice (simplest reading of the brief, nobody to ask during the run): no scenario for a presentation PNG, and the frame scenario stands for the slides, as a slide is a frame.

### D7. Cards rotate: the brief's "cards do not rotate" is read against the current specs

The brief says that a card picture is drawn as today because "cards do not rotate". Since `image-shadow-rotation` and decision 0086 a card rotates like an image (`rotation`, "An image and a card turn like a note"; `unfix-cards`, "A card has a rotation handle and casts the shadow"). The owner's first decision ("a turned image is drawn exactly as on the board and in the SVG export") applies to a turned card as well; an unturned card is drawn as today. So the change covers a turned card ("A turned card is drawn turned in a PNG") and guards an unturned one ("An unturned card is drawn as before"). Choice recorded here and in the decision record, for the owner's review.

### D8. The scale x3 of the brief is x4

The brief asks for every scale "x1, x2, x3"; the dialog offers x1, x2 and x4 (`export`, "The Export dialog offers the format, the scale, the background and the grid"). D2 has no scale-dependent branch; the scenarios read x1 and x2, the two scales whose pixels are cheapest to read.

### D9. Pixel probes, not a screenshot of the board

The brief allows either a comparison with a board screenshot within a tolerance or probes at known points. Probes are chosen: each scenario reads a few pixels whose expected color is exact (a picture made of flat red and blue halves, the board color `#f2f2f2`, shadows off where the shadow would blur the reading), so the tests do not depend on the camera, the zoom, the device pixel ratio or the anti-aliasing of the board. Each turned scenario reads a pixel that the upright, stretched drawing colors differently (a corner of the box of the outline, or the half of the picture on the wrong side), so it fails before the fix for the right reason. The pictures are built by `pngOf` of `e2e/helpers/images.ts` (extended, in a test commit, to draw two halves if needed) and the documents are seeded as in the other export tests; the PNG is decoded by `decodePng` of `e2e/helpers/export.ts`.

The regression scenarios ("An unturned image is drawn as before", "An unturned card is drawn as before") pass before the change: they are committed with `Red: n/a (regression test of behavior that already holds)`, as the TDD protocol allows. A golden PNG file was rejected: the rasterization of a shadow and of a banner text may differ by a level between macOS and the Linux CI.

### D10. No shell part

Nothing goes through the HostAdapter that did not already: the PNG bytes are built in the page and given to `saveExport` and `saveExports` as today. No preload, IPC or Electron change; the change is not touchy for the desktop (the desktop smoke "The PNG reads back from the canvas on the desktop" still covers the canvas policy).

## Risks / Trade-offs

- [A `drawImage` under a rotation is resampled, so the edges of a turned picture are anti-aliased differently from the SVG `<image>` of the board] → The probes stay 6 units away from every edge, and the owner's visual check compares the PNG with the board.
- [Non-uniform `sx`, `sy` (the size is rounded up to a whole pixel) skew a turned picture by less than a pixel] → The SVG runs are drawn with the same scale, so the picture and the rest of the drawing agree; the skew is below one pixel.
- [A future change of `placement` (for example a turn about the centre) would leave the PNG behind] → D1 reads the origin and the angle from the same shape data the scene draws with, and the 30 and 90 degree scenarios would fail.
- [The probe of a card picture reads the official card art, whose colors are not chosen by the test] → The probes read the middle of the sides of the picture, which is opaque art in every card, and only assert "not the board color".

## Migration Plan

None: no file format change, no setting. Rollback is reverting the commits.
