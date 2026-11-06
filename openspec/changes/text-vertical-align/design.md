# Design

## Context

- A label (Base, Turf, Crew, Forum) is laid out in its text box: the box the user gave it (`textBox`, fractions of the shape) or, in the auto mode, the tight box that hugs the text, computed by `textbox::auto` from the measured letters and anchored at the top of the default text area of its kind (`text-box`, decision 0034). The text is always at the top of that area (V4, `shape-icons`).
- The font and the text color are shape fields, optional, written only when set, applied with one command each, one undo step each, copied with the shape (`text-style`, `undo-redo`, `clipboard`, `document-file`). The vertical alignment is the same kind of choice and reuses that machinery.
- The definition table (`crates/board-model/src/definitions.rs`) holds a `TextSpec` for each kind that carries text (font range, area, default paragraph alignment, `grow`, `plain`, `placement`). "A new unFIX shape is a new row; rules read the role, never the key" (AGENTS.md).
- The text toolbar (`src/app/text/TextToolbar.tsx`, `FormattingRow.tsx`) is shown while a text is open, for a Post-it, a free text, a label and the name of an avatar (plain), and the description of the document uses the same row (`document-properties`).
- See `proposal.md` for the motivation and the owner's decisions (issue #134).

## Goals / Non-Goals

**Goals:**

- A per-shape vertical alignment (`top`, `middle`, `bottom`) for the kinds that opt in, default `top` for every kind, stored only when it differs from the default.
- One drawing rule, shared by the board, the editor overlay and the exports, so that the three agree.
- One click on the control is one undo step.

**Non-Goals:**

- No alignment for a Post-it, a free text (their height follows their text) or the name of an avatar (one line under its disc).
- No horizontal change, no change of the rich-text format, no new keyboard shortcut, no control in the toolbars of a selected shape.
- No alignment of a Base drawn as a marker (its name sits below its ring, `base-marker`).
- No new unFIX knowledge: the placement of a text inside a shape is a choice of practice and the editor encodes no rule (`unfix/02-lire-le-schema.md` establishes no spacing or alignment rule).

## Decisions

### D1. Data: a value, an optional field on the shape, an opt-in on the definition

`board-model` gets `VerticalAlign { Top, Middle, Bottom }` (serialized `top`, `middle`, `bottom`). `Shape` gets an optional `vertical_align`, serialized `verticalAlign`, skipped when absent, like `font` and `textColor`. `TextSpec` gets an optional `vertical_align: Option<VerticalAlign>`: `None` means the kind offers no choice (the Post-it, the free text, the name of an avatar, and any future kind that does not opt in); `Some(d)` means it offers the choice and `d` is its default. All the label rows of the table (Base, Turf, Crews, Forums) say `Some(Top)`, which is their present behavior, so no existing document or drawing changes. A kind of `shapes-core` only has to say `Some(...)`. Rules read the definition, never the key.

Alternatives: a boolean "offers" beside a global default (rejected: a future kind could want `Middle` by default); a field inside `TextBox` (rejected: the auto mode stores no box, and the alignment must survive a reset); a marker in the rich-text string, like `::center::` (rejected: the alignment is a choice of the shape and the format of `rich-text` does not change, same reason as the font).

### D2. The field is written only when it differs from the default

Choosing the default of the kind removes the field (as System and Automatic do for the font and the color); choosing another value writes it. The effective alignment is `shape.vertical_align` or the default of the kind. A document with no choice is therefore written byte for byte as before. A value the model does not know (a file written by hand or by a newer version) is ignored on reading, the default applies, and it is not written back: this differs from the font, whose key is a free string; here the set is closed and a wrong word would otherwise refuse the file. A shape of a kind that does not opt in ignores the field.

### D3. The frame and the place of the text block

The vertical alignment places the block of lines of the label inside its **frame**: the text box when the shape carries one, the default text area of the kind when it does not. With `h` the height of the block (the lines at the fitted size, with the padding of the kind on each side, as the tight box measures it) and `H` the height of the frame: the block starts at the top of the frame for `top`, at `(H - h) / 2` for `middle`, at `H - h` for `bottom`; a block taller than its frame (a text cut at the smallest size) starts at the top, so a cut text is cut at the bottom as today. The fit does not depend on the alignment: the font size and the line breaks are those of the frame, the horizontal alignment is that of each paragraph.

