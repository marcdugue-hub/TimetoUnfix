# Design

## Context

- The paste shortcut and the Edit menu's Paste both end in a DOM `paste` event on the document. `BoardGateway` listens to it (`src/app/board/gateway.ts`), asks `boardOwnsClipboardEvent` (`clipboard-events.ts`) whether the board owns the event (not while a text is open, not during a gesture, not from a text field), reads `text/plain`, turns it into a `Fragment` with `read_clipboard` (`board-wasm/src/file.rs`, the glue that knows the marker `"ttufx": "clipboard"`) and sends `Input::Paste { fragment, x, y }`. A text that is not a copy is dropped silently. The laser mode stops `paste` in the capture phase (`src/app/laser/LaserPointer.ts`), so nothing reaches the board.
- Importing pictures already has its whole pipeline: `BoardGateway.importImageFiles(files, at?)` takes `HostImage[]` (name, bytes or a reason), prepares each in Rust (`prepare_image`: sniff by content, 20 MiB, strip, sanitize, hash, store), checks that the browser decodes it, then sends one `PlaceImages` input (one undo step) and fills the alert (`image-import`, decision 0052). The drop calls it with the point under the pointer; `readImageFiles` (`src/host/read-images.ts`) turns `File` objects into `HostImage[]` and refuses a file over 20 MiB without reading it.
- A free text is the kind `text` (200 by 20.8, auto mode): its height is the height of the wrapped text, which the page measures (`scene.neededHeight`, sent as `minHeight` with `CommitText`; `fitFor` is the precedent of a measure for a text that is not a shape yet). The text of a shape is one string in the format of `richtext.rs`, written canonically with every format character after a backslash.
- The pointer position the page remembers (`this.pointer`) is the last point where the pointer was over the board; a paste of shapes already uses it, falling back on the center of the board.
- Shell: the desktop menu's Edit > Paste is a role that makes Chromium raise `paste` with the system clipboard (decision 0017, `desktop-shell` "The Edit commands reach the board"). The page gets the data through `ClipboardEvent.clipboardData`: no `HostAdapter` function is involved and no path reaches the page.

## Goals / Non-Goals

