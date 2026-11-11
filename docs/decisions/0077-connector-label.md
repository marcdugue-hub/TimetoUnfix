# 0077 — Connectors: the label on the line

- **Date**: 2026-11-11
- **Status**: Accepted pending the owner's review (owner's brief of issue #146); see "To check by the owner"
- **Change**: `connector-label` (issue #146, UI batch 2026-11-05)
- **Builds on** the connectors of `connectors-model` (decision 0074), `connectors-draw` (decision
  0075) and `connector-style` (decision 0076: the curve and the final route functions), the rich text
  of `rich-post-it` and the measures as data of decision 0013.

## Context

A connector said that two elements are related, not how. The owner decided on 2026-11-04 how a
connector carries a text: one label, captive to its line, horizontal, wrapped at 200, with the line
cut behind it. Connectors stay a free annotation layer outside the unFIX norm (V9,
`unfix/02-lire-le-schema.md`).

## Decisions

1. **The model.** The `connector` row gains a text part (`TextPlacement::OnLine { max_width: 200 }`,
   a fixed font 14, line height 1.3, centred, `#000000`, `short_toolbar`, no vertical alignment);
   the page and the rules read the row, never the key. The text and its colour are the `text` and
   `textColor` of the shape; the place is an optional `labelAt` of the `connector` field, a fraction
   of the length of the route, written only when the connector carries a label and it is not 0.5,
   read leniently (not a number: 0.5; clamped to `[0, 1]`). The format version stays 2.
2. **The geometry.** Two pure functions of `connectors.rs` over `line_points` (the curve read
   through its 64-step flattening): `point_at` (the point at a fraction of the length) and
   `fraction_of` (the fraction of the nearest point, the start winning a tie; a route of no length
   gives its point and 0.5). The binding `connector_label_point` gives the page the same point.
3. **The field.** The page measures the label (`TextExtent`) laid out at 14 in the width 200, as
   wide as its widest line and as high as its lines; the core asks for it once per text and font,
   never because the route moved. The field is that extent centred on the point; the core hits a
   connector on its line band or its field, and a press on the field is a click on the connector.
   A connector carries no text box.
4. **Opening and emptying.** The double click and Enter open the label (any kind with a text part
   opens). The editor is centred on the point, horizontal, `max-content` up to 200 at the zoom of
   the board. A text with no letter (an emptied centred paragraph reads `::center::`) stores no
   text and forgets `labelAt`, in the same entry; an empty session adds no step.
5. **The slide.** `Gesture::SlideLabel`: past 4 screen pixels the label takes the fraction of the
   nearest point to the centre at the press moved by the pointer offset; magnet, guides, Shift and
   Alt have no effect; an unselected connector becomes the selection, a larger one is kept; one
   history entry at the release (none when the fraction is unchanged), Escape gives the fraction
   back with no step. The delta reports a running gesture: the style bar and the end handles hide.
6. **The drawing and the cut.** The label is a `foreignObject` the size of the field, laid out in
   the width 200 and shifted by the start of its widest line, so that it breaks and sits where it
   was measured. The line and the heads are masked by a `<mask>` of the group of the connector
   (white over the route and the reach of its heads, black over the field grown by 4), never a
   filled rectangle; while the label is open the cut follows the box of the editor. The end handles
   hide while a text is open and while a gesture runs.
7. **The toolbar.** The short toolbar: the text colour (no font sub-menu), bold, italic, underline
   and the three alignments; the formatting row lists its controls from `formattingControls`. The
   editor keeps its extensions and key handling (the shortcuts of headings, bullets and links still
   work in a label), so the change is not touchy and the desktop smoke is skipped. The toolbar is
   anchored to the field of the open editor.
8. **Copy, file, export.** The clipboard and the codec carry the fields whole. The export copies the
   group, mask and `foreignObject` included; the export part of a connector is measured by its route
   and carries the field apart, so that the box holds the field plus 32; the SVG text of the PNG
   follows the shift of the label.

## To check by the owner

- The font size 14 and the colour `#000000` of a label, and no font menu in its toolbar.
- The shortcuts of headings, bullets and links that still work in a label although its toolbar
  hides them (design D9).
- The end handles hidden during every running gesture, not only during the slide of a label.
