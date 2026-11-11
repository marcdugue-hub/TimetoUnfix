# Design

## Context

- **Board paste today** (`paste-external`, decision record of that change): the DOM `paste` event reaches `BoardGateway` (`src/app/board/gateway.ts`) when `boardOwnsClipboardEvent` says the board owns it (no open text, no gesture). `planPaste` (`src/app/board/paste-plan.ts`, pure, Vitest) decides in order: the application's marked copy (`is_marked_copy`), the picture files, a non-blank `text/plain`, nothing; it knows that `text/html` is present but reads nothing from it. For a text, `pasteForeignText` calls the WASM `plain_text` (`board-wasm/src/file.rs` → `richtext::from_plain`), which writes every line as a plain paragraph with every format character escaped, cuts at 10 000 Unicode characters and reports the cut; the page measures the height at 200 wide (`scene.neededHeightFor('text', …)`), sets the `textCut` alert, and sends `Input::PasteText { text, minHeight, x, y, t }`. The core builds one free Text and goes through `paste_fragment`: placement, parent, paint order, selection, one undo step, cascade.
- **Editor paste today**: while a text is open the board does not own the event; TipTap/ProseMirror handles it with its defaults. With `text/html` it parses the HTML against the editor schema (headings 1 to 3, bullets, bold, italic, underline, strike, link, alignment from `text-align`), with `text/plain` alone it makes paragraphs. Bold and Italic have no paste rule (`extensions.ts`), so a Markdown `**x**` stays characters. The avatar name uses `plainExtensions` (no mark, line breaks become spaces). The description of the document (`PropertiesDialog.tsx`) builds its own editor with `textExtensions('left')` and receives the `TextCodec` from the gateway.
- **Format** (`crates/board-core/src/richtext.rs`, `rich-text`): `RichText { paragraphs: [{ align, block: plain|h1|h2|h3|bullet, runs: [{ text, bold, italic, underline, strike?, link? }] }] }`; `write` is canonical (escapes, mark order, merged neighbours), `normalize` drops links of unaccepted schemes, `read` is total. The page never parses the string; it builds or receives the structure (`convert.ts` maps it to and from the editor document).
- **Layering** (`AGENTS.md`): `board-core` has no file library, clock or random source; `src/app/text/` imports types only from `src/core-pkg` and gets the codec from the gateway; `src/layering.test.ts` enforces it.
- **Vitest** runs in the `node` environment (`vite.config.ts`); no DOM library is installed.
- **Shell**: the Edit menu's Paste is a role; Chromium raises `paste` with the system clipboard, HTML included. No `HostAdapter` function is involved.

## Goals / Non-Goals

**Goals:**
- One conversion per source, written once: Markdown in the core, HTML in the page; the board paste and the editor paste call the same two functions and the same choice of source, so they give the same text (proposal).
- Keep every existing guarantee of `paste-external`: priorities, placement, cascade, cut and alert, one undo step, the core input `PasteText` unchanged (so no parity fixture changes).
- The HTML is never live: parsed into an inert document, read by walking nodes, never serialized back.

**Non-Goals:**
- No new mark, block or field in the format (headings are not created from a paste, alignment is not imported, no table shape, no numbered list block, no nested bullet).
- No paste of RTF (`text/rtf`), no reading of `vscode-editor-data` or other private formats, no autolink of bare addresses, no Markdown blockquote, rule, code span or HTML block.
- No change to Copy, Cut, Duplicate, to the copy of shapes, to the picture paste or to the drop.
- No change to the avatar name editor (plain), which keeps its plain paste.
- No change of the 10 000-character cut inside an open text: there is none today and there is none after.

## Decisions

### D1. The choice of the source, written once in the page

`planPaste` keeps its order (marked copy, pictures, text) and its kind `text` now carries both sources: `{ kind: 'text', text, html }`, where `html` is the `text/html` string (or empty). `PasteData.html` becomes the string instead of a boolean. A clipboard with HTML and a blank plain text is `text` (the conversion decides later), so "HTML without plain text pastes its text" can happen; with neither, `none`.

A pure function `pastedStructure(text, html, codec)` in `src/app/text/paste.ts` (new, types only, the codec passed in) answers the `RichText` of a paste or `undefined`:

1. if `html` is not empty, convert it (D3); if the result is not a copy of code and holds a character that is not a space, return it;
2. otherwise read the plain text with the codec (D2): Markdown when detected, plain paragraphs otherwise;
3. `undefined` when what is left is blank.

