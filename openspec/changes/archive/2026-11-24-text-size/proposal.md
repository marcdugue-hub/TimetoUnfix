# Proposal

## Why

The size of a text is never chosen today: each kind gives a fixed size or a fit range (unFIX labels fit 8..14, avatar and marker names 8, free shapes 8..16, Post-it 8..72, free text 16 or 8..72, connector labels 14). A workshop board often needs a title larger than the fit gives, or a set of Post-its with one readable size. The owner decided (issue #195, 2026-11-22) to let the user impose one size per element from the text toolbars, the fit staying the default.

## What Changes

- An optional `fontSize` field on every element that carries text, in document units, whole, from 6 to 200, held by the element and never in the text (no new mark of the text format). Headings stay relative (H1 2em, H2 1.5em of the element's size).
- One effective size rule, a pure function used by the board, the text overlay and the exports: the element's value; otherwise the document value of its family (hook prepared for the next change `text-size-defaults`, returning nothing for now); otherwise today's behaviour, unchanged.
- An imposed size is fixed, never fitted. When the text does not fit, the elements that already grow, grow (the Post-it and the fitted free text in height, the auto free text through its wrapped height); the others (Base, Turf, Crew and Forum labels, free shape labels, avatar names, Base marker names, connector labels) draw the text beyond their box, visible and never clipped, on the board and in the exports.
- A text size control — minus, a numeric field, plus and an Auto button — in every toolbar that offers a font or a text color today: the shape toolbar, the Base toolbar, the Post-it and free text toolbar, the avatar toolbar, the formatting toolbar of an open text (the short toolbar of a connector label and the toolbar of an avatar name included); and in the composition palette for a multi-selection, where it applies to every selected element that carries text and shows "—" when their sizes differ. Step 1, bounds 6..200, a typed value clamped and applied on Enter or blur, Escape cancels the typing; with no value the field shows the effective size as a greyed placeholder.
- Each click on minus or plus, each typed commit and each Auto is one undo step.
- Copy and paste, duplicate, save and open keep the value; an older file reads with no value. The core stores and validates the value (6..200 in Rust too); the measured heights it receives follow the imposed size, so that growing elements grow through the existing mechanism.
- Labels and tooltips in French and English ("Taille du texte" / "Text size").

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `text-style`: the imposed text size of an element, the effective size rule, the size control, the multi-selection, the copy and paste; today's sizes when no value is set.
- `rich-text`: the formatting toolbar and the short toolbar of a connector label hold the size control.
- `text-box`: a label or an avatar name at an imposed size is drawn beyond its box and never cut.
- `free-text`: an imposed size replaces the 16 of the auto mode and the fit of the fit mode; its toolbar holds the size control.
- `post-it`: an imposed size replaces the fit; the Post-it grows to hold its text at that size; its toolbar holds the size control.
- `avatars`: the avatar toolbar and the toolbar of the open name hold the size control; the name is drawn at the effective size, beyond its box when imposed.
- `unfix-shapes`: the labels of the unFIX shapes and the name of a Base marker take an imposed size and overflow visibly.
- `shapes`: the label of a free shape takes an imposed size.
- `connectors`: the label of a connector is laid out at its effective size, 14 by default.
- `shape-toolbar`: the shape toolbar holds the size control.
- `base-toolbar`: the Base toolbar holds the size control after the text color.
- `selection-composition`: the composition palette holds the size control when the selection carries text.
- `export`: an imposed size is exported as drawn, the overflowing text included.
- `document-file`: the `fontSize` field travels in the file.
- `undo-redo`: a change of the text size is one undo step.
- `i18n`: the size control is named in both languages.

## Impact

- `crates/board-model` (the `font_size` field of `Shape`, its lenient reader), `crates/board-core` (a `SetTextSize` input, the history entry, the height rules of a growing kind at an imposed size), `crates/board-wasm` (binding), `src/app/text/` (the effective size function, the fit and the measures, the formatting row), `src/app/board/scene.ts` (no clipping of an imposed label), the toolbars (`ShapeToolbar`, `BaseToolbar`, `PostItToolbar`, `AvatarToolbar`, `CompositionPalette`, `FormattingRow`), `src/app/export/` (the overflow drawn), `src/i18n/`.
- No HostAdapter, IPC or preload change. The file format version stays 1. The parity fixtures replay unchanged (no recorded session sets a size).
