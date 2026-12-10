# Design

## Context

Measured on 2026-12-10 in the runner's Chromium (`npm run test:e2e:linux`, Playwright's Linux image with DejaVu Sans, which `system-ui` resolves to on the Ubuntu runner) and on the Mac.

- `DomMeasure.used` lays the text out in a hidden `.rich-text` element (`line-height: 1.3`) and gives `usedOf` the client rectangles of its text nodes and the rectangle of the element. `usedOf` returns the widest line, and as height `block.bottom - top`, where `top` is the top of the first text rectangle. Its comment states the intent: "the block height is the height the fit reads at the same width, so the tight box finds the same font size again; the first line's top is the top of the block".
- That last clause holds only when a text rectangle starts at the top of its line box. With DejaVu Sans at 14 px the rectangle starts about one pixel lower (the half-leading of a font whose ascent plus descent is smaller than the line height), so `used.height` is about one pixel short of the block: one line 17.19 instead of 18.2, two lines 35.38 instead of 36.4, three 53.56 instead of 54.6. The Mac's system font has almost no half-leading, so the two agree there.
- The short height reaches the label of a connector (`TextLayout.label`, its field and its cut), the tight box of a shape without a text box (`TextLayout.used`, given to the core as the extent of the text), and through them the fit of a moved tight box (font 13 instead of 14) and the first drag of an aligned box (the letters move 0.3).
- Experiment (reverted): with `block.bottom - block.top` as the height, 8 of the 11 failing tests pass in Linux Chromium (connector-label ×5, export ×1, text-box ×2).
- The 3 others are tests that read the glyphs:
  - "A shape with no fill keeps its label" and "The shape style bar resets the text box of a free shape" check that the letters' centre is the shape's centre (350). The drawn line is centred exactly: the paragraph's line box spans 339.59 to 360.39 in a shape from 300 to 400, centre 349.99. But Chromium's rectangle of the DejaVu glyphs spans 339.59 to 358.59 (19 high in a 20.8 line): it starts at the top of the line box, so its centre is 349.09.
  - "A long label wraps at 200" checks that the letters stay within the field plus 0.5. The rectangle of a text node at a wrap holds the space that hangs past the line: measured, it ends at 202.72 of a 200-wide box on Linux and at 200.52 on the Mac, where it passed within its 0.5. The helper `letterBox` of the tests counts that space; the field, capped at 200 by `labelWidth`, is right.

No module that goes through the `HostAdapter` changes.

## Goals / Non-Goals

**Goals:**
- The height of a laid-out text is the height of its line boxes with any system font, so that the field of a connector label, the tight box and the fit agree on Linux and Windows as they do on the Mac.
- The eleven tests pass in the runner's Chromium and on the Mac, without a wider tolerance.

**Non-Goals:**
- Bundling a font or changing the default font stack (`system-ui`): the text keeps the look of each system.
- The width of a line that ends with a hanging space at a wrap, in the page: the field is capped at the maximum width already, and no test or user sees a difference.
- Re-recording the parity fixtures.

## Decisions

- **D1. `usedOf` measures from the top of the block.** The height becomes `block.bottom - block.top`, the height of the line boxes the element lays out, the same height `DomMeasure.height` gives the fit. `top` of the lines stays unused for the height; `width` and `left` are unchanged. Alternatives: subtracting a measured half-leading from the bottom (two corrections instead of one, and the field would still not equal the fit's height), or bundling a font with a known metric (a product change of the look, refused as a non-goal).
- **D2. The centring tests read the line box.** The two tests check the centre of the block of the drawn label (the rectangle of its paragraph), which is what the label's vertical centring places; the glyph rectangle of a font is not centred in its line box in Chromium. They keep their precision. Alternative: a tolerance of one pixel on the letters (hides a real off-centring of less than a pixel on the Mac).
- **D3. The letters helper skips spaces.** `letterBox` in `e2e/helpers/editor.ts` unions the rectangles of the runs of non-space characters of each text node (one range per run) instead of the whole node, so a space that hangs past a wrap is not a letter. Every test that reads letters (`lettersOf`, `textPoint`) keeps its meaning: the box of the visible letters. Alternative: widen that one test's tolerance to 3 pixels.

## Risks / Trade-offs

- [The used height grows by the half-leading on Linux and Windows] → that is the fix: the tight boxes and fields were one pixel short there; on the Mac the change is below a tenth of a pixel. Documents store no measured height for an auto box (computed, never stored), so no file changes.
- [`letterBox` is used by many tests] → the change only drops whitespace rectangles; the whole suite runs on the Mac and in CI before the merge.
- [The parity fixtures replay recorded measures] → the native replay is unchanged; `e2e/replay-fixtures.spec.ts` runs in Chromium before the merge.
