# Proposal

## Why

The PRD promises post-its with formatted text, resizable, with the text fitted to the note (`docs/prd.md` §4, `docs/open-questions.md`). The board cannot do any of it: a shape holds only a box, there is no edit mode, no text, and no resize gesture. Text is also the next risk the architecture has to prove (`docs/decisions/0011-core-spike-findings.md`, "Risks carried": rich text and post-it auto-fit), and the Titles and text shapes, the Crew labels and the people names will all reuse what is built here. The behaviors to match are already catalogued from tldraw (`docs/research/tldraw-ergonomics.md` §4 resize, §6 text and edit mode) and measured in the first spike (`docs/decisions/0008-tldraw-spike-findings.md`, R2): this change turns them into scenarios on our own engine.

## What Changes

- **A Post-it kind.** A fourth row in the table of definitions, free role (hit on its whole surface, no parent, no footprint), in front of every other kind, with a palette button. It is created, moved, deleted and undone like any other shape.
- **Edit mode.** Double click on a post-it, or Enter with exactly one post-it selected, opens it for editing; Escape or a click outside leaves and keeps the text. A newly created post-it opens straight away. One edit session is one undo step; undo inside the session belongs to the text editor.
- **Formatted text.** Bold, italic, underline, headings 1 to 3, bullet items, links, and the alignment of each paragraph (left, center, right), with the usual shortcuts and a formatting toolbar shown above the post-it for as long as it is open.
- **A text format of our own, inspired by Markdown** (owner's decision): the text of a shape is one string in `document.json`. `**bold**`, `*italic*`, `++underline++`, `# ` `## ` `### ` headings, `- ` bullets, `[text](url)` links, and a leading `::left::`, `::center::` or `::right::` per paragraph (no marker means left). The grammar is owned and validated by the Rust core, so the file does not depend on the editor library; the page only converts between that structure and the editor.
- **Auto-fit.** The font size is the largest whole size from 8 to 72 px at which the text fits the box. It is derived, never stored, and does not flicker. When the text does not fit even at 8 px, the post-it grows in height (owner's decision): the stored height is a minimum, the growth is part of the same undo step.
- **Resize.** Eight handles around a selected resizable shape, with Shift to keep the ratio, Alt to resize from the center, Escape to cancel, one gesture as one undo step. The mechanism is generic; only the post-it opts in for now. The Base, the Crew bar and the Turf keep their size until a later change specifies resize with their rules (non-overlap, footprint, members).
- **Text in the file.** A shape may carry a `text`. It round-trips through the `.ttufx` file exactly. Old files and fixtures stay valid.
- **Text controls in French and English.**

Not in this change (each is its own later change): free text and title shapes, post-it colors, connectors, numbered lists and nested lists, images in text, copy and paste of rich text, resize of the Base, Crew bar and Turf, rotation, resize of several shapes at once, export of the text, spell checking options, a way to choose another font.

## Capabilities

### New Capabilities

- `post-it`: the Post-it kind, creation into edit mode, entering and leaving edit mode, one edit session as one step, auto-fit of the font, growth in height, display of the formatted text.
- `rich-text`: the text format (grammar, canonical form, round trip), the formatting commands, shortcuts and formatting toolbar, links, the translation of the controls.
- `shape-resize`: the eight handles, modifiers, cancel, minimum size, the opt-in by definition, one step per gesture.

### Modified Capabilities

- `shape-definitions`: the Post-it is a defined kind (palette lists four buttons, default size, style, layer); a definition may declare that its kind carries text and can be resized.
- `undo-redo`: a text edit session and a resize are undo steps; leaving an edit session that changed nothing is not.
- `document-file`: a shape's text travels in the file; a document without text still opens.
- `i18n`: the text controls are translated and the unFIX-term rule is unchanged ("Post-it" is not translated).
- `board-core`: replay covers text edits and resizes; the page draws the text of the document.

## Impact

- **Rust**: `board-model` gains `Shape.text` (optional, default none) and, in `ShapeDef`, a text specification (font bounds, padding, line height) and a resizable flag; a Post-it row. `board-core` gains the rich text module (parse, canonical serialization, normalization, structured form for the page), edit mode as session state, the resize gesture, and new `Input` variants (commit of a text session, text measure as data). `Delta` reports the shape being edited. The determinism guard covers the new modules. No new crate and no new library on the Rust side.
- **WASM binding**: calls to convert a text string to its structure and back, regenerated types.
- **Page**: TipTap (MIT, permitted by decision 0010) behind a new `src/app/text/` module, an overlay for the editor, a drawn selection with handles in the scene, text drawn in the post-it, text measurement. `HostAdapter` gains one call, to open a link outside the page.
- **Dependencies**: `@tiptap/core`, `@tiptap/pm`, `@tiptap/starter-kit` and the underline and link extensions, pinned. The WASM size and the bundle size are measured and recorded.
- **Tests**: e2e files for the three new capabilities and extensions of `shape-definitions`, `undo-redo`, `document-file`, `i18n` and `board-core`; `cargo test` for the grammar (round trip, escaping, a property test) and the resize rules; a new recorded fixture; Vitest for the editor adapter.
- **Docs**: new `docs/decisions/0013` (text format, edit mode, auto-fit placement), `docs/prd.md` (sequencing), `docs/open-questions.md` (answered and new questions), `AGENTS.md` if layout or commands change.
- **Inputs**: `docs/research/tldraw-ergonomics.md` §4, §6, §7; `docs/decisions/0008` (R2, R3), `0010`, `0011` (C6), `0012`; `unfix/02-lire-le-schema.md` (layering, rank of the front layer).
