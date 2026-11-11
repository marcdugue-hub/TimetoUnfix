# Proposal

## Why

A text pasted from a web page, Word, Google Docs, Notion, Slack or a Markdown file loses all its formatting today: the board reads `text/plain` only and writes every format character after a backslash, so `**bold**` stays asterisks and a bold heading copied from a page lands as a plain line. Since `text-marks` the text format holds bold, italic, underline, strikethrough, links and bullets; the owner decided on 2026-11-04 (issue #148) that a paste keeps the formatting the format can express, and only that.

## What Changes

- **Two sources of formatting**: the `text/html` of the clipboard, and Markdown syntax in a plain text. Both are converted to the text format of the core (`rich-text`); nothing else of the source is kept.
- **Kept**: bold, italic, underline (tags and the inline styles Google Docs and Word put on spans), strikethrough, links of the schemes `http`, `https` and `mailto`; bulleted lists as flat bullets (a nested item becomes a flat bullet); numbered lists as plain lines starting with their number and a period; headings (HTML `h1` to `h6`, Markdown `#` to `######`) as bold lines; tables (HTML and Markdown pipe tables) flattened to one line per row, cells joined by ` — `, the header row in bold.
- **Dropped**: colors, fonts, sizes, backgrounds, images inside the HTML, scripts, styles, classes, attributes and every other tag (its text is kept). The HTML is read with a parser into an inert document, never written into the live page, and the conversion cannot fail.
- **Markdown detection**: a plain text is read as Markdown only when it holds at least one construct (`**x**`, `__x__`, `*x*`, `_x_` at word boundaries, `~~x~~`, `[t](u)`, a `- `, `* ` or `+ ` bullet, a `#` heading, a pipe table, a numbered line). A text with a fenced code block or made mostly of code is pasted raw, as today; an isolated `*` or `_` (a product, a `snake_case` name) is never converted.
- **Where**: pasting on the board (the free Text of `paste-external`) and pasting into a text open for editing go through the same conversion and give the same text. The application's own copy of shapes keeps priority over everything, a picture keeps priority over a text, the 10 000-character cut and its message stay on the board paste, and a copy made inside an open text and pasted into another open text keeps what the editor holds (headings and alignment included).
- **BREAKING** (behavior): a clipboard with HTML is no longer read as its plain text only, a clipboard with HTML and no plain text now pastes its converted text, and a plain text holding Markdown is no longer pasted as typed. Three scenarios of `clipboard` and one rule of `free-text` change accordingly.
- One paste is one undo step, on the board and inside an open text.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `clipboard`: modified "Pasting what this application did not copy" (the source of the text: HTML or plain text, the cut counted on the drawn characters, HTML without plain text, the modified scenarios); added "A pasted HTML keeps the formatting the text format can hold" and "A pasted Markdown text is read as formatting".
- `rich-text`: added "A formatted text pasted into an open text is converted like a paste on the board".
- `free-text`: modified "A free text can be created by pasting a text" (the pasted text carries the converted formatting instead of every character as typed).

## Impact

- Core (`crates/board-core/src/richtext.rs`, or a sibling module `paste.rs` of `board-core`): a pure Markdown reader (detection, code test, inline and block constructs, pipe tables) giving a `RichText`, and the cut of a `RichText` at 10 000 drawn characters; `from_plain` kept for the raw path. Tested by `cargo test`, no browser, no clock, no random.
- WASM binding (`crates/board-wasm`): the pasted plain text and the pasted structure, each giving `{ text, cut }`, and the structure of a plain text for the editor; `plain_text` replaced.
- Page: a new pure HTML converter in `src/app/text/` (parser `DOMParser` into an inert document, types only from `src/core-pkg`), `paste-plan.ts` carrying the HTML, `gateway.ts` choosing the source, `TextCodec` gaining the paste functions, a paste handler in the editor extensions (`extensions.ts`), the editor's own copy marked so that it keeps its default paste.
- Tests: `cargo test` for the Markdown reader and the cut; Vitest for the HTML converter on real clipboard samples (Chrome, Word, Google Docs, Notion, VS Code, Slack) under a DOM environment; Playwright `e2e/paste-markdown.spec.ts`, the modified scenarios of `e2e/clipboard.spec.ts` and `e2e/free-text.spec.ts`, and one desktop smoke of the Edit menu's Paste (`e2e-desktop/edit-menu.spec.ts`).
- Dependencies: `jsdom` as a dev dependency only, for the Vitest DOM of the HTML converter's tests (design D9). No runtime dependency.
- No `HostAdapter`, IPC or preload change: the Edit menu's Paste is a role that raises the DOM `paste` event with the system clipboard, HTML included. Touchy (paste and the native paste path): the gate runs with `--desktop`.
- File: no new field, no format version change.
- Docs: a decision record `docs/decisions/0079-paste-markdown.md` (next free number) and its row, written during apply.