This is "within the box" as the owner asked (`text-box` and decision 0034): the alignment is meaningful where the frame is larger than the text, which is the default area in the auto mode and any box the user enlarged.

Alternative: align in the whole inner box of the shape. Rejected: it would invent a layout per kind (the pictogram, the disc and the house take the bottom of most kinds, `shape-icons`), it would contradict "the default of each kind is its present behavior" for the area, and the user already moves the box over the pictogram when he wants it there.

### D4. The auto mode keeps hugging the text, where the text sits

The tight box is computed from the same measured rectangle, with the same width rule; only `y` changes: the top of the default area for `top` (today), `area.y + (area.h - h) / 2` for `middle`, `area.y + area.h - h` for `bottom`, with `h` the tight height. So the text lays out exactly where it is drawn, the box still hugs it, the box is still never stored and refreshing it is still no undo step. The first move or resize of the box stores the tight box as the manual box (decision 0034): the box hugs the text, so the text does not move, the alignment is then visible only inside a box the user enlarged. The reset gives the auto box back and keeps the alignment (it is a field of the shape, not of the box).

The core computes the box `y` (Rust, `textbox::auto`, tested with `cargo test`); the page places the text block with the same formula in one small module (`src/app/text/valign.ts`, tested with Vitest) used by the scene, the overlay and the export. An e2e scenario checks that the two agree (the letters lie inside the outline of the box for each value).

### D5. One command, one undo step, the rule of the font

`Input::SetVerticalAlign { id, value }` sets or removes the field (D2), is refused (no change, no step) for a kind that does not opt in, for a Base drawn as a marker, and when the value is already the effective one. It is one history step, recorded when it is made, whether the text is open or not, exactly as `Input::SetFont` (`text-style` and `undo-redo` state the rule; this change does not differ from it, and the added scenarios repeat it for the new choice). Like every input it is relayed by the gateway as data and recorded for replay (decision 0013); no parity fixture holds it, so no fixture is regenerated.

### D6. The control

