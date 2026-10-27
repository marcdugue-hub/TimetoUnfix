# 0034 — The box of a label that the user never moved hugs its text

- **Date**: 2026-10-27
- **Status**: Accepted pending the owner's review of the chosen values
- **Change**: `text-box-autofit` (issue #71, eighth change of the UI batch 2026-10-26)
- **Builds on** 0013 (the text measure is data of the recorded inputs, the fit is in the view), 0015
  (the extent of an avatar name is the hit area of its name) and the `text-box` change (the optional
  `textBox` field, its gestures and its reset button). Supersedes nothing.

## Context

Since `text-box`, a shape that carries no `textBox` resolved its box to the whole default text area
of its kind. That area is what the scene lays the label out in, what the overlay edits over, and what
the box outline, its eight handles and the click on the text used: to place a label the user first
had to shrink a box as large as the area. The owner wants a box that hugs the text from the start,
while a box the user has placed keeps behaving exactly as `text-box` says.

## Decisions

1. **Two modes, one optional field.** A shape that carries no `textBox` is in the **auto mode**: its
   box is computed from its text, never stored, never an undo step, and absent from `document.json`.
   The first move or resize of that box stores the four numbers of the tight box it shows, and the
   box becomes **manual**: it stops following the text. The reset button removes the field and gives
   the auto mode back. Nothing new is written in the model, the codec or the shell, and the format
   version stays 1.
2. **The tight box is `textbox::auto(shape, measured)`.** The letters plus twice the padding of the
   kind on each side, at least the minimum of `text-box` (24 wide, one line of the smallest font),
   never larger than the default area; `y` is the top of the area; `x` is the left edge of the area
   for a left-aligned text and the centre of the area for a centred one, which is also the field
   under the disc of an avatar. A Post-it, a free text, an empty text and a manual box give none.
3. **The anchor follows the alignment of the text, not the default of the kind.** A paragraph
   carries its own alignment (`::center::`, written by the editor), and a line with no marker is
   left. The box is anchored left as soon as one paragraph starts at the content left, and centred
   when every paragraph is centred. A plain text (the name of an avatar) carries no marker and takes
   the alignment of its kind. Reading the paragraphs keeps the letters inside the box in the two
   cases a kind alone gets wrong — the label a user centred in a horizontal bar, and one returned to
   the left in a centred kind — and it still gives the brief's anchor for every text the editor
   writes. The core reads it from the stored string with `richtext::read`: no new field crosses the
   boundary. A text mixing both alignments is anchored left, which keeps the lines that start at the
   content left in place; the centred ones keep their own place because the inner width of the box
   is the widest line.
4. **The text is laid out in the default area and the box replaces it, so nothing moves.** The page
   keeps laying an auto label out exactly as today and the tight box reproduces that layout: its
   inner width is the widest line, where every line of that layout fits and where the next word still
   does not; its inner height is the block height the fit read at that size; its position is where
   the text starts in the area. The drawn font size, the line breaks and every letter stay put when
   the box tightens, which is why the first gesture moves nothing.
5. **The measure is `Input::TextExtent`, as data (0013).** The page reports the rectangle the letters
   take when laid out in the default area at the fitted size — the union of the line rects of the
   text nodes (a centred line does not start at the content left, so the width is the union's, not
   the distance to the content left) and the height of the block, which is exactly what the fit
   compares. The core keeps it as transient state beside the extent it already kept for an avatar
   name and computes the box from it. No callback, no layout in the core, and a recorded session
   replays with no browser: a log recorded before this change simply holds no extent for a label and
   falls back to the default area, which is not part of the document.
6. **The extent of a label is asked only while it is the only selected shape.** The tight box is
   needed for the outline, the handles, the hit test and the seed of the first gesture, and all four
   exist only for that shape; the drawing of an auto label does not depend on the measure. A name is
   still measured always, because the extent is its hit area. The key gains the width and the height
   of the shape (a resize fits the label again) and the extent is dropped when the text, the font,
   the size or the box changes; `settle_extents` also looks at the only selected shape, so a shape
   that becomes alone is measured without changing.
7. **The delta carries the box, not a boolean.** `Delta.text_box` becomes
   `Option<TextBoxView> { id, x, y, w, h }` in document units from the origin of the shape, present
   when today's boolean was true. The scene draws the outline and the eight handles from it, keeps
   `data-testid="text-box"` and `data-x/y/w/h`, and includes the numbers in its signature so a box
   that follows its text is redrawn.
8. **The handles of a text box are hit within 4 screen pixels.** A box may be one line high (10.4
   units, 5.2 from its middle to an edge), and a 6-pixel zone around the top and bottom handles
   covered the whole middle: the name of an avatar could not be moved by pressing it. 4 pixels is the
   size of the handle drawn for it and the distance at which a press becomes a drag, so the middle of
   a one-line box moves it and the handles still resize it. The shape handles keep their 6 pixels.
9. **Nothing in the document, the file, the clipboard or the shell.** An auto box writes no field, so
   an older file opens in the auto mode and a document with no text box is byte for byte what the
   previous version wrote; a manual box travels as before. A copy carries the field as a whole, so an
   auto copy hugs its own text where it is pasted. No `HostAdapter` call, no IPC, no menu, no
   packaging change. No parity fixture stores a `textBox`, and the auto box is never stored, so no
   fixture changed and none was regenerated.
10. **The old tests are rewritten, not relaxed.** The Playwright scenarios that assumed the box fills
    the area now press the letters of the label (a new `textPoint` helper, computed from the drawn
    text) instead of a point of the area, and the two scenarios that narrowed the full-area box by 40
    units seed a box with room to give, because a tight box stops at its minimum. Every manual-box
    scenario of `text-box` still passes unchanged.

## Consequences

- A click on the empty part of a label's area no longer selects the box: it selects the shape, which
  is the visible change the owner asked for.
- The tight box depends on the fonts of the machine, like the fit: the tests assert relations (the
  box inside the area, the letters inside the box, the drawn size of the area), never a pixel width.
- A box the user places is unaffected: it keeps its numbers, its bounds and its reset button.
- A text whose paragraphs mix alignments is anchored on the left, which keeps every line where the
  default area drew it; only the offset of the box itself differs from a per-line choice nobody can
  see.
