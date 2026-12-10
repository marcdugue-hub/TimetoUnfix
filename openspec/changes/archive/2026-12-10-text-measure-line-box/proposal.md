# Proposal

## Why

Eleven end-to-end tests fail on the Ubuntu runner since the CI came back (change `ci-online`): the text of a label is measured and drawn one pixel off when the system font has a half-leading, as DejaVu Sans on Linux has and Segoe UI on Windows likely has, while the Mac's system font has almost none. The online product is used from Windows and Linux browsers too, where participants see the label of a connector one pixel short, a tight text box that changes its font size when it is moved, and a middle-aligned text that jumps on its first drag.

## What Changes

- **The used rectangle of a text is measured from the top of its block, not from the top of the letters of its first line** (`usedOf`, `src/app/text/measure.ts`). The height of a laid-out text then counts the leading above its first line as it already counts the leading below its last one, and equals the height the fit reads at the same width (design D3 of `text-box-autofit`), whatever the font. The label of a connector is as high as its lines (one line of 14 at 1.3 is 18.2), and a tight box finds the same font size again when it is moved. On the Mac nothing visible changes (the leading of its font is close to zero).
- Two tests that check the centring of a label read where the glyphs of DejaVu Sans start, which Chromium puts at the top of the line box while the line itself is centred exactly: they check the centre of the line box, which is what the label's centring places.
- One test that checks that the letters of a wrapped connector label stay in its field counted the space that hangs past the wrap: the letters helper of the tests counts the letters, not the spaces.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None: the specs already describe the intended behavior (`text-box`, "A shape without a text box hugs its text": the text measured as its kind lays it out; the field of a connector label as high as its lines). This change makes the page meet them with any system font. The change sets `skip_specs: true`.

## Impact

- `src/app/text/measure.ts` (`usedOf`) and its unit tests `src/app/text/measure.test.ts`.
- Tests: `e2e/helpers/editor.ts` (`letterBox`), `e2e/shape-style.spec.ts` ("A shape with no fill keeps its label"), `e2e/text-box.spec.ts` ("The shape style bar resets the text box of a free shape").
- The parity fixtures (`crates/board-core/tests/fixtures/`) record the heights the page measured as data, so the native replay is unchanged; the Chromium replay re-measures and is checked.
- No change to the core, the document format or the shell.