**Goals:**
- Paste a picture or a text that the application did not copy, by the same keys and menu item as a paste of shapes, with the rules and the messages the owner fixed (issue #87).
- Reuse, never duplicate: the picture goes through `importImageFiles`; the text goes through the code path of `Paste`, so that placement, parent, selection, undo and cascade are the ones of a paste of shapes.

**Non-Goals:**
- No import of formatting from HTML, no import of an HTML image or link, no paste of a table or of rich text as rich text.
- No paste of a file other than a picture (a PDF copied in the file manager pastes as its name if the clipboard carries it as a text), no GIF or WebP support (they are refused with the message of `image-import`), no paste of an SVG as text.
- No new menu item, shortcut, button or setting, and no write to the clipboard.
- No change to Copy, Cut or Duplicate.

## Decisions

### D1. One decision function, in the page, from the clipboard data to a plan

A pure function `planPaste(data)` (new file `src/app/board/paste-plan.ts`, Vitest first, types only, no import of the core) looks at a minimal view of `DataTransfer` (`text/plain`, `text/html` present or not, the list of files with name, declared type and size) and answers one of `{ kind: 'copy', text }`, `{ kind: 'pictures', files }`, `{ kind: 'text', text }` or `{ kind: 'none' }`. The order is the brief's:

1. the plain text is marked as a copy of the application (`is_marked_copy(text)`, D2) → `copy`: the existing path, unchanged, and a marked text that cannot be read is dropped (never pasted as a text);
2. at least one file whose declared type starts with `image/` → `pictures` (the declared type only selects the candidates; the content decides in the pipeline);
3. a plain text that is not blank → `text`;
4. otherwise `none`.

Alternatives: text before picture (rejected by the brief: a screenshot or an image copied from a browser often carries a text next to it, a URL or the alt text, and the owner wants the picture); an HTML parse for the text when `text/plain` is missing (rejected: "read as plain text only" is satisfied by taking `text/plain`, which every browser and application supplies with HTML, and a parse of foreign markup is a risk for no gain; a clipboard of HTML alone pastes nothing). A spreadsheet range, which carries a PNG next to its text, will paste the PNG: this is the consequence of picture-before-text, noted in the risks.

### D2. The marker is read where it is already read

`board-wasm/src/file.rs` already owns the clipboard glue (`read_clipboard`, `copy_text`). It gains `is_marked_copy(text) -> bool`: the text is a JSON object whose `ttufx` is `"clipboard"`, whatever else it holds, without building a fragment (cheap, total, never throws). Exposed in `lib.rs`; the gateway calls it, the page never parses the format. Rust tests next to the existing `read_clipboard` tests. Alternative: have `read_clipboard` return a tri-state (rejected: it changes a function the replay and other tests rely on for a question the page asks once).

### D3. A picture: `importImageFiles`, with the pointer as the anchor

For `pictures` the gateway reads the `File` objects with `readImageFiles` (the 20 MiB guard before reading, `HostImage` out) and calls `importImageFiles(files, at)` with `at = this.pointer` or no `at` (the center of the view, as the button does). That gives, with no new code: the refusals and the alert, the metadata stripping, the SVG sanitizing, the size rule, the cascade of several pictures, the shared asset, one `PlaceImages` input and one undo step. A file with an empty name (some clipboards give `image.png`, others nothing) is named `image` in the alert. Pasting does not remember a place (no cascade memory between pastes of pictures): the drop and the button do not either, and identical bytes are one asset, so a repeated paste costs nothing. `event.preventDefault()` is called whenever the plan is not `none` so that the browser does not also act.

The image path is asynchronous (the decode check). The handler awaits it; as for the drop, a second paste during the decode queues its own input, and the import is one `PlaceImages` input at the end, so undo is one step whatever the delay. A paste while a text is open never reaches the board (`boardOwnsClipboardEvent`), so `importImageFiles`'s own `endEdit` does not matter here.

### D4. A text: a new input, `PasteText`, through the code path of `Paste`

For `text` the page asks the core for the canonical paragraphs: `plain_text(text) -> { text, cut } | undefined` (wasm binding of a pure function `richtext::from_plain`, D5; `undefined` when blank). If `cut` it sets the alert `textCut`. It measures the height the text needs at 200 wide with the measure of the scene (a `neededHeightFor('text', canonical, 200)` next to `fitFor`; the same wrapping as the box the shape will have, so the stored height equals the drawn height), then sends `Input::PasteText { text, minHeight, x, y, t }`. In the core, `PasteText` builds a `Fragment` of one shape of the kind `text` (200 by `max(20.8, minHeight)`, the text, no parent) and calls `paste_fragment`: the placement (the box centered on the screen point), the parent given by the place, the paint order by layer, the selection, the one undo step, the cascade memory of "Pasting the same copy again cascades" (the same text pasted again at the same place cascades by 24), the reset of that memory by other commands, and the replay by log all come from the existing function. It is ignored while a text is open or a gesture runs, like `Paste`. The core stores the text as given (the page got it canonical from the core), as `CommitText` does; the log carries the text so a replay needs no clipboard.

Alternatives: build the `Fragment` in the page and send `Paste` (rejected: the page would write shape fields and the canonical text itself, against the layering that keeps the format in Rust); create the free Text with the one-line height and let a later `CommitText` fix it (rejected: two steps, and a transient wrong height). The brief's "the application's own clipboard format keeps priority" is D1; "when a text is open the paste belongs to the text" is `boardOwnsClipboardEvent`, unchanged; "in laser mode nothing is pasted" is the existing capture listener, now covered by a scenario.

### D5. From plain text to the canonical text, with the cut, in `richtext.rs`

`richtext::from_plain(input: &str) -> Option<(String, bool)>`: normalize `\r\n` and `\r` to `\n`; drop line breaks at the end; return `None` if what is left has only whitespace; cut after the 10 000th Unicode scalar value (`chars()`, after normalization, so a CRLF counts one) and report `cut`; build a `RichText` of plain paragraphs (no mark, no heading, no bullet, no link, no alignment) and `write` it, so the escaping is the canonical writer's and `read(write(x))` gives the same lines back. Rust tests: CRLF/CR/LF, trailing breaks, blank lines kept inside, blank text, exactly 10 000, 10 001, a surrogate-pair character at the cut (never split), every format character (`# `, `- `, `*`, `++`, `[x](y)`, `::center::`, a backslash) round-trips as typed. The unit is the Unicode scalar value, not the UTF-16 code unit and not the grapheme: the simplest count the Rust side has, and the one a user sees for ordinary text.

### D6. The cut message reuses the alert

The alert slot of the gateway (`alert`, `refusals`, `blocked`) gets a value `textCut`, set by the paste of a cut text and cleared by the cases that already clear it (an import or an open with success) and by a successful paste of a text or a picture. One line in `src/i18n/` fr and en: "The text was cut to 10 000 characters." / "Le texte a été coupé à 10 000 caractères." (number with the thin grouping of each language as the dictionaries already do for numbers; the scenario says 10 000). No new component.

### D7. Shell-dependent parts and the `HostAdapter`

Nothing goes through `HostAdapter`: the paste reaches the page as a DOM event with the clipboard data, on the web and through the Edit menu role in the desktop app (decision 0017). The preload, the IPC handlers and the CSP do not change (a pasted picture is drawn from a blob URL, already allowed by `img-src 'self' blob:`). The brief asks that the desktop test use a real clipboard image if a stub is not enough: the desktop spec writes a PNG with Electron's `clipboard.writeImage` in the main process (`electronApp.evaluate`) and chooses Paste in the menu.

**Fallback, decided now so that apply is not blocked:** if that test shows that Chromium's `paste` event from the menu role carries no file for an image-only clipboard, the shell gets one more function, `readClipboardImage()` on `HostAdapter` (the web build answers `null`), the preload entry, and an IPC handler that reads `clipboard.readImage()`, encodes a PNG, refuses a call that has arguments or does not come from its page, refuses an image over 20 MiB by answering the information and no bytes, and gives the page bytes and the name `image.png` and nothing else (no path). The page would call it only for the menu paste, when the event holds no file and no text. The spec scenarios stay valid; only the means change. This is the single place the tasks may grow, and `tasks.md` carries the contingency as its own group.

### D8. What changes in the existing tests

The scenario "A text that is not a copy is ignored" (`clipboard`) pastes the sentence "hello" and expects nothing. By this change that sentence creates a free Text, so the test is edited with the same intention (the clipboard text that must be ignored is now one that carries the marker and cannot be read), and the reason goes in the commit message. A MODIFIED requirement of OpenSpec cannot drop a scenario, so the scenario keeps its name and its meaning "a text that is not a usable copy is ignored". Other tests that call `pasteText` with a plain sentence and expect nothing are found with a search during apply and edited the same way. No parity fixture is expected to change: the new input is only recorded by a session that uses it, and no existing scenario does.

## Risks / Trade-offs

- [A spreadsheet range or a rich page copied from an application carries a PNG next to its text, and picture-before-text pastes the PNG] → the owner's order (the brief); the text is one Cmd+Z away and the file-less text path is still available by copying as plain text. Noted in the decision record.
- [`clipboardData.files` lacks the picture on some platforms when the clipboard holds only an image] → the desktop test with a real clipboard decides; the fallback of D7 is specified.
- [A 10 000-character paste makes a tall free Text and the measure is slow] → one measure per paste at a fixed width; the scene already measures texts of that size. A test pastes exactly 12 000 characters.
- [A format character in a pasted line changes meaning] → the canonical writer escapes it; a Rust test and an e2e scenario pin it.
- [The decode check of a pasted picture is asynchronous] → same as the drop; the import is one input at the end, so undo is one step whatever the delay.
- [Pasting the same picture twice stacks two images at one place] → deliberate (the drop does the same; one asset); one undo removes both.
- [`Escape` or a click during the decode] → the same as for the drop; the placement is still one input.

## Migration Plan

No file format change: the free Text pasted is a shape the format already holds, and an image is the shape of `image-import`. Nothing to migrate and nothing to roll back beyond reverting the change. The format version stays 1.

## Choices made during apply

- `is_marked_copy` also answers true for a text that is not JSON and opens as a copy does (`{"ttufx":"clipboard"` after optional spaces), because the scenario "A text that is not a copy is ignored" pastes a marked text cut in the middle: the mark is the only thing left to read. The check lives in `board-file` (`clipboard::is_marked`, which owns the format and `serde_json`); `board-wasm/src/file.rs` only delegates.
- `from_plain` drops the line breaks at the end before counting the limit, and again after a cut (a cut that falls in a run of line breaks does not leave empty paragraphs); a text whose kept part is blank answers `None`.
- The unit tests of `from_plain` are in `crates/board-core/tests/richtext.rs` (the integration tests of the module, where the other tests of `richtext` live) instead of a `mod tests` in `src/richtext.rs`.
- The picture path reads the files of the clipboard from `clipboardData.files`, and from the file items when that list is empty. A file with no name is named `image` after `readImageFiles` has run.
- The desktop test showed that the `paste` event of the Edit menu carries the picture file: the contingency of D7 (`HostAdapter.readClipboardImage`) was not built.
