# Proposal

## Why

The fill and the border of a Post-it are one placeholder pair of the editor (`#fff3a0` and
`#d9c24a`, `crates/board-model/src/definitions.rs`): a pale yellow that `unfix/` does not define.
In a workshop the user sorts notes by color — facts, ideas, risks, decisions — and the usual
Post-it colors are yellow, pink, green, blue, orange and grey. One color per Post-it, chosen on
the note itself, and a border that keeps the sheet readable on the board.

## What Changes

- A Post-it carries an **optional color**, one of six pastel colors: Yellow (the default of the
  kind), Pink, Green, Blue, Orange and Grey. The color is a field of the shape written only when
  the Post-it leaves the default, so a document written before this change opens unchanged in the
  yellow of today, drawn exactly as it is, and the format version stays 1.
- The text toolbar of a Post-it gains a **Color sub-menu**, before the Font button, showing the
  current color and opening the **secondary palette** of `sub-palettes` with the six swatches.
  The palette closes on a choice, on Escape and on a press elsewhere, works with the keyboard, and
  a choice is **one undo step**.
- The **border of a colored Post-it** is a tone of its fill slightly darker than it, computed from
  the fill and drawn with it; the border of a Post-it left at the default stays the border of its
  kind.
- The six colors keep **black text readable** (at least 7:1 against `#1f1f1f`) and the color is
  chosen apart from the font and the text color, which it never changes (see `text-style`).
- The color belongs to the shape: **duplicate, copy and paste** keep it, **save and open** keep it,
  and the clipboard and the file carry it as they already carry the fill of a Base.
- The table of definitions says how the fill of a shape and the fill of its kind combine — a kind
  keeps its own fill (a Crew, a Forum, a Turf), takes the fill of the shape alone (a Base), or
  takes the fill of the shape over the default color of the kind (the Post-it) — so that the
  drawing reads a definition and never the name of a kind.
- The free text shares the toolbar of the Post-it and keeps its two sub-menus: no color button,
  no fill for a text.

## Capabilities

### New Capabilities

None: the color of a Post-it is a behaviour of the Post-it, of the reusable palette it opens and
of the file that carries it, in capabilities that already exist.

### Modified Capabilities

- `post-it`: the text toolbar holds the Color sub-menu before the Font button ("Selecting one
  Post-it shows its text toolbar"), and two requirements are added: the six colors with their
  palette, their border and their contrast, and the color belonging to the shape.
- `text-style`: a new requirement keeps the fill color of a Post-it apart from its font and its
  text color, so that a color never hides the text.
- `clipboard`: a new requirement says that a duplicate, a copy and a paste keep the color of a
  Post-it, as the file and the disc color already have theirs.
- `shape-toolbar`: the reusable secondary palette names the new Post-it color palette and its
  `data-testid`.
- `shape-definitions`: the Post-it is drawn in the fill of its shape when it holds one, over the
  default fill and border of its kind.
- `document-file`: a new requirement for the fill of a Post-it in the file: written only when set,
  read back character for character, default yellow for a file written before, repeatable save.
- `undo-redo`: a new requirement for one undo step per change of the color of a Post-it.

## Impact

- `crates/board-model`: a new property of a kind's style (how the fill of a shape and the fill of
  its kind combine), set on the four Bases, the Post-it, the avatar and the free text, with its unit
  tests; the Post-it row keeps its default colors and no document field changes.
- `crates/board-core`: the fill command of the Base becomes the fill command of any kind that takes
  a fill from its shape (`SetBaseFill` becomes `SetFill`), so the Post-it shares the helper, the
  history entry and the "nothing changes when the value is unchanged" rule of the Base; new unit
  tests for the Post-it, the refused kinds and the one-step rule.
- `crates/board-wasm`: nothing but the regenerated bindings (`src/core-pkg` is git-ignored).
- `src/app`: `scene.ts` and `figure.ts` (the fill of the shape, the computed border, the shadow),
  `gateway.ts` (the text session carries the current color and the default color of the kind),
  `PostItToolbar.tsx` (the Color button, shown for a Post-it only), a new palette component built
  on `SubPalette`, `IconButton` and `FillSwatch`, `colors.ts` (the entries of the palette, five
  colors and the default) and `src/i18n/en.ts` with `fr.ts` (the button, the palette and the six
  names).
- Tests: new Playwright scenarios in `e2e/post-it.spec.ts`, `e2e/text-style.spec.ts`,
  `e2e/clipboard.spec.ts`, `e2e/document-file.spec.ts`, `e2e/undo-redo.spec.ts` and
  `e2e/shape-definitions.spec.ts`; two existing assertions of the Post-it toolbar (the list of its
  button ids and its count) follow the third button, with the same intention; new Vitest tests for
  the color table and the darker tone. No parity fixture changes: no rule of interaction moves.
- No file-format bump, no new entry in the archive, no shell-dependent part: nothing goes through
  the `HostAdapter`, the preload, the IPC handlers, the application menu or the Electron windows.
- The automatic legend and the export are not built yet (`docs/open-questions.md`) and are not
  concerned by the color of a note.
