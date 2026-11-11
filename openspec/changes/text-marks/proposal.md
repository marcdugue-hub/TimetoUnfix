# Proposal

## Why

The coming `paste-markdown` change turns pasted Markdown into formatted text. Two marks of everyday Markdown cannot be held faithfully by the text format today: the strikethrough has no form at all, and the link, which the format already holds, is drawn in a blue that is not a tone of the shared palette and shows its address nowhere while the user edits it. The owner decided on 2026-11-04 (issue #147) how the format and the drawing take both marks, so that the paste can land on a format that already holds them.

## What Changes

- **Strikethrough**, a new mark written `~~text~~`, with the rules of the other marks: one fixed order of the marks from the outside to the inside (link, underline, strikethrough, bold, italic), nesting, a canonical form, a reading that never fails (an unmatched `~~` and a single `~` are the characters they are, a literal `~` is written after a backslash), and a round trip without loss.
- **A strikethrough button** in the formatting toolbar of a text, right after underline, with an open-license pictogram (Lucide `strikethrough`, ISC, recorded in `assets/README.md` and `assets/pictos/README.md`), a name and a tooltip in French and in English. It toggles the mark like the other mark buttons and, as part of the edit session, is undone with it. There is **no keyboard shortcut**: Cmd/Ctrl+Shift+S stays Save As and Cmd/Ctrl+Shift+X stays Export. Typing `~~x~~` stays plain text, like the other inline markers. The button is in the full row (Post-it, free text, labels of Bases, Turfs, Crews, Forums and free shapes, the description of the document); the short toolbar of a connector label keeps the set the owner fixed (design D7).
- **The line through is drawn** in the open editor, on the board and in the SVG and PNG exports, in the color of the text.
- **Links**: the format already holds `[text](url)` with the schemes `http`, `https` and `mailto` (any other scheme keeps the text and drops the link). This change draws a link in the **Blue strong tone** of the shared palette, `#0470a5`, underlined, whatever the text color; keeps every other mark inside the text of a link (strikethrough included); shows the address of a link as a **tooltip** when the pointer rests on it in the open editor; and states that a plain click on a link, in the editor or on the board, follows nothing. The export draws a link as underlined `#0470a5` text and keeps no address in the file, as before.
- **Copy and paste**: a duplicate, a copy and a paste of shapes keep both marks in their text, and a piece of formatted text copied inside an open text and pasted into another open text keeps both marks.
- The existing link button, its address field and the opening of a link with the accelerator key held are **unchanged** (design D1 records why, against the wording of the brief).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `rich-text`: modified "Text is stored as one string in a Markdown-inspired format" (the strikethrough form and its place in the fixed order), "A formatting toolbar while editing" (the strikethrough button), "Links" (the Blue strong color, the marks inside a link, the tooltip, a plain click in the editor), "The description of the document uses the formatting of a text" (the row lists the strikethrough); added "Strikethrough" (the mark, the button, no shortcut, the drawing, the undo).
- `text-style`: modified "The text color is chosen among the fifteen swatches and Automatic" (a link is drawn `#0470a5` whatever the text color, the line through takes the text color).
- `export`: added "The marks of a text are exported as drawn".
- `clipboard`: added "A copy keeps the marks of a text".
- `document-properties`: modified "The description is formatted with the text toolbar" (its row lists the strikethrough). Not in the list of the brief: the row of the description is the row of the text toolbar, and this requirement names its buttons (design D7).

## Impact

- Core (`crates/board-core/src/richtext.rs`): `Run.strike: bool` (serialized `strike`, absent reads as `false`), the `~~` reader, the writer in the new order, `~` escaped and escapable, the normalization of neighbours. `canonical`, `read` and `write` keep their signatures; the page receives the field through the generated types.
- Page: `src/app/text/html.ts` (an `s` element between `u` and `strong`), `convert.ts` (the mark both ways), `extensions.ts` (a local `strike` mark with no shortcut and no input or paste rule, and the address of a link as the `title` of its element in the editor), `controls.ts` and `FormattingRow.tsx` (the button), `rich-text.css` (the line through, the link color `#0470a5`), `src/app/export/text.ts` (the PNG path draws the line through and the underline of every ancestor mark), `src/app/icons/` (the pictogram), `src/i18n/` (two words).
- Assets: `assets/pictos/ui-text-strike.svg` (Lucide `strikethrough`, ISC) and its rows in `assets/pictos/README.md` and `assets/README.md`.
- File: no new field, no format version change. A text that held `~~` as plain characters before this change now reads as a strikethrough (design D3).
- No `HostAdapter`, IPC, preload or menu change; no new npm or Cargo dependency. Not touchy: the desktop smoke is skipped (the opening of links, which the desktop smoke covers, is unchanged).
- Tests: `cargo test` first (`crates/board-core/tests/richtext.rs`), then Vitest (`html`, `convert`, controls, i18n, icons, export text), then Playwright (a new `e2e/text-marks.spec.ts`, and the edited link color scenario of `e2e/text-style.spec.ts`).
- Docs: decision record `docs/decisions/0078-text-marks.md` and its row, written during apply.