The board path (D5) and the editor path (D6) both call it, which is what makes "A paste on the board and a paste into an open text give the same text" true by construction. Alternative: choose the source in the core (rejected: the core cannot parse HTML without a parser crate, and the page owns the DOM parser); HTML only when the plain text is missing (rejected: the owner wants the formatting of Word, Docs and web pages, which always come with a plain text); plain text when the HTML holds no mark (rejected: a web paragraph with a literal `*` in it would then be read as Markdown, and the rule is one more thing to explain).

### D2. The Markdown reader is a pure function of the core

A new module `crates/board-core/src/markdown.rs`, re-exported next to `richtext`, with:

- `read_markdown(input: &str) -> Option<RichText>`: `None` when the text holds no construct of the spec, holds a fence, or is mostly code (the exact rules of "A pasted Markdown text is read as formatting"); otherwise the structure. Lines are normalized as `from_plain` does (CRLF, CR, LF), every line is one paragraph (Markdown's joining of soft-wrapped lines is not applied: the plain paste already keeps every line, and the owner asked for lines), trailing empty lines dropped.
- Block reading per line: bullet (`- `, `* `, `+ ` after any indentation; a line `* ` followed by a closing `*` on the same line, such as `* x*`, is still a bullet because the marker needs the space), numbered line (`\d+\. ` after any indentation, the indentation dropped, the number kept as typed, no renumbering), heading (`#{1,6} ` at the start, the line made bold; `#x` stays text), pipe table (header line with `|`, separator line, following lines with `|`; cells split on unescaped `|`, trimmed, outer empty cells from the outer pipes dropped, empty cells left out, the header line made bold, cells joined by ` — `).
- Inline reading per line or cell: backslash escapes of ASCII punctuation; images `![t](u)` dropped whole; links `[t](u)` (address without spaces, accepted scheme checked with the existing `valid_link`, otherwise the text alone; the text of a link is read for marks); delimiter runs `**`, `__`, `*`, `_`, `~~` matched with a stack under the boundary rules of the spec (opening: next char not a space and previous char not alphanumeric; closing: previous char not a space and next char not alphanumeric), applied to the runs between them; a run that never closes stays characters. `***x***` gives bold and italic.
- Detection is the same parse: a text is Markdown when the parse produced at least one mark, link, dropped image, bullet, numbered line, heading or table. A numbered line alone counts (the brief lists it) though it changes only the escapes.

`richtext.rs` gains the shared tail, used by both sources:

- `cut(text: RichText, limit: usize) -> Option<(RichText, bool)>`: drops trailing empty paragraphs, `None` when no character other than whitespace is left, counts the characters of the runs plus one per paragraph break, cuts after the `limit`th (runs and marks of what is kept unchanged, a cut inside a link keeps the link on the kept text), drops the trailing empty paragraphs that the cut leaves.
- `from_pasted_plain(input) -> Option<(String, bool)>`: `read_markdown` when it answers, else the plain paragraphs of `from_plain`; then `cut` and `write`. The raw path gives exactly what `from_plain` gives today (same count: one per normalized line break), which keeps the existing scenarios and Rust tests.
- `from_pasted_rich(text: RichText) -> Option<(String, bool)>`: `normalize`, `cut`, `write`. The normalization re-checks the link schemes, so the page's HTML converter is not the only guard.
- `pasted_plain_structure(input) -> RichText`: the structure of a plain text for the editor (Markdown or plain paragraphs, no cut).

Alternatives: a Markdown crate (`pulldown-cmark`; rejected: CommonMark joins lines, nests lists, converts intraword `*` in `2*3*4`, and has no notion of "mostly code"; the rules the owner fixed are narrower than CommonMark and simpler to own; no new dependency in the core); Markdown in the page (rejected by the brief: the core owns every text rule and is tested natively).

### D3. The HTML converter is a pure function of the page

`src/app/text/paste-html.ts`: `htmlToRichText(html: string, parse: (html: string) => Document = parseInert): { text: RichText; code: boolean }`.

- **Parsing.** `parseInert` is `new DOMParser().parseFromString(html, 'text/html')`. A document made by `DOMParser` has no browsing context: its scripts do not run, its event handler attributes are never called, its images and other resources are not fetched, and it is never attached to the page. The converter reads `nodeType`, `nodeName`, `nodeValue`, `childNodes` and `getAttribute` only; it never uses `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `getComputedStyle` or the live document. Windows clipboard HTML carries `<!--StartFragment-->` comments: comments are skipped like every non-element, non-text node.
- **Styles.** The `style` attribute is read by a small parser of its own (`prop: value;` pairs, lower-cased property, value trimmed, `!important` dropped), not by the CSSOM, so that jsdom in Vitest and Chromium give the same answer. Only `font-weight`, `font-style`, `text-decoration`, `text-decoration-line` and `white-space` are read (and `mso-list` for Word).
- **Walk.** A recursive walk with an inherited state `{ bold, italic, underline, strike, link, pre }` and an output builder of paragraphs. A tag sets its mark; a style on the same element decides over the tag and the inheritance (Google Docs' `<b style="font-weight:normal">`). Underline is not given to text inside a link. Blocks (`p`, `div`, `h1`–`h6`, `li`, `tr`, `blockquote`, `pre`, `section`, `article`, `header`, `footer`, `nav`, `aside`, `main`, `figure`, `figcaption`, `dl`, `dt`, `dd`, `address`, `hr`, `ul`, `ol`, `table`, `thead`, `tbody`, `tfoot`) close the current paragraph before and after; `br` closes it. White space collapses across text nodes of a paragraph as CSS does (a run of spaces, tabs and line feeds is one space; dropped at the start and end of a paragraph) except in `pre` state, where line feeds split paragraphs and spaces stay. ` ` becomes a space. The elements whose content is dropped are the list of the spec.
- **Lists.** A stack of list contexts: `ul` makes each `li` a bullet paragraph, `ol` a plain paragraph whose first run is `n. ` (unmarked), counting from `start`. A nested list closes the paragraph of its parent item and its items follow, flat. Word: a `p` whose style holds `mso-list` is checked after its text is built: a leading bullet glyph and spaces are removed and the paragraph becomes a bullet.
- **Tables.** A `table` is collected row by row: each cell's content is walked into one inline buffer (its inner blocks joined by a space), empty cells dropped, the remaining cells joined by ` — `; a header row (inside `thead`, or a first row of `th` only) is made bold whole.
- **Headings.** `h1`–`h6` give a plain paragraph walked with `bold: true`.
- **Code copy.** `code` is true when the document has at least one character of text and every character lies under `pre`, `code` or an element whose `white-space` style is `pre` or `pre-wrap` (VS Code writes `white-space: pre` on its root `div`). D1 then falls back on the plain text.
- **Never fails.** The walk is wrapped: any exception gives an empty structure, and D1 then uses the plain text. Alignment, colors, fonts, sizes are simply never read.
- **Types.** It imports `RichText`, `Paragraph`, `Run` as types from `src/core-pkg` and nothing else from it (layering).

Alternatives: let ProseMirror parse the HTML with the editor schema (rejected: it keeps headings and alignment, which the owner excludes, it does not read Google Docs' `font-weight:normal` wrapper, it needs an editor on the board path, and its result differs from the board path); sanitize then `innerHTML` into a hidden element (rejected by the brief).

### D4. The codec carries the paste functions

`TextCodec` (`src/app/text/layout.ts`) gains `pastedPlain(text: string): RichText` (the core's `pasted_plain_structure`) and `isMarkedCopy(text: string): boolean` (the existing `is_marked_copy`), so that the editor path needs nothing else from the gateway. The board path needs the cut and the canonical string, which stay in the gateway: WASM functions `pasted_plain(text) -> PastedText | undefined` and `pasted_rich(text: RichText) -> PastedText | undefined` replace `plain_text` in `board-wasm` (`file.rs` glue, `lib.rs` binding; `PastedText { text, cut }` unchanged). The gateway is the only module that calls them.

### D5. The board path

`BoardGateway.pasteForeignText(text, html)`: `pastedStructure` (D1); `undefined` → nothing (no alert, no step, the selection kept); a structure from HTML → `pasted_rich`; from the plain text → `pasted_plain` on the raw string (so the raw path and its count stay exactly the core's `from_plain`); then, unchanged, the alert, the measured height of the canonical text and `Input::PasteText`. Placement, parent, selection, one undo step, cascade and replay are untouched; no core input changes, so the parity fixtures replay unchanged and are never regenerated.

### D6. The editor path

`textExtensions(align, paste?)` gains an optional `paste: { codec: Pick<TextCodec, 'pastedPlain' | 'isMarkedCopy'> }`; the overlay (`overlay.ts`) and the description editor (`PropertiesDialog.tsx`) pass the codec they already hold; `plainExtensions` is unchanged. A ProseMirror plugin `PasteConvert` (in `extensions.ts`) with `handlePaste(view, event)`:

1. reads `text/html` and `text/plain` from `event.clipboardData`;
2. returns `false` (the editor's own paste) when the HTML is the editor's own copy (D7) or when the plain text is a marked copy of shapes (`codec.isMarkedCopy`), so these keep today's behavior;
3. otherwise calls `pastedStructure`; `undefined` → `true` (handled, nothing inserted);
4. sets every paragraph's alignment to `align` (the alignment a new paragraph of that text takes), builds the editor document with `toDoc`, makes a `Slice` open at both ends (`Slice.maxOpen` of the paragraphs' fragment), and dispatches one transaction `replaceSelection(slice)` with `closeHistory` before it, so the paste is its own step of the session's undo; `replaceSelection` of a slice does not apply the stored marks, so the marks of the caret are not given to the pasted text.

The editor's undo inside the session and the one core step at the end of the session are those of `rich-text`; nothing changes in the core. Pasting into a connector label goes through the same plugin (its editor uses `textExtensions` with the centred alignment).

### D7. The editor marks its own copy

So that "A copy made inside a text keeps its headings and alignment" holds while every other HTML is converted, the editor writes a mark on the HTML it puts on the clipboard: a `clipboardSerializer` (a `DOMSerializer` built from the editor schema whose `serializeFragment` adds `data-ttufx-text=""` to every top-level element) in the same `PasteConvert` plugin. The paste handler parses the HTML inertly and treats it as its own when an element carries `data-ttufx-text`. The mark crosses windows (it is in the HTML of the system clipboard). On the board path the mark is ignored: a text copied inside a text and pasted on the board goes through the converter like any HTML (its headings become bold lines). Alternative: trust `data-pm-slice` (rejected: every ProseMirror-based application writes it, Confluence, Linear or GitLab among them, and their headings would then be kept against the owner's rule); a private MIME type (rejected: custom clipboard types are not reliably carried across windows by Chromium).

### D8. Undo and redo

Board: one `PasteText` input, one step, as before (`clipboard`, "A formatted paste is one undo step"). Editor: one transaction after `closeHistory`, one step of the in-session history; the session is one core step (`undo-redo`, "Editing text and resizing are undo steps"). Both have e2e scenarios with undo and redo.

### D9. Vitest gets a DOM for the converter's tests only

The HTML converter is tested by Vitest on real-shaped clipboard samples (Chrome copying a page, Word, Google Docs, Notion, VS Code, Slack), stored as small HTML files in `src/app/text/paste-samples/`. The tests need a `DOMParser`: `jsdom` is added as a **dev dependency** and the test file opts in with `// @vitest-environment jsdom`; every other test stays in `node`. jsdom's parser is `parse5`, which follows the HTML parsing algorithm of browsers, so Word's `<![if !supportLists]>` and Windows' fragment comments parse as in Chromium. The production code passes no parser (Chromium's `DOMParser`). Alternatives: `happy-dom` (rejected: its parser is its own and is less faithful to the HTML algorithm on malformed Office HTML); test through Playwright only (rejected: the brief asks for Vitest on many samples, and a browser per sample is slow). This is a new dev dependency: it is recorded in the decision record for the owner.

The samples are written from the documented shape of each application's clipboard HTML (Google Docs' `docs-internal-guid` wrapper and styled spans, Word's `mso-list` paragraphs and conditional comments, Notion's semantic tags, VS Code's `white-space: pre` block, Slack's `b`, `i`, `s`, `a`, `ul`, `code`, Chrome's serialization of a page selection with inline styles); they were not captured from those applications on this machine. A sample captured later replaces its file and keeps its test.

### D10. The HostAdapter and the shell

No `HostAdapter` function, IPC channel, preload function or menu item changes. The Edit menu's Paste role makes Chromium raise `paste` with the system clipboard's HTML and text, which the page reads from `ClipboardEvent.clipboardData`. The desktop smoke writes HTML and text with Electron's `clipboard.write({ html, text })` from the main process and chooses Paste in the menu (`e2e-desktop/edit-menu.spec.ts`).

### D11. Readings of the brief (choices made without the owner)

- **Headings.** The brief says headings become a bold line "because the format has no sizes per line"; the format does hold headings 1 to 3 (`rich-text`). The brief's outcome is followed: a pasted heading is a bold plain line; the reason is recorded as an open question for the owner.
- **HTML over plain text.** When both are present and the HTML is not a copy of code, the HTML wins; a copy of code falls back on the plain text, which is then read for Markdown (so a Markdown file copied from VS Code is converted, and real code is protected by the "mostly code" rule).
- **Tables.** The whole header line is bold (one `**…**` around the joined cells, the canonical form); empty cells are left out rather than giving ` —  — `.
- **Numbered lines.** HTML lists are numbered from `start`; Markdown numbers stay as typed (Markdown's lazy `1.`, `1.` is not renumbered). `1)` is not a construct.
- **Lines.** Every Markdown line is a paragraph; leading spaces of a non-list line are kept as typed.
- **Images.** A Markdown image is dropped whole, as an HTML image is.
- **Underline in a link.** Dropped (Google Docs underlines every link span; the link is drawn underlined anyway).
- **Editor cut.** No cut and no alert in an open text, as built.
- **Scenario names.** OpenSpec refuses a MODIFIED requirement that drops a scenario name. "HTML is read as its plain text" keeps its name and now covers a copy of code read from its plain text; "HTML without plain text pastes nothing" keeps its name and now covers an HTML that gives no text; "Format characters are pasted as typed" keeps its name with characters that are not Markdown constructs. Their tests in `e2e/clipboard.spec.ts` are edited with the same intention, the reason in the commit message.

### D12. Choices made during apply

- **Code copy on blocks only.** A `white-space: pre` or `pre-wrap` style makes a copy of code only on a block element (`div`, `p`, …). Google Docs writes `white-space: pre-wrap` on every span of a copy; read on spans, every Google Docs copy would have been taken for code and lost its formatting. Inside such a span the white space is still kept as written.
- **Source of a paste.** `pastedStructure` answers `{ text, html }`, `html` saying whether the structure came from the HTML, so that the board sends a structure from HTML to `pasted_rich` and a plain text, raw, to `pasted_plain` (D5).
- **Text decoration.** A `text-decoration` style on an element decides over that element's own tag (`<u style="text-decoration:none">` is not underlined) but never takes away a decoration inherited from an ancestor, as CSS draws it.
- **Line breaks.** A `br` with no paragraph being made gives an empty paragraph (so Google Docs' `<br>` between two paragraphs, and `<p><br></p>`, keep their empty line); a `br` at the end of a paragraph only ends it.
- **Word numbered items.** A Word list paragraph that does not start with a bullet glyph keeps its text, its non-breaking spaces turned to spaces (`1.  Premier`).
- **Redo of a board paste.** The scenario "A formatted paste is one undo step" said the redone free Text is selected; `undo-redo` says undo and redo select nothing. The scenario was corrected to follow `undo-redo`.
- **Removed `plain_text`.** Its glue test moved to `pasted_plain` with the same intention, with a sample line that is not a Markdown construct (`a # Deux`).
- **Desktop smoke.** Electron 45's main-process clipboard writes `ClipboardItem`s; the smoke writes one item holding `text/html` and `text/plain`.

## Risks / Trade-offs

- [A sample written from documentation differs from what an application really puts on the clipboard] → the converter reads only semantic tags and five style properties, which every source uses; the samples are files that can be replaced by captured ones without touching the tests' expectations.
- [A plain text that is not meant as Markdown is converted, e.g. a line starting with `- ` or `1. ` in an email] → the conversion only adds a bullet or keeps the line as typed; marks need matched delimiters at word boundaries, so products and identifiers are untouched; the user can undo the paste in one step.
- [Code that is not "mostly code" by the rule is converted] → fenced blocks are always raw; the rule is in one Rust function with its tests, easy to tune.
- [ProseMirror internals: the clipboard serializer and `Slice` building] → covered by e2e scenarios on the editor's own copy and on undo; the plugin is small and owns no state.
- [jsdom differs from Chromium] → the converter avoids CSSOM and layout; the e2e scenarios run the same function in Chromium on the key samples.
- [A behavior change users relied on: HTML read as plain text] → this is the owner's decision; one undo step reverts any paste.

## Migration Plan

No file format change, no setting. The change ships with the next release; rollback is reverting the merge.

## Open Questions

- Headings: the format holds headings 1 to 3; the owner may prefer `h1`–`h3` (and `#`–`###`) to become headings instead of bold lines. Changing it later touches one mapping in each converter and the heading scenarios only.
