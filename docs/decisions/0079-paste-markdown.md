# 0079 — Paste Markdown: a pasted text keeps the formatting the format can hold

- **Date**: 2026-11-11
- **Status**: Accepted pending the owner's review (owner's brief of issue #148); see "To check by the owner"
- **Change**: `paste-markdown` (issue #148, UI batch 2026-11-05)
- **Builds on** the paste of a foreign text of `paste-external`, the text format of `rich-post-it`
  (one grammar in the core, `richtext.rs`) and the strikethrough and links of `text-marks` (0078).

## Context

A text pasted from a web page, Word, Google Docs, Notion, Slack or a Markdown file lost all its
formatting: the board read `text/plain` only and wrote every character of the format after a
backslash. The owner decided on 2026-11-04 that a paste keeps the formatting the text format can
express, and only that, from two sources: the HTML of the clipboard and Markdown in a plain text.

## Decisions

1. **Two sources, one choice.** The application's own copy of shapes keeps priority, then a
   picture, then a text. For a text, the HTML wins when it is not a copy of code and gives a text
   that is not blank; otherwise the plain text is read (Markdown when it holds a construct, as
   typed otherwise). The choice is one pure function of the page, `pastedStructure`
   (`src/app/text/paste.ts`), called by the board paste and by the paste into an open text, so the
   same clipboard gives the same text on both paths.
2. **Markdown in the core.** `crates/board-core/src/markdown.rs`, `read_markdown`: pure, no
   dependency, rules narrower than CommonMark (every line a paragraph; delimiters at word
   boundaries only, so `2*3*4` and `snake_case_name` stay as typed; flat bullets; numbered lines kept
   as typed; headings and table headers as bold lines; pipe tables flattened with ` — `; images
   dropped; links of `http`, `https`, `mailto` only). Detection and reading are one pass: `None`
   when no construct is found, when a fence is present, or when at least half of the lines look like
   code. `richtext.rs` gains the shared tail: `cut` (10 000 drawn characters, the markers not
   counted), `from_pasted_plain`, `from_pasted_rich` (normalized again, so a link of another scheme
   is dropped whatever the page did) and `pasted_plain_structure`. A text with no construct gives
   exactly what `from_plain` gave. The WASM `plain_text` is replaced by `pasted_plain`,
   `pasted_rich` and `pasted_plain_structure`.
3. **HTML in the page.** `src/app/text/paste-html.ts`, `htmlToRichText`: `DOMParser` into an inert
   document, a walk of the nodes (no `innerHTML`, no CSSOM, never attached to the page), its own
   reader of the `style` attribute (`font-weight`, `font-style`, `text-decoration`, `white-space`,
   `mso-list`), the dropped elements of the spec, lists, Word list paragraphs, headings, tables,
   white space as a browser collapses it, and a catch-all that turns any failure into an empty
   text. Types only from `src/core-pkg`.
4. **The editor.** A `PasteConvert` plugin in `textExtensions` (Post-it, free text, labels,
   connector labels, the description): the converted structure, every paragraph given the
   alignment of a new paragraph of that text, inserted as a slice open at both ends in one
   transaction after `closeHistory` (one undo step inside the session, no marks of the caret). Its
   clipboard serializer writes `data-ttufx-text` on the HTML the editor copies, so a copy made
   inside a text keeps the editor's own paste (headings and alignment included), in this window or
   another; a copy of shapes is pasted as its plain text. The avatar name keeps its plain paste.
5. **No change to the file, the host or the core inputs.** The board paste still sends one
   `PasteText`, so the parity fixtures replay unchanged; the Edit menu's Paste of the desktop app
   raises the DOM `paste` event with the HTML of the system clipboard (checked by a desktop smoke).
6. **A dev dependency.** `jsdom` 29.1.1, for the Vitest tests of the HTML converter only (a DOM
   parser that follows the HTML parsing algorithm, so Word's conditional comments parse as in
   Chromium); the test file opts in with `// @vitest-environment jsdom`, every other test stays in
   `node`. No runtime dependency. The clipboard samples in `src/app/text/paste-samples/` (Chrome,
   Word, Google Docs, Notion, VS Code, Slack) are written from the documented shape of each
   application, not captured; Biome leaves that folder out.

## Readings of the brief (design D11 and apply)

- **Headings.** The brief says a heading becomes a bold line "because the format has no sizes per
  line"; the format does hold headings 1 to 3. The outcome of the brief is followed.
- **HTML over plain text**, except a copy of code, which falls back on the plain text (so a
  Markdown file copied from VS Code is converted).
- **Tables**: the whole header row is bold; empty cells are left out.
- **Numbered lines**: HTML lists count from `start`; Markdown numbers stay as typed.
- **Underline in a link** is dropped (a link is drawn underlined anyway).
- **No cut and no alert in an open text**, as built before.
- **Code copy**: a `white-space: pre` style makes code only on a block element. Google Docs puts
  `white-space: pre-wrap` on every span; read on spans, every Google Docs copy would have been
  taken for code and lost its formatting.
- **A redone paste selects nothing**: the scenario "A formatted paste is one undo step" said the
  redone free Text is selected, which contradicts `undo-redo` (undo and redo select nothing). The
  scenario was corrected at apply.

## To check by the owner

- Headings: `h1`–`h3` (and `#`–`###`) could become headings of the format instead of bold lines
  (one mapping in each converter and the heading scenarios).
- The samples of the HTML converter are written, not captured: a sample captured from each
  application can replace its file and keep its test.
- The "mostly code" rule (half of the lines ending in `;`, `{`, `}` or indented by a tab or four
  spaces) may take a short note with a semicolon at the end of a line for code.
