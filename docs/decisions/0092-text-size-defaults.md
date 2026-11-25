# 0092 — Text sizes per family of elements, set for the whole document

- **Date**: 2026-11-25
- **Status**: Accepted pending the owner's review (owner's decisions of 2026-11-22, issue #196)
- **Change**: `text-size-defaults` (issue #196, UI batch 2026-11-22)
- **Builds on** the imposed text size of an element (decision 0091, change `text-size`), the
  document colors (decision 0088) and the Properties dialog (`document-properties`).

## Context

`text-size` imposes a size on one element and left a hook for a size given by the document
(`documentFamilySize`). A workshop board needs one size for a whole family of elements (every name
under an avatar, every Base title, every Post-it), set once in the Properties dialog.

## Decisions

1. **The family is a column of the table of definitions.** `board-model` gains
   `enum TextFamily` (eleven families: avatar names, Base marker names, Base and Turf titles, Crew
   titles, Forum titles, Post-its, free texts, free shapes, connector labels, frame names, legend),
   `ShapeDef.text_family: Option<TextFamily>` and `MarkerSpec.text_family` (the name below the ring
   of a marker). The family of a shape is read from its definition and its mode (the marker part
   for a Base drawn as a marker), never from its key: `board_core::text_family::text_family` and
   `documentFamilySize` in the page, both pinned by tests. Every kind with text, the frame and the
   legend name a family (40 of 51); a test checks that no kind is left out. The palette `Family`
   was not reused: it groups the palette, keeps Base and Turf apart and has no marker, frame name
   or legend text.
2. **The values are an optional member of the settings.** `Settings.text_sizes: TextSizes`, one
   `Option<u16>` per family, written `textSizes` with only the families that have a size, in a fixed
   order, and no member at all when none has one (a document without sizes is written as before,
   format version 1). Read leniently: each value as `fontSize` is read (rounded, brought back within
   6 and 200, anything else none), an unknown member ignored, a `textSizes` that is not an object
   (a list included) read as none; the file is never refused.
3. **One core input for the undoable part of an Apply.** `ApplyDocumentStyle { colors, text_sizes,
   heights }` builds one list of operations: the operations of the document colors (the body of
   `SetDocumentColors`, which keeps its own behaviour and the recorded sessions), then
   `Op::TextSizes { before, after }` when the sizes differ, then the height of each Post-it and free
   text of any page that holds no size of its own and belongs to a changed family, by the height
   rule of `SetTextSize` (grow only, exact with the one-line floor for the auto free text), each by
   a page-addressed operation. One history entry that belongs to no page (its undo and its redo
   switch no page); nothing, and the redo stack kept, when nothing changes. The page measures the
   heights from the data of the document (`Scene.neededHeightWith`), because the core has no
   layout. `one_line` reads the element's size, else its family size.
4. **Choices made on the brief.** "Free texts and text boxes" is one family, the free text in both
   of its modes; the label box of a shape (`text-box`) follows the family of its shape. Only the
   undoable part of an Apply (colors and sizes) is one step; the title, the author, the
   description, the language and the frame ratio keep their rule. An empty row shows a greyed
   number, the size the family takes with none (8, 8, 14, 14, 14, 72, 16, 16, 14, 12, 12), not the
   word "Auto". The legend keeps its layout; the header is the name size times 14/12, rounded. Base
   and Turf titles are one family; a Base drawn as a marker leaves it for the Base marker names.
   Frame names are a screen size, like the 12 pixels of today.

## Consequences

- The scene keeps the sizes of the last delta and passes them to `textSpecFor`; the effective size
  is part of the content key of a shape, so a change of a family redraws exactly its shapes, on the
  board, in the open editor, in the measures sent to the core and in the exports.
- The Text sizes section of the Properties dialog reuses the text size control of the toolbars
  (same test ids and names, the field also named by its row); it is drawn only while the dialog is
  open, so the toolbar keeps the only such control of the page otherwise. In the dialog, Escape in
  a field closes the dialog (the control gains an option for that); in a toolbar it stays in the
  field.
- No HostAdapter, IPC or preload change. The parity fixtures replay unchanged.
