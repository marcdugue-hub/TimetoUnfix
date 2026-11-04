# Proposal

## Why

A user often has something to put on the board that the application did not copy: a screenshot, an image copied from a browser, a sentence from a document. Today the paste shortcut understands only the application's own copy of shapes; any other clipboard content is ignored, and the only ways to bring a picture in are the Import image button and a file drop (`image-import`). Pasting a screenshot or a text is the gesture people try first. Issue #87.

## What Changes

- **Pasting a picture.** When the system clipboard holds PNG or JPEG data (a screenshot, an image copied from a browser, an image file copied in the file manager), the paste shortcut imports it through exactly the pipeline of `image-import`: same limits (20 MiB), same refusals and messages, same stripping of metadata, same size rule, same cascade for several pictures, one undo step. The only difference in placement: the first picture is centered under the pointer when the pointer has been over the board (as a paste of shapes is), otherwise on the center of the view.
- **Pasting plain text.** A clipboard text that is not the application's own marked copy creates a **free Text** at the same place: the text as paragraphs (line breaks kept, format characters written literally), at most **10 000 characters**; a longer text is cut and a message says so. The free Text is selected and not opened for editing.
- **Foreign rich text is read as plain text only**: when the clipboard carries HTML next to its plain text, the plain text is used; no formatting is imported.
- **Priority.** The application's own marked copy keeps priority over both; a picture comes before a text; a marked copy that cannot be read is still ignored, not turned into text.
- **Unchanged boundaries.** While a text is open for editing the paste belongs to the text; in the laser mode nothing is pasted; an over-large or unreadable picture shows the alert of `image-import`.
- **Desktop.** The Edit menu's Paste role delivers the same event with the same data, so both pastes work from the menu; a desktop test uses a real system clipboard image. No new shell function unless that test shows the event lacks the file (a fallback written in `design.md`).
- **One undo step** for each paste of a picture or a text, covered by an e2e test (undo and redo).
- This lifts the "out of this change: pasting images or foreign text" of decision 0016. The decision record of this change is written during apply.
- A test that pastes a plain sentence and expects nothing (`clipboard`, "A text that is not a copy is ignored") changes with the same intention: the sentence now creates a free Text, and the scenario, which keeps its name because a MODIFIED requirement cannot drop a scenario, now covers a text that claims to be a copy and cannot be read.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `clipboard`: "Pasting shapes" no longer ignores a text that is not a copy (only a marked copy that cannot be read); new requirement "Pasting what this application did not copy" (priority, plain text to a free Text, the 10 000 character cut, HTML read as plain text, the laser mode, the open text, the cascade memory).
- `image-import`: new requirement "A picture on the system clipboard is pasted as an image" (same pipeline, placement under the pointer, refusals, metadata, picture before text).
- `free-text`: new requirement "A free text can be created by pasting a text" (box, auto mode, paragraphs, literal characters, containment, selection).
- `desktop-shell`: new requirement "The Edit menu pastes what the application did not copy" (picture and text from the Paste item, with a real clipboard).
- `undo-redo`: new requirement "Pasting a picture or a text is one undo step".

## Impact

- `crates/board-core`: `richtext` gains a pure function from a plain text to the canonical text of paragraphs, with the cut at 10 000 characters; `Input::PasteText` (the text, the height it needs, the screen point) creating a free text through the code path of `Paste`; Rust tests.
- `crates/board-wasm`: the binding of the plain text function, and `file.rs` (the clipboard glue, where the marker of a copy is read) gains a function that says whether a clipboard text is marked as a copy; no codec change.
- `src/`: the `paste` handler of `BoardGateway` chooses between the marked copy, the pictures and the text (a pure function with Vitest tests), calls `importImageFiles` as the drop does, measures the height of a pasted text with the measure of the text editor, and shows the cut message through the existing alert; `src/i18n/` (fr, en) gains one message; layering stays enforced.
- `electron/`: nothing expected (the Edit menu role already raises `paste`); the fallback in `design.md` is added only if the desktop test requires it.
- Tests: new scenarios in `e2e/clipboard.spec.ts`, `e2e/image-import.spec.ts`, `e2e/free-text.spec.ts`, `e2e/undo-redo.spec.ts`, `e2e-desktop/edit-menu.spec.ts`; `e2e/helpers/clipboard.ts` gains a helper that raises a paste event carrying files and several formats. No parity fixture is expected to change.
- Docs: decision record `docs/decisions/NNNN-paste-external.md` (next free number) and its row in the index, written during apply.
