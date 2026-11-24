# Proposal: png-turned-image

## Why

A turned image is drawn **unturned** in a PNG export, stretched into the axis-aligned box of its turned outline, while the board, the SVG export and the PDF draw it turned. The PNG draws each picture layer (an imported image, the picture of a card) with the canvas from its blob URL into the bounding box of the element, outside the SVG, and never applies the angle of the element (decision 0086, "Visual check" and "To check by the owner"; issue #211). Since `image-shadow-rotation` an image and a card rotate (`rotation`, "An image and a card turn like a note"), so every PNG of a document that holds a turned picture is wrong.

## What Changes

- The PNG draws the picture of a turned image or card as the board and the SVG export draw it: the same angle about the same centre, the same size (not stretched into the box of the turned outline), the same place, at every scale of the dialog.
- Its shadow stays down and to the right, 4 units each way, whatever the angle (`shape-shadows`, "The shadow keeps its direction when the element turns"): the offset of the canvas shadow is not turned with the picture.
- Every PNG path is covered, as they share one rasterization: the PNG of the whole drawing, of a selection, of a frame and of all pages. (There is no PNG of the presentation slides in the product: the presentation is exported as a PDF, drawn from the SVG, which is already right. See design D6.)
- An unturned image and an unturned card are drawn exactly as today.
- The box of the export already holds the turned outline and its shadow (`rotation`, "The box of the export follows the turned outline"): a turned picture at the edge of the box is not cut. No change of the box.
- No change to the SVG or the PDF export, the dialog, the document format, the history or the shell.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `export`: a new requirement, "A turned picture is drawn turned in a PNG", with the scenarios of the brief (30 and 90 degrees, the ratio kept, the shadow down and to the right, the edge of the box, a turned card, the Frame and Selection scopes, all pages, the unturned image and card unchanged).

## Impact

- Code: `src/app/export/png.ts` (the draw of a picture layer applies the turn), `src/app/export/build.ts` (a picture layer carries the unturned rectangle of the picture, the angle and the centre of the turn), `src/app/board/scene.ts` (`exportParts` gives what a picture layer needs: the box and the angle of the shape).
- Tests: Playwright pixel tests in `e2e/` (decoded PNG, the `e2e/helpers/export.ts` and `e2e/helpers/images.ts` helpers).
- No dependency, no format change, no HostAdapter change, no Rust change.
- Decision record `docs/decisions/NNNN-png-turned-image.md` (next free number at apply time).
