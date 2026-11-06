# 0065 — The vertical alignment of a label: top, middle or bottom of its text frame

- **Date**: 2026-11-06
- **Status**: Accepted pending the owner's review of the look of the icons and of the Base text
- **Change**: `text-vertical-align` (issue #134, UI batch 2026-11-05)
- **Builds on** 0034 (the tight box of an auto label), the `text-style` change (a shape field with
  one command and one undo step, like the font) and 0013 (the measure is data of the recorded
  inputs). Supersedes nothing.

## Context

The label of a Base, a Turf, a Crew and a Forum was always anchored at the top of the default text
area of its kind (V4, `shape-icons`). The owner wants to choose, while typing, whether the text sits
at the top, in the middle or at the bottom of the shape, for the shapes with a fixed box; a
Post-it and a free text, whose height follows their text, have no use for it.

## Decisions

1. **A value, an optional field, an opt-in on the definition (D1, D2).** `board-model` gets
   `VerticalAlign { Top, Middle, Bottom }`; `Shape.vertical_align` is written as `verticalAlign` only
   when it differs from the default of the kind, so a document with no choice is written as before
   and the format version stays 1. `TextSpec.vertical_align: Option<VerticalAlign>` says whether a
   kind offers the choice and its default: every row built with the `label(...)` helper (the four
   Bases, the four Turf types and the old Turf kind, the seven Crews, the ten Forums) says
   `Some(Top)`; the Post-it, the free text, the names of avatars and the name below a marker say
   nothing. A new kind only has to say `Some(...)` in its row. A word that is not one of the three is
   ignored when read (the set is closed, unlike the font key) and is not written back.
2. **The frame and the place of the block (D3).** The block of lines, with the padding of the
   kind, is placed in the text box when the shape carries one and in the default area otherwise:
   `verticalOffset(align, H, h)` is 0 for top, `(H - h) / 2` for middle, `H - h` for bottom, and 0
   when the block is as tall as the frame, so a cut text is cut at the bottom as before. The fit does
   not depend on the alignment. `h` is the height of the block as the fit measures it (the line
   boxes), not the height of the letters: the leading above the first line and below the last one
   is then symmetrical and a middle choice measures equal spaces to within a unit.
3. **The tight box follows the text (D4).** `textbox::auto` keeps its width, height and horizontal
   anchor and moves `y`: the top of the area, the middle of the area less half the box, the bottom
   of the area less the box. The measured rectangle of the letters does not depend on the
   alignment, so the extent is not refreshed when the field changes (the task list planned it; the
   shape is marked changed and the outline is recomputed). The box is still never stored and its
   refresh is no undo step. The first drag stores the tight box as it is drawn.
4. **One command, one step (D5).** `Input::SetVerticalAlign { value }` acts on the only selected
   shape, like `SetFont` (the design planned an id; the selection is what the toolbar of an open
   text has, and the other style commands do not name one). It is refused with no step for a kind
   that offers none, a marker, another selection, a gesture in progress, and the value the shape
   already has; accepted while a text is open; the default removes the field. The undo rule of the
   font applies without difference.
5. **One placement, three places (D4, D8).** `src/app/text/valign.ts` (types only) is the only
   place that knows the formula; the scene moves the top padding of the label (`paddingTop` of
   `TextLayout`), the editor overlay does the same while typing, and the export (`export/text.ts`)
   uses the same function, so the board, the editor and the files agree.
6. **The control (D6).** Three icon-only buttons in the formatting row, after left, center and
   right and a divider, in a group `role="group"` named by `text.valign`, each with `aria-pressed`
   for the effective value, a tooltip and an accessible name from the dictionaries. The gateway
   puts the effective value in the toolbar session, absent for a plain name, a marker, a Post-it, a
   free text and the description of the document. No shortcut is added, so the change is not
   touchy.
7. **Pictograms (D7).** `ui-text-valign-top`, `-middle` and `-bottom` are the Lucide
   `align-vertical-justify-start`, `-center` and `-end` (0.563.0, ISC), copied from a local
   `lucide-react` install; rows in `assets/pictos/README.md`, a mention in `assets/README.md`.
8. **Copy and exports (D8).** The field is part of the cloned `Shape`, so duplicate, copy and
   paste carry it with no new code (the tests are guards). The SVG export lays the label out with the
   same placement.
9. **No shell part (D9).** No `HostAdapter` function, IPC channel, menu entry or packaging change.

## Consequences and points to check

- A Base draws its label in the band under its top (`insets(50, 100, 280, 100)`); `bottom` puts the
  text at the bottom of that band, not at the bottom of the circle. Moving or enlarging the text box
  and aligning inside it is the way to go lower.
- Opening an empty label the first time writes the centre marker of its kind (a step of the text,
  unchanged); what the toolbar adds is no step. The scenario "Showing the toolbar is no step" is
  tested on a label that has been opened before.
- **To check by the owner**: the look of the three icons, the English and French tooltips, and the
  place of the Base text at the bottom.