Three icon-only buttons in `FormattingRow`, after the left, center and right buttons and a divider, in a group `data-testid="text-valign"` (`role="group"`, named), buttons `text-valign-top`, `text-valign-middle`, `text-valign-bottom`, each a real `button` with `aria-pressed` for the effective value, a tooltip and an accessible name from `src/i18n/`, activated by click, Enter or Space and reached by Tab like the other buttons. They are shown only when the open text is a label of a kind that opts in: the gateway puts `verticalAlign` (the effective value) in the toolbar session, absent for a Post-it, a free text, the name of an avatar, a marker and the description of the document. Pressing one keeps the edit mode, the selection and the caret (the other buttons' rule), shows the result in the editor at once (the overlay uses the same placement as the scene), and the toolbar keeps its place. No shortcut is added: the text toolbar shortcuts are not touched, so the change is not touchy.

### D7. Pictograms

Three pictograms, `ui-text-valign-top.svg`, `ui-text-valign-middle.svg`, `ui-text-valign-bottom.svg`, from Lucide (ISC) `align-vertical-justify-start`, `align-vertical-justify-center` and `align-vertical-justify-end`, copied into `assets/pictos/` with a row each in `assets/pictos/README.md` and a line in `assets/README.md`. They are not the glyphs of the composition palette (`align-start-horizontal`, which aligns shapes). If those exact Lucide names are not available offline at apply time, the pictograms are drawn for the project in the style of the existing three-line glyphs (original work, MIT OR Apache-2.0) and the rows say so. Never Microsoft Office icons.

### D8. Export and copy

The SVG export reads the drawing of the shapes from the one path of the board (`export`), except the text, which `src/app/export/text.ts` lays out; it gets the same placement (D4, the shared module), so the SVG and the PNG rasterized from it draw the label where the board does. The copy needs no new code in principle: the field is part of the `Shape` that duplicate, copy and paste already clone and serialize; the tasks verify it with tests first.

### D9. Shell-dependent parts

None. No `HostAdapter` function, no IPC channel, no preload change, no menu entry and no packaging change: the change is in the model, the core, the page and the exports. The desktop smoke is therefore not part of the gate.

### D10. Assumptions of the brief

- The three values and their order (top, middle, bottom) are the owner's; `top` is the default of every kind because the label is anchored at the top today.
- The avatar name is outside the list of the brief (Base, Turf, Crews, Forums, free shapes) and is one line under its disc: no control.
- Tooltips: "Align text to the top" / "Align text to the middle" / "Align text to the bottom" in English and "Aligner le texte en haut" / "au milieu" / "en bas" in French; the group is named "Vertical alignment" / "Alignement vertical". The words of the interface are the owner's to adjust.

## Risks / Trade-offs

- [The default area of a Base is the band under its top (`insets(50, 100, 280, 100)`), so `bottom` puts the text at the bottom of that band, not at the bottom of the circle] → That is the text frame of the kind (`shape-icons`); a user who wants the text lower enlarges or moves the box, and the alignment then applies inside it. Recorded in the decision record so the owner can ask for a larger frame later.
- [On a 44-unit bar the three places differ by a few units] → The scenarios use a taller frame (a Base, a Turf, a vertical Crew, a Forum) for the measurable moves and the bar for the default.
- [The core and the page compute the same formula twice] → Both are pure arithmetic with a unit test each, and an e2e scenario checks that the tight box encloses the drawn letters for each value.
- [A text taller than its frame stays top-aligned whatever the choice] → Stated in the spec; avoids a negative offset that would cut the first line.
- [The tight box now depends on the alignment, so a stale box could be drawn after a change] → The extent is dropped and recomputed when the field changes, like when the font changes (decision 0034, D6); a scenario checks the outline after each choice.

## Migration Plan

None: the field is optional, absent reads as the default of the kind, the format version stays 1. An older application opening a newer file ignores the unknown field of the shape (the codec already tolerates unknown fields). Rollback is removing the field.

## Notes of the apply step

What the apply step decided or found, where it differs from the plan above (decision record
`docs/decisions/0065-text-vertical-align.md`):

- **D5, no id.** `Input::SetVerticalAlign { value }` acts on the only selected shape, as `SetFont`
  and `SetTextColor` do; the text toolbar has no other way to name the shape.
- **D4, no refresh of the extent.** The measured rectangle of the letters does not depend on the
  alignment, so the extent is kept when the field changes; the shape is marked changed and the
  outline and the tight box are computed from the extent and the field. Nothing to drop.
- **D3, the height of the block.** The page places the block with the height of its line boxes
  (`TextLayout.block`: the height the fit measures, plus the padding), not with the height of the
  letters the tight box hugs. The two differ by the leading above the first line, so a middle choice
  leaves equal space above and below the lines, and the tight box still encloses the letters.
- **D7, the pictograms** come from Lucide 0.563.0 (`lucide-react` found on the machine); the other
  Lucide pictograms of the project are 0.517.0 or 1.55.0, and the README rows say which.
- **D8, the exports** need no code: the SVG keeps the `foreignObject` of the drawing, whose top
  padding the scene moves, and the PNG is rasterized from the same element. The tests are guards.
- **"Showing the toolbar is no step".** Opening an empty label for the first time writes the centre
  marker of its kind, a step of the text that exists today; the literal scenario (create, open,
  leave, undo gives no Turf) cannot hold, and the test checks that opening a label that was opened
  before adds no step. The scenario of the delta spec is worth a wording fix at the archive step.
- **Order of the tasks.** Tests of the page that need the buttons were moved after the placement:
  the placement was driven first through the e2e hook that seeds `verticalAlign` (groups 4 and 5,
  and the file scenarios that only need a placement), then the control (6.2 and 6.3) came with the
  Playwright tests of groups 2.3, 3.3 and 3.4 that press the real buttons, so that no test stays red
  across several commits. Rust tests live in `crates/*/tests/` (and the model tests of group 1 in a
  new `crates/board-model/tests/`) rather than inline, so that a test commit touches a test file.
