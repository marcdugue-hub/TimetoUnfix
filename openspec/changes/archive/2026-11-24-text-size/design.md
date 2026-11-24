# Design

## Context

See proposal.md for the why. Today the size of a text is a view computation: each kind's `TextSpec` (`crates/board-model/src/definitions.rs`: `min_font`, `max_font`, `auto_font`, `grow`, `line_height`) gives a fixed size or a fit range; the page fits the text (`src/app/text/fit.ts` `fitFontSize`, `layout.ts` `TextLayout.fit`/`needed`/`used`, `spec.ts` `textSpecOf`/`textSpecFor`/`exactText`) and draws it in a `foreignObject` (`src/app/board/scene.ts`, `labelNodes` around line 840), whose inner `div` is `overflow:hidden` for every kind that does not grow (`spec.grow` false). The core has no layout: the page sends the heights it measured (`TextMeasured`, `CommitText.min_height`, `SetFont.min_height`), at the smallest size of the kind, and the core applies them (`editor_text_style.rs` `set_font`: `text_grows` → `exact_text` sets `h = max(min_height, one_line)`, otherwise `h = max(h, min_height)`). Font and text colour are optional fields of `Shape` (`crates/board-model/src/lib.rs`), set by `SetFont`/`SetTextColor` on the only selected shape (`change_text_style`). A connector is a `Shape` with a `connector` member, so its label carries the same fields. The SVG export keeps the `foreignObject`; the PNG replaces it by `<text>` runs read from the browser layout (`src/app/export/text.ts`).

## Goals / Non-Goals

**Goals:**
- One stored field, one pure effective-size function, one core input, one control component reused by every toolbar.
- Today's sizes unchanged when no size is set: the parity fixtures replay unchanged.

**Non-Goals:**
- A size per character or per paragraph (no new mark in `richtext.rs`).
- The document sizes per family (next change `text-size-defaults`; only its hook is prepared here).
- A size control in the shape style bar of a single free shape or in the connector style bar: neither offers a font or a text colour today (D7).

## Decisions

### D1. The model: `Shape.font_size: Option<u16>`, lenient, written as `fontSize`

`font_size` is an optional member of `Shape`, `#[serde(default, skip_serializing_if = "Option::is_none", deserialize_with = "font_size")]`, camelCase `fontSize`, `tsify(optional)` so the page sees `fontSize?: number`. The reader is lenient like `icon_fill` and `slot_ref`: a JSON number is rounded and clamped to `TEXT_SIZE_MIN = 6` .. `TEXT_SIZE_MAX = 200` (constants of `board-model`, exported to the page through the binding so that the bounds live in one place); any other value reads as `None`; the file is never refused. Written as a JSON integer. Format version stays 1. Alternative considered: `f64` with fractional sizes — refused, the step is 1 and a whole number keeps the bytes of a save simple and repeatable.

### D2. One core input: `SetTextSize { changes: Vec<TextSizeChange>, t }`

`TextSizeChange { id: ShapeId, size: Option<f64>, min_height: f64 }`. The page computes, for each element, the target size (the typed value for all; its own value or effective size ± 1 for minus and plus; `None` for Auto) and the height it measured at that target, exactly as `SetFont` carries `min_height`. The core, in a new `editor_text_size.rs` beside `editor_text_style.rs`:
- accepts the input only with no gesture running (`Gesture::Idle`), also while a text is open (the selection is then that shape), like `SetFont`;
- keeps only the ids that are selected or members of a selected group (the expanded selection the composition commands already use) and whose kind has a text part (`definition(kind).text.is_some()`), never by key;
- rounds and clamps each `Some(size)` to 6..200 (bounds enforced in Rust too) and drops a non-finite one;
- applies the height rule of `set_font` with the new size (`text_grows` → exact: `h = max(min_height, one_line_at(size))`; otherwise `h = max(h, min_height)`; a non-finite or non-positive `min_height` is ignored);
- records **one** history entry of `Op::Modify` for every element that changed, and nothing when none changed (same value, Auto on no size, empty list).
Alternative considered: one `size` for the whole selection and a `step: ±1` the core resolves — refused, the core does not know the fitted size of a fitted text (the page does), and the placeholder of an unset element is that fitted size. The list keeps the core free of layout and the session replayable.

### D3. The height rules follow the imposed size in the core

