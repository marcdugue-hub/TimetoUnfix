# 0088 — Document colors: six slots of a document that elements follow

- **Date**: 2026-11-23
- **Status**: Accepted pending the owner's review (owner's decisions of 2026-11-22, issue #193)
- **Change**: `document-colors` (issue #193, UI batch 2026-11-22)
- **Builds on** the shared palette of `colors-palette`, the Properties dialog of
  `document-properties` and the page-aware history of `pages-model`.

## Context

A workshop board often repeats the colours of a client or a programme on texts, discs, outlines,
connectors and fills. Changing one of them meant repainting every element by hand, on every page.
The owner asked for six colours of the document, set in its properties, that the elements follow.

## Decisions

1. **The model (design D1).** `Document.document_colors` holds the filled slots only
   (`documentColors`: `slot` 1 to 6, `hex` `#rrggbb` in lower case, optional `name`), skipped when
   empty and written in slot order; `Shape.color_refs` holds one slot per colour field
   (`colorRefs`: `textColor`, `iconFill`, `stroke`, `fill`), skipped when empty. Both are read
   leniently (bad, out-of-range and repeated entries dropped, upper case lowered). The colour
   fields keep the hex: they stay the truth for drawing, the exports and older readers. The format
   version does not change. The codec writes `documentColors` in its own `FileDocument`, before the
   stack marker.
2. **The setters carry a slot (D2).** `SetIconFill`, `SetTextColor`, `SetShapeStyle` (stroke and
   fill) and `SetConnectorStyle` (stroke) take an optional `slot`: the core reads the hex from the
   slot of the document (the colour the page sends is ignored), keeps it even when it equals the
   default of the field, and records the reference; an empty slot changes nothing. A choice
   without a slot removes the reference of that field, `SetFill` (Base fill, Post-it colour)
   included. The new members default to none, so the recorded fixtures replay unchanged.
3. **One input applies the slots (D3).** `SetDocumentColors` cleans the list, adds no step for an
   unchanged list, and otherwise records one entry: `Op::DocumentColors` and one `Op::PageShape`
   per shape of every page whose field follows a changed slot (the new hex) or an emptied slot (the
   reference dropped, the colour kept). `Op::PageShape` is applied to the page it names, current or
   parked; an entry that holds `Op::DocumentColors` belongs to no page, so its undo and redo switch
   no page.
4. **Only the colours of the dialog are an undo step (D4).** Title, author, description, language
   and frame ratio keep their non-step rule; an undo after an Apply that changed both reverts the
   colours only. Flagged for the owner.
5. **Invalid hex (D5).** Marked `aria-invalid` with its message when the field is left; the swatch
   keeps the last valid colour; Apply still closes the dialog and keeps, for that slot, what it held
   at opening.
6. **The chooser is a native `<input type="color">` (D6).** No HostAdapter, IPC or preload change.
7. **The picker row (D7).** `ColorPalette` shows the filled slots after its other rows, behind the
   thin line, as a group named "Document colors" with no visible word; a swatch is
   `doc-color-<slot>`, named by its slot name or its hex. A referenced field presses its document
   swatch only. The Post-it colours and the Base fills are other components: no row by
   construction. The gateway publishes the slots in the UI state (the same array while unchanged).
8. **Paste and open (D8, D9).** A pasted, duplicated or Alt-dragged shape keeps a reference only
   when the target slot holds the hex of its field; open drops every reference that does not match
   its slot, with no step and without marking the document modified.
9. **The white disc (D9, adjusted).** The field reader of `iconFill` still reads a stored white as
   the default (its model test is unchanged); the core gives a disc that references a white slot
   its white back, at open and on paste, before matching the references.

## Consequences

- Older files open with six empty slots; files of this version open in an older version with the
  same colours (the two new members are ignored and dropped by its next save).
- Later changes reuse the reference: `page-background`, the agent commands.
