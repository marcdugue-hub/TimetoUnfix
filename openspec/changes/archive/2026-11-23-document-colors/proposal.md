# Proposal

## Why

A workshop board often follows the colours of a client or of a programme: the same three or four colours repeated on texts, discs, outlines, connectors and fills. Today every element is painted one by one from the shared palette, and changing one of those colours means repainting every element by hand, on every page. The owner decided on 2026-11-22 (issue #193) to give each document six colours of its own, set in its properties, that elements follow when they change: a small document theme.

## What Changes

- **Six document colours** per document, on top of the shared palette, which does not change (the three neutrals, the twelve strong tones and the twelve light tones of `shape-toolbar` stay as they are). A slot holds one hex `#rrggbb` and an optional name. A new document has six empty slots; an older document reads as six empty slots. The unFIX norm colours (`unfix/02-lire-le-schema.md`) are not added to any picker.
- **A "Document colors" section in the Properties dialog**: six slots, each with a swatch that opens the system colour chooser, a hex field (an invalid hex is refused with a message and not applied), an optional name and a clear button. Written on Apply, as **one undoable step** (the title, the author, the description, the language and the frame ratio keep their rule: not undo steps).
- **A "Document colors" row in every picker built on the shared colour sub-menu**, after its existing rows: the text colour, the disc behind a pictogram, the stroke and the fill of a free shape, and the line colour of a connector. Only the filled slots are shown, in slot order; the row is hidden when no slot is filled. Not in the six Post-it colours, not in the Base fill greys.
- **Elements follow their colour**: picking a document colour stores the hex, as today, plus a reference to its slot. When a slot's value changes on Apply, every element of every page that references it takes the new hex, in the same undo step. Picking any other colour removes the reference; clearing a slot keeps the elements' last hex and drops their references. A swatch of the row is pressed when the element references that slot.
- **Copy and paste**: a pasted element keeps a reference only when the target document's slot holds the same hex; otherwise it keeps the hex and drops the reference (a paste never recolours).
- **The file**: the slots are an optional top-level field of `document.json` and the references an optional field of a shape; the hex fields stay the truth for drawing, the exports and older readers. The format version does not change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `document-properties`: the dialog gains a Document colors section, its hex validation, and the undoable Apply of the colours that recolours the referencing elements.
- `shape-toolbar`: every picker built on the shared colour sub-menu shows the Document colors row; the disc colour can be a document colour and follows its slot.
- `text-style`: the text colour can be a document colour and follows its slot.
- `shapes`: the stroke and the fill of a free shape can be document colours and follow their slot.
- `connectors`: the line colour of a connector can be a document colour and follows its slot.
- `clipboard`: a copy keeps the references it can, according to the slots of the target document.
- `document-file`: the document colours and the references travel in the file, read leniently, the format version unchanged.
- `undo-redo`: choosing a document colour and applying the document colours are one undo step each.
- `i18n`: the section, the row, the slot controls and the message are named in both languages.

`icon-toolbar` needs no delta: the tiles of the palette keep their white disc (they show the default look of a kind and carry no colour of a document), and the disc picker lives in `shape-toolbar` and `base-toolbar`.

## Impact

- `crates/board-model`: the document colour slots on `Document`, the per-field references on `Shape`, lenient reading.
- `crates/board-core`: a new input that writes the slots and rewrites the referencing shapes of every page as one history entry; an optional slot on every colour setter the pickers drive (`SetIconFill`, `SetTextColor`, `SetShapeStyle` stroke and fill, `SetConnectorStyle` stroke); the drop of the reference by every other colour choice; the check of the references on paste and on open.
- `crates/board-file`: codec tests (round trip, a reader that ignores the new fields).
- `crates/board-wasm` and `src/app/board/gateway.ts`: the new input and the slot argument relayed.
- `src/app/ColorPalette.tsx` and the toolbars that use it (`ShapeToolbar`, `BaseToolbar`, `PostItToolbar` text colour, `AvatarToolbar`, `ShapeStyleToolbar`, `ConnectorStyleToolbar`, `text/TextToolbar`), `src/app/properties/PropertiesDialog.tsx`, `src/i18n/` (fr, en).
- No new dependency; no change to the HostAdapter or the desktop shell.