`one_line(kind)` (today `default_size.h`, 20.8 for the free text) becomes `one_line(shape)`: the line height of the kind times the imposed size when the shape holds one (`1.3 × size`), the default height otherwise. It is the floor of the exact height of an auto free text (spec `free-text`: one line at the imposed size). Every other height still comes from the page as data (`TextMeasured`, `CommitText.min_height`, `SetTextSize.min_height`), now measured at the effective size (D4), so the Post-it and the fitted free text grow through the existing `max(h, min_height)` and never shrink, and the auto free text takes its exact height. No core rule reads a font size otherwise.

### D4. One pure effective-size function in `src/app/text/size.ts`

```
effectiveTextSize(shape: Pick<Shape,'fontSize'>, familySize: number | undefined): number | undefined
```
returns the imposed size, else `familySize` (the hook: `documentFamilySize(document, def)` returns `undefined` until `text-size-defaults`), else `undefined`, meaning "the behaviour of the kind". `textSpecFor` (spec.ts) applies it: with a size, it returns the spec of the kind with `minFont = maxFont = size` and a flag `imposed: true`, so that `TextLayout.fit` returns the size, `TextLayout.needed` measures at the size (the measured heights sent to the core follow it), `used` and `extent` lay out at it. `exactText` stops reading `minFont === maxFont` (a Post-it at an imposed size would become exact and shrink) and reads the auto mode instead (`grow && autoFont !== undefined && !textFit`). Every caller (scene, overlay, export, gateway measures) goes through `textSpecFor`, so the board, the open editor and the files share the rule. The module also holds the pure helpers of the control: `parseTextSize(text)` (number → rounded, clamped; otherwise `undefined`), `stepTextSize(current, delta)` (clamped), `shownTextSize(values, effectives)` (`{ value }`, `{ placeholder: n }` or `{ placeholder: '—' }`, and the disabled states of minus and plus). All Vitest-tested.

### D5. No clipping at an imposed size; overflow by the vertical alignment

In `scene.ts`, the `overflow:hidden` of a non-growing label is kept only when the shape holds no imposed size; at an imposed size the `div` has `overflow:visible` (the `foreignObject` already is). `TextLayout.paddingTop` lets the top padding go negative for the middle and bottom alignments when the text is taller than its frame, so the overflow goes below (top), on both sides (middle) or above (bottom), as `text-box` states. A word wider than the box breaks at its edge (`overflow-wrap: anywhere`, as at the smallest size today). The avatar and marker names (`spec.plain`, `white-space:nowrap`, centred) overflow on both sides. The hit area stays the text box (`TextExtent` keeps `min(natural.width, w)`). The PNG path reads the layout of the drawn, unclipped element, so the overflowing lines become `<text>` runs; the SVG keeps the `foreignObject` with `overflow: visible`. Only the Frame scope clips (unchanged).

### D6. One control component, `TextSizeControl`

