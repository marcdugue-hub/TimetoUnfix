# 0040 — The properties of the document

- **Date**: 2026-10-27
- **Status**: Accepted pending the owner's review of the chosen values
- **Change**: `document-properties` (issue #77, fifteenth change of the UI batch 2026-10-26)
- **Builds on** 0012 (the manifest and `document.json`), 0013 (the text format owned by the core),
  0018 (the `HostAdapter` and the shell's windows), 0031 (the keyboard of the page), 0038 (the split
  top bar) and 0039 (the native `<dialog>` of the Help)

## Context

The manifest of a `.ttufx` file has carried an `author` and a `title` since the first version, and
both were only ever copied from a file to the next one: no screen showed them, nothing filled them.
The document had no place for the few sentences a reader of the archive needs. This change gives the
document three properties of its own and one dialog to edit them, without a shape on the board and
without a new format version.

## Decisions

1. **The description is an optional field of the document; the title and the author stay in the
   manifest.** `Document` gains `description: Option<String>` after `groups`, with
   `#[serde(default, skip_serializing_if = "Option::is_none")]`, so a document without one is
   written exactly as before and the format version stays 1. The title and the author keep their
   home in `Meta`, written into `manifest.json`: no information has two homes (0012). `Meta` is
   skipped in the JSON the page receives, so `Document::properties()` reads the three values from
   their two homes and `Board::properties()` (WASM) hands them to the page. No new state in the core.
2. **One input writes the three properties and pushes nothing.** `Input::SetDocumentProperties`
   writes `doc.meta.title`, `doc.meta.author` and `doc.description` beside the settings of the
   document, returns the delta as it is, pushes no history entry, clears no redo stack and touches
   no shape. `None` means "absent" and is the only way to clear a field; the core neither trims nor
   validates, the dialog does. One dialog, one Apply, one input: three inputs would be three chances
   to write half of it.
3. **The gateway caches the properties.** `BoardGateway.properties()` returns what
   `Board::properties()` gave at the last seed, open or properties input; `setProperties` sends the
   input, refreshes the cache and gives the title to the host. The cache is not a `UiState` field:
   nothing else in the page shows the properties, so there is nothing to subscribe to.
   `textCodec()` hands the three functions of the core (`read_text`, `write_text`, `link_address`)
   to the dialog, so `src/app/text/` still gets the codec from the gateway and imports types only.
4. **The dialog is a native `<dialog>`, built like the Help dialog.** `showModal()` from a layout
   effect on the page's open state, the state cleared from the element's own `close` event, an
   explicit Tab wrap, the focus back on the Properties button whatever opened it, no `data-text-ui`
   (a press inside the dialog ends an open text of the board as a press anywhere outside it does).
   One dialog at a time: the page ignores a second Properties command while one is open, and the
   `?` key already ignores an open dialog.
5. **Escape closes the dialog itself.** The editor of the description is ProseMirror, whose
   `captureKeyDown` consumes Escape and prevents its default action; a native dialog would then stay
   open. The dialog's keydown closes it and stops the key before the window handlers of the board,
   which would otherwise also disarm the tool behind the dialog. The link field keeps Escape for
   itself (it stops propagation), so an Escape there closes the field only, as in the board's
   toolbar. Apply, Cancel, Escape and the programmatic close all end in the same `close` event.
6. **The description is the text editor of the application, with the formatting row of a text.**
   Same extensions, same stored string, same codec: `toDoc(codec.read(text), 'left')` in,
   `codec.write(fromDoc(editor.getJSON()))` out. The marks, the three headings, the bullet, the link
   field and the three alignments are extracted from `TextToolbar` into `FormattingRow`, with an
   `idPrefix` (`toolbar` on the board, `properties` in the dialog) so two texts can be on screen at
   once. The font and text colour sub-menus stay in `TextToolbar`: they set fields of a shape
   (`text-style`), and the description belongs to no shape.
7. **A field is trimmed and an emptied field is absent.** The title and the author lose their
   surrounding spaces; a field whose trimmed value is empty is sent as absent, so the application
   never invents a value and an emptied field disappears from the file. The description keeps the
   canonical string the core writes, character for character (a text read from a file travels back
   unchanged); only its emptiness is tested on the trimmed string, so a description made of spaces
   and empty lines is absent while a meaningful empty paragraph at its end is kept (the bullet
   scenario pins `- Un\n- Deux\n`).
8. **The window title goes through the host; the shell composes it.**
   `HostAdapter.setDocumentTitle(title | null)`: the web host writes
   `document.title = "<title> - unFIX board"` (or `unFIX board`), the desktop preload sends
   `ttufx:set-document-title`, which accepts `null` or a text of at most 200 characters and nothing
   else, the handler stores the title in the window record and renames the window. `titleFor(documentTitle,
   fileName)` puts the document title first, then the file name, then the application; a save renames
   the window through the same composition, so it cannot drop the document title. The page never
   learns a path.
9. **The README gains the description verbatim.** `board_file::readme(description)` writes the same
   text as before, and when the document has a description a `## Description` section after it with
   the stored string as it is. The stored string is what "the plain text of the format" means here:
   the README is for people and the application never reads it back. No description gives byte for
   byte the README of before, so old files and their saves do not change.
10. **The File group gains one button and the bar wraps one step earlier.** `FILE_COMMANDS` gains
    `properties-button` after Save, with the Lucide `settings-2` glyph (ISC) and its row in
    `assets/pictos/README.md`. The bar grows by a 32-pixel button and a 4-pixel gap (36 pixels): the
    one-row scenario moves to 560 by 360 and the wrap scenario to 500 by 360, keeping their names
    and their behaviour. The keyboard path follows the list: Save, Properties, then the language
    control.
11. **Nothing else: no dirty mark, no second path, nothing in the core's history.**
    `window-lifecycle` does not exist yet, so nothing is marked and no close confirmation is added;
    the day it lands, editing the properties is one more change to count. The description is drawn
    nowhere, `Scene` never reads it, and no shape is created for it.

## Tests this change edits, with the same intention

- `e2e/icon-toolbar.spec.ts`: "The File group holds New, Open and Save in order" now expects four
  buttons and Properties after Save (its name is kept: the three named buttons keep their order);
  "The keyboard path crosses both groups" expects Properties first;
  "Every button has a name" counts 13 + 25 and names the Properties button;
  "The names follow the language" adds it in both languages. "Both groups stay visible in a narrow
  window" is run at 560 by 360 and "The Display group wraps under the File group" at 500 by 360: the
  delta moves the threshold by the one button and keeps both names and both behaviours (D8).
- `e2e/post-it.spec.ts`: "A larger box gives a larger font" cleared the selection with a press at
  `(20, 20)`, which now lies under the Properties button (the File group is one button wider and the
  press opened the modal). It presses an empty point of the board at `(800, 650)` instead, like the
  neighbouring scenarios. Same intention, a genuinely empty point.
- `electron/window.test.ts`: `titleFor` takes the document title and the file name; the four
  combinations of the design, plus an emptied title read as none.
- No parity fixture, no document setting, no format bump: the field is additive and optional, and no
  gesture of the board changes.

## Rejected alternatives

- **A `description` in the manifest**, next to the author and the title: the manifest describes the
  container, the description is content of the board and travels with it (the brief puts it in
  `document.json`).
- **Three inputs** (`SetTitle`, `SetAuthor`, `SetDescription`): one dialog, one Apply, one gesture.
- **A hand-made overlay or a non-modal panel**: a focus trap to write for what the element does; and
  a panel would leave the board's keys live, against the brief's modal.
- **The font and text colour menus in the description's toolbar**: they style a shape.
- **Converting the description to plain text in the codec**: a second reader of the format in Rust,
  for a text the codec does not parse, printing a different text from the one the user sees.
- **Letting the page set `document.title` on both hosts**: the desktop app prevents
  `page-title-updated`, so the shell must be told.

## Consequences

- The format gains one optional field; a reverted merge leaves files that still open, with an
  ignored `description` that the next save drops.
- The bar wraps at 500 pixels instead of below it; the palette follows the bar's height, and the two
  scenarios pin both sides of the new threshold.
- The extraction of `FormattingRow` touches the toolbar every text test exercises; `rich-text`,
  `post-it` and `free-text` are the guard (174 scenarios) and the board's button ids did not change.
- The window title can lag for the moment between a window's creation and its page's first
  `setDocumentTitle`; the file-name fallback is the title the window had before this change.
- A description of any length is copied into the README; nothing bounds it and no limit is invented.
