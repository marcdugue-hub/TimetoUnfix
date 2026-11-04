# 0053 — Pasting what the application did not copy

- **Date**: 2026-11-04
- **Status**: Accepted pending the owner's review of the chosen values
- **Change**: `paste-external` (issue #87), after `image-import` and `keyboard-edit`
- **Builds on** 0016 (the clipboard, `Paste` as one insertion of copies), 0017 (the Edit menu roles
  reach the page as a DOM event), 0018 (the page never sees a path), 0052 (the image pipeline)
- **Lifts** the "out of this change: pasting images or foreign text" of 0016

## Context

People put on a board what the application did not copy: a screenshot, an image copied from a
browser, a sentence from a document. The paste shortcut understood only the application's own
marked copy and ignored everything else, so the first gesture people try did nothing.

## Decisions

1. **Order of priority**, decided by one pure function of the page, `planPaste`
   (`src/app/board/paste-plan.ts`, Vitest first, no import of the core): the application's own
   marked copy, then a picture, then a text, otherwise nothing. A marked text that cannot be read
   is still `copy`: it is dropped, never pasted as a text. Whether a text is marked is asked of the
   core through `is_marked_copy` (a JSON object whose `ttufx` is `"clipboard"`, or, for a text that
   is not JSON, one that opens as a copy does, so that a copy cut in the middle is still a copy).
2. **A picture** is a file of the clipboard whose declared type starts with `image/` (the content
   decides later). It goes through `importImageFiles`, the pipeline of the button and of the drop:
   same 20 MiB limit, same refusals and alert, same metadata stripping, same size rule, one
   `PlaceImages` input, one undo step. Only the anchor differs: the last point the pointer was
   over the board, otherwise the center of the view. A file with no name is called `image` in the
   alert. Pasting remembers no place: the same picture pasted twice stacks two images over one asset.
3. **A picture comes before a text.** A screenshot or an image copied from a page often carries a
   text next to it (a URL, the alt text) and the owner wants the picture. The consequence is that a
   spreadsheet range, which carries a PNG next to its text, pastes the PNG; the text is available
   by copying as plain text.
4. **A text** is `text/plain` only. HTML is never read: the plain text that every browser and
   application supplies next to it is used, and a clipboard of HTML alone pastes nothing. No
   formatting, link or image of HTML is imported. A blank text pastes nothing (no shape, no alert,
   no step).
5. **The text becomes one free Text** through a new input, `PasteText { text, minHeight, x, y }`,
   over the code path of `Paste` (`paste_fragment` with a fragment of one shape of the kind
   `text`): the place centered on the pointer, the parent the place gives, the paint order, the
   selection, the one undo step, the cascade of 24 for the same text pasted again at the same
   point, the reset of that memory by a paste of other content, and the replay by log all come from
   the existing function. The page asks the core for the canonical paragraphs (`plain_text`, a
   binding of `richtext::from_plain`, so the escaping of the format characters is the canonical
   writer's and the page parses nothing), measures the height at 200 wide with the scene's own
   measure (`neededHeightFor`, so the stored height equals the drawn height) and sends it as data.
   The new free Text is selected and not open for editing.
6. **The limit is 10 000 characters**, counted in Unicode scalar values after the line breaks are
   normalized to one each (CRLF counts one), line breaks at the end dropped before the count and
   again after the cut; a character outside the basic plane is never split. A longer text is cut
   and the `textCut` alert says so in the language of the interface; it goes away with the next
   successful paste or import. The unit is the scalar value, not the UTF-16 unit and not the
   grapheme: the simplest count Rust has and the one a user sees for ordinary text.
7. **Unchanged boundaries.** While a text is open the paste belongs to the text
   (`boardOwnsClipboardEvent`), nothing is pasted while a gesture runs, and the laser mode stops the
   event before the board sees it. The test that pasted the sentence "hello" and expected nothing
   (`clipboard`, "A text that is not a copy is ignored") and the one of `undo-redo` ("A paste that
   does nothing keeps the redo stack") now paste a text that carries the mark and is cut in the
   middle: same intention, since a plain sentence is a free Text now.
8. **Desktop: the event is enough.** The Edit menu's Paste role raises the same `paste` event, and
   `clipboardData.files` holds the picture file of a clipboard written by the shell
   (`clipboard.write` of an `image/png` item in the main process, Electron 45), with no path.
   The desktop test of the change pins it: a real clipboard image, the picture centered without a
   pointer, the own copy still pasting shapes, the open text keeping its paste, and no path in any
   value of the event. The contingency of the design (`HostAdapter.readClipboardImage`, a preload
   entry, an IPC handler) was therefore not needed and nothing was added to `electron/` or to the
   `HostAdapter`.

## Consequences

- No file format change, no parity fixture changed: `PasteText` appears only in a session that
  uses it.
- A pasted picture goes through the asynchronous decode check like a drop; the import is one input
  at the end, so undo is one step whatever the delay.
- A GIF, a WebP, or a file of another type declared as an image is refused with the message of
  `image-import`; a file that is not declared as an image is left to the text.
