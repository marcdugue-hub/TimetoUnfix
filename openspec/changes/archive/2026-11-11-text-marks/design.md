# Design

## Context

The text format is owned by the core (`crates/board-core/src/richtext.rs`): `read` is total, `write` is canonical, and the page never parses the string; it asks the gateway for the structure (`RichText` of `Paragraph` of `Run`) and gives one back. A `Run` carries `bold`, `italic`, `underline` and an optional `link`. The page turns the structure into HTML for the board and the measure (`src/app/text/html.ts`) and into a TipTap document for the editor (`convert.ts`, `extensions.ts`); the drawn text is a `foreignObject` of that HTML (`scene.ts`), styled by `rich-text.css`. The SVG export clones the drawn groups and copies the `.rich-text` rules of the page (`richTextCss(pageRules())`), strips the address of every `a` (`export/shapes.ts`), and the PNG path replaces each text `foreignObject` by SVG `<text>` runs read from the live layout (`export/text.ts`), which today reads only the decoration of the direct parent of a text node.

The link mark already exists since `rich-post-it` (2026-10-20): the format `[text](url)`, the schemes `http`, `https`, `mailto`, the link button of the toolbar with its address field, and the opening of a link with the accelerator key held, through `HostAdapter.openExternal` (also used by the help dialog), checked again by the desktop shell (`desktop-shell`, "Links open outside the application"). It is drawn `#1a5fb4`, a blue outside the shared palette of `shape-toolbar` (validated 2026-11-04).

## Goals / Non-Goals

**Goals:**

- A strikethrough mark in the one grammar of the core, with the same guarantees as the other marks (total read, canonical write, round trip), tested in `cargo test` first.
- The strikethrough drawn identically in the editor, on the board, in the SVG and in the PNG.
- The link drawn in the palette's Blue strong tone, with its address visible in the editor, and the guarantees of the brief (schemes, marks inside, no following on a plain click) written down as scenarios.

**Non-Goals:**

- Turning pasted Markdown or HTML into formatted text on the board (`paste-markdown`).
- A way to create a link other than the existing link button and the stored format.
- Removing or changing the opening of a link with the accelerator key (see D1).
- A strikethrough button in the short toolbar of a connector label (see D7).

## Decisions

### D1. The brief and the existing link behavior

