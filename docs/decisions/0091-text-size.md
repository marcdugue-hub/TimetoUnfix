# 0091 — An imposed text size per element

- **Date**: 2026-11-24
- **Status**: Accepted pending the owner's review (owner's decisions of 2026-11-22, issue #195)
- **Change**: `text-size` (issue #195, UI batch 2026-11-22)
- **Builds on** the font and the text colour of a shape (`text-style`), the fit of a text
  (`src/app/text/fit.ts`), the text box (`text-box`) and the composition palette
  (`selection-composition`).

## Context

No size was stored: each kind's text part gives a fixed size or a fit range, and the page fits the
text to its box. The owner wants to impose a size on the text of an element from the toolbars that
offer a font or a text colour, with "no value" keeping today's behaviour.

## Decisions

1. **One stored field, `Shape.font_size: Option<u16>`, written as `fontSize`.** One size per
   element (the whole text), in document units, a whole number from 6 to 200 (`TEXT_SIZE_MIN`,
   `TEXT_SIZE_MAX` in `board-model`). Read leniently: a number is rounded and brought back within
   the bounds, anything else reads as none and the file is never refused; written only when set,
   so the format version stays 1. No mark in the text format; headings stay relative (2em, 1.5em).
2. **One core input, `SetTextSize { changes: [{ id, size, min_height }] }`.** The page computes
   the target of each element (the typed value for all, its own size or drawn size plus or minus
   one, none for Auto) and the height it measured at that target; the core keeps the selected ids
   whose kind has a text part (the members of a selected group are in the selection), rounds and
   clamps, applies the height rule of the font (`one_line` of a shape at a size is 1.3 times the
   size), and records one history entry, none when nothing changes. Accepted while a text is open.
3. **One effective-size rule, `effectiveTextSize` in `src/app/text/size.ts`.** The imposed size,
   else the size of the family in the document (the hook `documentFamilySize`, nothing until the
   change `text-size-defaults`), else the behaviour of the kind. `textSpecFor` applies it (the
   range of the kind becomes that one size, flagged `imposed`; `exactText` keeps the growth of the
   mode it replaces), and every caller (board, open editor, measures sent to the core, exports)
   reads `textSpecFor`.
4. **An imposed size is never clipped.** At an imposed size the label is drawn with
   `overflow: visible`; the vertical alignment decides where it overflows (below, both sides,
   above: a negative offset becomes a negative top margin, a padding is never negative); a plain
   name (avatar, marker) is centred on its box and overflows on both sides. The Post-it and the
   free text grow through their existing rules. The SVG copies the drawing; the PNG reads its
   unclipped layout.
5. **One control, `TextSizeControl`**: minus, a text field (`inputmode=numeric`), plus and an Auto
   button with a pictogram (Lucide `minus`, `plus`, `a-large-small`), right after the text colour
   in the toolbars of a Post-it, a free text, a Crew, a Forum, a Turf, a Base (before its marker
   button), an avatar, an open text (full, connector-label and avatar-name rows), and after Group
   and a divider in the composition palette when two or more units are selected and one carries
   text. Enter and the loss of the focus apply a typed value, Escape drops it, keys typed in the
   field stay in it. The shape style bar of a single free shape and the connector style bar hold
   no control: they offer no font today (a free shape and a connector label get the size from the
   toolbar of their open text).

## Consequences

- A document written before reads and draws unchanged; the parity fixtures replay unchanged.
- The toolbars are three buttons and a field wider; tests that count their buttons were updated.
- The next change (`text-size-defaults`) fills the family hook without touching the callers.