`src/app/text/TextSizeControl.tsx`: minus (`text-size-minus`), an `<input type="text" inputmode="numeric">` (`text-size-input`, not `type=number`, so that "abc" and "12.6" reach the parser and the browser adds no spinner), plus (`text-size-plus`), Auto (`text-size-auto`, a pictogram from `assets/pictos/`, `aria-pressed`), in a group `text-size`. Props: the shown state of D4 and one callback `onChange(kind: 'set' | 'step' | 'auto', value?)`. The field keeps a local draft; Enter and blur commit through `parseTextSize`; Escape restores the draft and stops propagation; every `keydown` in the field stops propagation so that neither the board shortcuts (Delete, Backspace, arrows, Cmd+Z) nor the TipTap editor see it. The buttons prevent the focus move on `pointerdown` (as the formatting buttons do) so that an open text keeps its caret. The control is placed right after the text colour button in `ShapeToolbar`, `BaseToolbar`, `PostItToolbar` (Post-it and free text), `AvatarToolbar`, `FormattingRow` (full, short connector-label and plain avatar-name variants, which variant read from the definition as today), and after the Group/Ungroup button and a divider in `CompositionPalette` when the selection holds two or more units and one of them carries text. The gateway gains `setTextSize(kind, value)`: it computes the targets per element (D2) from the drawn effective sizes (the `data-fontsize` the scene writes, the overlay's size for an open text), measures each `min_height` at its target through the scene, and sends one `SetTextSize`.

### D7. Where the control lives (choices made on the brief)

- "Toolbars of shapes" is read as the shape toolbar of a Crew, a Forum and a Turf (the toolbars that hold a font today). The shape style bar of free shapes and the connector style bar hold no font or text colour today, so a single free shape or connector gets its size from the formatting toolbar of its open text (its short variant for a connector label, "connectors when they carry a label"). A multi-selection gets it from the composition palette.
- The multi-selection host is the composition palette, the only toolbar shown for two or more units; it is not shown for one selected group alone (that palette holds Ungroup only, and its existing scenarios say "no other button"), so a group alone gets no control. The spec `selection-composition` is added to the brief's list for that reason.
- Minus and plus on a mixed selection step each element from its own value (or effective size); a typed value applies to all; Auto clears all.
- "A text box grows its height" is read as the free text in the fit mode (its box is frozen and grows when its text does not fit); the text box of a label never grows its shape (`text-box`) and overflows.
- The Auto button shows a pictogram, not the word "Auto": every toolbar of this project has "no visible word" scenarios; its accessible name is "Automatic size" / "Taille automatique".
- The placeholder of a single element is its drawn paragraph size (the fitted size of a fitted text, 16 or the fit for a free text, 8 for a name, 14 for a connector label).

### D8. Copy, paste, duplicate

The clipboard and duplicate copy whole `Shape` values (spec `shapes`: "copied, pasted, duplicated, saved and opened whole"), so `font_size` travels with no new code; the tasks add guard tests (Rust `clipboard.rs`, e2e `clipboard.spec.ts`).

### D9. HostAdapter

Nothing goes through the shell: no HostAdapter, IPC or preload change. The save, open and export paths carry the field through the existing codec and drawing. The change is not touchy (`npm run test:desktop` is not required).

### D10. Existing tests that the spec change alters

Edited with the same intention, the reason in the commit: `e2e/connector-label.spec.ts` or `e2e/rich-text.spec.ts` › "The label toolbar holds the short set of controls" (the size control between the text colour and bold); `e2e/base-toolbar.spec.ts` › "The Base toolbar holds the font and text color buttons" (the last controls); `e2e/avatars.spec.ts` › "The toolbar appears on selection" and "No formatting toolbar for a name" (the size control). Any other existing test that counts the buttons of a toolbar this change extends is edited the same way and listed in the apply notes. The parity fixtures are not regenerated: no recorded session sets a size, and the measures of an element with no size are unchanged; a replay failure is a bug, not a reason to regenerate.

### D11. Decision record

`docs/decisions/0091-text-size.md` (next free number; check at apply) records D1, D2, D4 and D7, with its row in `docs/decisions/README.md`.

## Risks / Trade-offs

- [Measure parity between the page and the core] → the core only applies heights the page measured at the effective size; `one_line` is the only size-dependent rule in Rust and is unit-tested at 10, 16 and 30. The replay fixtures run in `cargo test` and in Chromium.
- [`exactText` change makes a Post-it shrink or a free text stop shrinking] → Vitest tests on `exactText` for the Post-it, the auto and the fitted free text, with and without a size, before the change.
- [Overflowing text upwards with a negative padding breaks the edit overlay alignment] → the overlay uses the same `paddingTop`; an e2e checks the board and the open editor draw the same lines (text-style › "The board, the editor and the export draw the same size").
- [Keys typed in the field reach the board (Backspace deletes the shape) or the TipTap editor] → `stopPropagation` on `keydown` in the field and an e2e (text-style › "A key typed in the field does not reach the board").
- [Blur after Enter commits twice] → a second commit of the same value is a no-op in the core (no step), covered by the undo tests.
- [A very large size (200) in a narrow box breaks every word] → accepted: the user imposed it; words break at the edge and nothing is cut.

## Migration Plan

None: an older file reads with no size and draws as before; the format version stays 1. Rollback is removing the field: a file with `fontSize` opened by an older build ignores the unknown member (serde default) and fits again.

## Open Questions

None.

## Apply notes (choices made during the apply step)

- Sizes are seeded in the e2e tests through the e2e hook (`seed`), which the core reads with the
  same lenient reader as a file; the file path itself is tested in `e2e/document-file.spec.ts`.
- `documentFamilySize()` takes no argument yet: the next change gives it the document and the
  definition it needs.
- The Base toolbar places the size control right after the text color, before the marker button
  (the marker stays last, spec `base-marker`).
- The minus, plus and Auto buttons use the Lucide pictograms `minus`, `plus` and `a-large-small`
  (`assets/pictos/ui-text-size-*.svg`).
- The element without text of "An element without text is left alone" is a star of the
  Investment Horizon in the e2e test (no text part, like an image, and no asset to seed).
- Existing tests edited for the wider toolbars (design D10): post-it, free-text, shape-toolbar,
  base-toolbar, avatars, rich-text, connector-label and selection-composition tests that list,
  count or name the buttons of a toolbar; two selection-composition tests whose click point on the
  outline of a Base is now under the wider toolbar of the selected Crew click the bottom of the
  outline instead.
- A changed size redraws the shape: the size is part of the content key of the scene.