The brief (issue #147) describes the link as if the format did not hold it: "no toolbar button to create one in this change", "does nothing on click (no navigation, no host work)". The format, the link button, the address field and the opening with the accelerator key have existed since 2026-10-20 and are specified in `rich-text` ("Links") and `desktop-shell` ("Links open outside the application"), with e2e and desktop tests.

Choice: read the brief as describing what **this change adds**, not as removing what exists. This change adds no link button (none is needed: one exists), and a **plain** click follows nothing, in the editor (new scenario) and on the board (existing scenario). The opening with the accelerator key held stays.

Why: removing it would change `desktop-shell` and the desktop smoke, which the brief excludes ("Specs expected to change: `rich-text`, `text-style`, `export`, `clipboard`"; "Touchy: no (desktop skipped)"), and it would delete working tests. Keeping it is reversible by a later change; removing it is not cheap to undo.

Alternative considered: drop the accelerator click (and leave `openExternal` to the help dialog). Rejected for the reasons above; recorded as an open question for the owner.

"Links come from `paste-markdown` and from typing the Markdown form": typing the Markdown form is read as writing it in the stored text (a file, a document text), not as an input rule of the editor, because `rich-text` already states that inline markers typed in the editor stay text ("Inline markers typed stay text"); the same holds for `~~`.

### D2. The core: `Run.strike` and the `~~` grammar

- `Run` gains `strike: bool`, `#[serde(default, skip_serializing_if = "std::ops::Not::not")]` and `#[cfg_attr(feature = "ts", tsify(optional))]`, so that the generated type is `strike?: boolean`: the page code and the tests that build runs without it still typecheck, and a missing field reads as `false`. Every `Run` literal of the workspace gets `strike: false` (or `..Run::default()`). The file format does not change: a text is stored as its string.
- Reader: `Kind::Strike`; a run of `n` tildes is handled like a run of plus signs (`pluses`): each pair closes a strikethrough on top of the stack or opens one, a single remaining tilde is a character. An empty pair (`~~~~`) is its characters (the existing `close` rule). `~` joins `escapable`.
- Writer: `Mark::Strike` between `Underline` and `Bold` in `marks_of`, so the order from the outside is link, underline, strikethrough, bold, italic; `~~` opens and closes it; `literal` escapes `~` like `+`. `same_marks` compares `strike`.
- Tests: the existing generators (`random_structure`, `random_source`) gain the strikethrough and the tilde atoms, so the round-trip properties (`reading_what_was_written_gives_back_the_structure`, `writing_what_was_read_gives_back_the_canonical_string`, `a_string_of_any_form_becomes_canonical_in_one_step`, `the_reader_never_fails_on_any_string`) cover every combination of the five marks.

Alternative: escape a tilde only when it would form a pair. Rejected: the writer escapes every `+` and every `*` for the same reason; one rule per character is simpler to keep canonical.

Parity: the page has no codec of its own; it calls the core through the gateway, so the page and the core cannot disagree. The replay fixtures hold no tilde (checked), so they replay unchanged.

### D3. Compatibility of existing texts

A text written before this change never escaped `~`. A text that holds `~~x~~` as plain characters (typed before this change) now reads as a strikethrough, and a single `~` is written `\~` the next time the text is written. Accepted: the format is the application's own, `~~` typed as characters is rare, and nothing is lost (the letters stay). No migration, no format version change.

### D4. The editor: a local `strike` mark

`extensions.ts` gains a mark made with `Mark.create` from `@tiptap/core`, named `strike`, parsing `s`, `del`, `strike` and `text-decoration: line-through`, rendering `s`, with a `toggleStrike` command, **no keyboard shortcut** and no input or paste rule.

Alternative: `@tiptap/extension-strike`. Rejected: a new dependency for fifteen lines, and its default shortcut (Mod-Shift-S) collides with Save As and would have to be removed anyway.

`convert.ts` maps `run.strike` to and from the `strike` mark, between underline and bold. `html.ts` renders `<s>` between `<u>` and `<strong>`, so the board, the measure and the editor share one structure and one stylesheet; `rich-text.css` gains `.rich-text s { text-decoration: line-through; }`. The line through takes no room, so the fit and the line breaks do not change.

### D5. The link: color, tooltip, click

- `rich-text.css`: `.rich-text a { color: #0470a5; }`, the Blue strong tone of the palette table (`shape-toolbar`). The palette table of the page stays the source of the value in the tests; the stylesheet holds the literal, with a comment naming the swatch.
- Tooltip: the `Link` extension of the editor is extended with a `title` attribute rendered from `href`, so the element of a link in the editor carries `title="<address>"`; the browser shows it as a tooltip. The board's drawn text gets no title (the brief asks for the overlay; the board drawing stays as it is).
- Click: the editor's `Link` is already configured with `openOnClick: false`; the new scenario guards it.

### D6. Export

- SVG: nothing to add in the export code for the strikethrough: the `s` element is cloned with the group and the `.rich-text s` rule is copied with the other rules. The address of a link is already stripped; its color comes from the copied rule.
- PNG (`export/text.ts`): the decoration of a text node is the union of the `text-decoration-line` of its ancestors up to the `.rich-text` root (CSS decorations are propagated, not inherited, so the direct parent of a text node inside `<s><strong>` reports none). Each SVG `<text>` run gets `text-decoration` with the lines found. If Chromium does not draw an SVG decoration across the positioned spaces of a run (the PNG scenario checks the gap between two words), the run's line is drawn as a thin `rect` of the text color at the decoration position read from the font metrics; the letters stay text either way. Chosen at apply, recorded in the decision record.

### D7. Where the button is offered, and the short toolbar

`controls.ts` adds `strike` to the mark group of the **full** row, after `underline`; the short row of a connector label keeps the set the owner fixed in `connector-label` (bold, italic, underline), because the brief does not name the label and that set was an explicit decision. A label that holds a strikethrough (from a file today, from `paste-markdown` later) still draws it, since the drawing does not depend on the toolbar.

The description of the document uses the same `FormattingRow`, so it gets the button: `document-properties` ("The description is formatted with the text toolbar") names the buttons of its row and is modified accordingly, although the brief does not list it.

The pictogram is Lucide `strikethrough` (ISC), copied into `assets/pictos/ui-text-strike.svg` at a pinned Lucide version, with a row in `assets/pictos/README.md` and in the summary of `assets/README.md`, a key in `src/app/icons/keys.ts`, and the same icon test as the vertical alignment glyphs. Names: `text.strike` = "Strikethrough" (en), "Barré" (fr). The help dialog lists shortcuts; the strikethrough has none, so it gets no row.

### D8. Undo

No new history mechanism: the button runs an editor command inside the edit session, so the editor's own history undoes it while the text is open, and the core records the whole session as one step when it closes (`undo-redo`, "Editing text and resizing are undo steps").

### D9. Clipboard

Shapes: the text travels as its string; nothing changes in the clipboard codec. Inside an open text: ProseMirror writes the selection as HTML and reads it back with the schema, so the `strike` mark (parsing `s`) and the `link` mark come back; the core normalizes the result at the end of the session (dropping a link of another scheme). The scenarios guard both paths.

### D10. Shell

No `HostAdapter`, IPC, preload or menu change. The only host function involved, `openExternal`, keeps its behavior and callers (D1).

### D11. Choices made where the brief is silent

- Place of the strikethrough in the fixed order: after underline, before bold (the two decorations together, outside the font marks).
- A single `~` is a character; every literal `~` is written escaped (D2).
- The line through takes the color of the text it crosses (the link color inside a link).
- Strikethrough is not added to the short toolbar of a connector label (D7).
- The link tooltip is in the editor only (D5).
- Decision record number: `0078-text-marks`.
- Found at apply: the PNG path needs no drawn rectangle for the lines (D6): Chromium draws the SVG `text-decoration` of a run across its positioned spaces, as the PNG scenario checks; the run takes the lines of every ancestor of its text node.
- Found at apply: the link tooltip is a `title` attribute of the editor's `Link` mark, rendered from `href` and never parsed (D5).
- Found at apply: the strikethrough is continued like the other marks (inclusive), and a link is not (`inclusive: false` since `rich-post-it`). A character typed right after a struck link text is therefore struck and outside the link. The scenario "The text of a link keeps its marks" expected `…(https://unfix.com)!`; it is corrected to `…(https://unfix.com)~~!~~` rather than making the strikethrough non-inclusive, which would stop the button with a collapsed caret from striking more than one typed character.

## Risks / Trade-offs

- [The owner meant to remove the accelerator click on links] → D1 keeps it and flags it; a small follow-up change can remove it (gateway `openLinkAt`, one `rich-text` scenario, `desktop-shell`).
- [A text with `~~` typed before this change becomes struck] → accepted (D3); the letters are kept and the user can remove the mark with the button.
- [Chromium draws SVG `text-decoration` per glyph and leaves the gaps of positioned spaces bare in the PNG] → the PNG scenario detects it, D6 has the fallback.
- [The generated `Run` type changes] → `strike` is optional on the TypeScript side (D2), so existing code and tests keep compiling; `convert.ts` and `html.ts` are updated under test.

## Migration Plan

None: no file format change, no setting. Rollback is a revert of the change; texts written with `~~` would then read as plain characters with their escapes kept as typed.

## Open Questions

- Does the owner want the opening of a link with the accelerator key removed, as the wording of the brief suggests (D1)? The answer does not change this change's tasks; it would be a follow-up change touching `desktop-shell`.
