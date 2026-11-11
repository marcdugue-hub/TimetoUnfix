# 0078 — Text marks: strikethrough, and links drawn in the palette

- **Date**: 2026-11-11
- **Status**: Accepted pending the owner's review (owner's brief of issue #147); see "To check by the owner"
- **Change**: `text-marks` (issue #147, UI batch 2026-11-05)
- **Builds on** the text format of `rich-post-it` (one grammar in the core, `richtext.rs`), the
  shared palette of `shape-toolbar` and the SVG and PNG export (spec `export`).

## Context

The coming `paste-markdown` change turns pasted Markdown into formatted text. Two everyday marks
could not be held faithfully: the strikethrough had no form, and the link, which the format held
since `rich-post-it`, was drawn in a blue outside the shared palette and showed its address
nowhere while edited. The owner decided on 2026-11-04 how the format and the drawing take both.

## Decisions

1. **The strikethrough in the grammar.** `~~x~~`, read like `++x++`: a pair of tildes opens or
   closes the mark, a single tilde is a character, an empty pair is its characters, and the read
   never fails. `Run.strike` (serialized `strike`, absent reads as `false`, optional on the
   TypeScript side). The fixed order from the outside is link, underline, strikethrough, bold,
   italic. Every literal tilde is written `\~` (one rule per character, as for `*` and `+`). The
   file format does not change; a text that held `~~x~~` as characters before now reads struck
   (accepted, the letters are kept).
2. **The editor.** A local `strike` mark (`Mark.create`, no new dependency) that renders `s`,
   parses `s`, `del`, `strike` and a line-through style, has no keyboard shortcut
   (Cmd/Ctrl+Shift+S stays Save As, Cmd/Ctrl+Shift+X stays Export) and no input or paste rule, so
   `~~x~~` typed stays text. Like bold, italic and underline it is continued by what is typed at
   its end; a link is not. A strikethrough button (Lucide `strikethrough` 0.563.0, ISC; "Barré",
   "Strikethrough") follows underline in the full row (Post-it, free text, labels, the description
   of the document); the short row of a connector label keeps bold, italic and underline.
3. **The drawing.** `.rich-text s { text-decoration: line-through }`, shared by the board, the
   editor and the measure: the line takes no room and the color of the text it crosses. A link is
   `#0470a5` (Blue strong of the shared palette) and underlined, whatever the text color. In the
   editor the element of a link carries its address as `title`, the browser's tooltip.
4. **The export.** The SVG needs nothing new (the `s` element and the `.rich-text` rules are
   copied; the address of a link is stripped as before). The PNG path gives each SVG text run the
   decoration lines of all the ancestors of its text node up to the root of the text, because CSS
   decorations propagate and are not inherited. Chromium draws the SVG decoration across the
   positioned spaces of a run (checked by the PNG scenario), so no drawn rectangle is needed.
5. **The link behavior of the brief.** The brief describes the link as if the format did not hold
   it ("no toolbar button to create one", "does nothing on click"). Read as what this change adds:
   no new link button (one exists since `rich-post-it`), and a plain click follows nothing, in the
   editor (new scenario) and on the board (existing scenario). The link button, its address field
   and the opening with the accelerator key held (`desktop-shell`, "Links open outside the
   application") are kept unchanged, because removing them would touch `desktop-shell` and the
   desktop smoke, which the brief excludes.
6. **A scenario corrected at apply.** "The text of a link keeps its marks" expected the "!" typed
   after `[**un** ~~deux~~](https://unfix.com)` to be plain. Since the strikethrough is continued
   like the other marks and the link is not, the "!" is outside the link and struck:
   `[**un** ~~deux~~](https://unfix.com)~~!~~`. Making the strikethrough not continued would stop
   the button with a collapsed caret from striking more than the first typed character.

## To check by the owner

- Whether the opening of a link with the accelerator key held should be removed, as the wording of
  the brief suggests (a small follow-up change: the gateway's `openLinkAt`, one `rich-text`
  scenario, `desktop-shell`).
- The strikethrough continued after a struck word (decision 6), as bold, italic and underline are.
- No strikethrough button in the short toolbar of a connector label (a label still draws one it
  holds).
- The place of the strikethrough in the fixed order (after underline, before bold).
