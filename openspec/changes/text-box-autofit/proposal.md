# Proposal

## Why

Since `text-box`, the box of a label (Base, Turf, Crew, Forum) and of an avatar name is the whole text area of the shape until the user moves or resizes it: the outline a click selects fills the area, and its eight handles sit on the edges of the area, so the first thing the user has to do to place a label is to shrink the box. The owner wants the box of a shape that the user never moved to hug the text, so that a label can be moved at once, while a box the user placed keeps behaving exactly as `text-box` says. The brief is issue #71 and its decisions are followed exactly.

## What Changes

- **Auto mode**: a shape that carries no `textBox` field lays its label (or its avatar name) out in a box computed from the text, the **tight box of the text**, never stored: the text laid out the way the kind lays it out today — same font fit, same wrapping width limit, the default text area of the kind (`TextSpec.area`, which avoids the pictogram and the disc) — measured, then bounded to the letters, anchored where the text sits in that area (top left of the area for a left-aligned kind, top centre for a centred kind and the vertical bars, centred under the disc for an avatar name), at least the minimum size of `text-box` and never larger than the default area. The text does not move when the box tightens, because the tight box reproduces the layout of the area (design D2).
- **Manual mode**: the first move or resize of the box stores the four numbers of the tight box as the `textBox` of the shape, so the box keeps its size and stops following the text; a shape with a `textBox` keeps every rule of `text-box`. The box is one gesture and one undo step, as before.
- **Refresh**: the auto box follows the text whenever the stored text, the font or the size of the shape changes, at the end of the first edit at the latest; the reset button ("Reset text position", fr "Replacer le texte") removes `textBox` and gives the auto box back, and it is still shown only when the shape carries a text box, so a box that hugs its text shows no reset button.
- **The click on the text selects the tight box** of a single selected shape, which is therefore small and movable at once; an empty text still has no box to select.
- **The measure stays data**: the page measures the drawn text and reports it through the existing `Input::TextExtent`, and the core computes the box from it (decision 0013: no callback, and a replay has no layout engine). A recorded session keeps replaying without a browser.
- **Scope**: the labels of Base, Turf, Crew and Forum, and the name of an avatar. Not the Post-it nor the free text: their text is their box. The Base label in marker mode, if a later change adds one, follows the same rule because the rule reads the definition of the kind.
- The `text-box` tests that assume the box fills the area are edited with the same intention, and the reason is written in the commit; every manual-box scenario of `text-box` keeps passing.

## Capabilities

### New Capabilities

None: the text box already exists; only the box of a shape that has no stored one changes.

### Modified Capabilities

- `text-box`: the new requirement "A shape without a text box hugs its text"; "The text box of a shape is an optional field" says what the absence of the field means now; "A click on the text of a single selected shape selects its text box" selects the tight box; "Dragging inside the text box moves it" and "The eight handles resize the text box" store the tight box on the first gesture; "The text is fitted to the text box and never grows the shape" states that the auto mode keeps the fit of the default area; "The name of an avatar has a text box under its disc" makes the default the tight box of the name; "A shape with a text box offers to reset it" returns to the auto mode.
- `rich-text`: the text stored at the end of an edit session is what the label draws and what the box hugs, so leaving an edit tightens the box and moves no letter.
- `shape-icons`: the default text area of a label is the layout area of the auto box; the fit of a shape without a text box is the fit of that area.
- `avatars`: the default field of a name is the tight box of the name, centred under the disc and inside the 96-unit field.
- `base-toolbar` and `shape-toolbar`: the reset button belongs to a stored text box, so a box that hugs its text shows none.
- `document-file`: a shape in auto mode writes no `textBox` field, and an opened shape recomputes its box from its text.
- `clipboard`: a copy of a shape with no text box keeps no box and hugs its own text where it is pasted.

## Impact

- **Model**: no new field, no change to `crates/board-model`; `textBox` keeps its meaning and the format version stays 1.
- **Core**: `crates/board-core/src/textbox.rs` gains the pure auto box (`area`, `auto`, `resolved`), `cargo test`; `editor_text_box.rs` uses the resolved box for the outline, the press, the handles and the seed of the first gesture, and `reset_text_box` returns to the auto mode; `editor_avatar.rs` keeps the name extent as hit area and reads the auto box for the name; `editor.rs` (and `editor_avatar.rs`) ask for the extent of the only selected label, with the width and the height of the shape in the key; `delta.rs` carries the resolved box of the selected text box instead of a boolean.
- **Page**: `src/app/text/measure.ts` and `layout.ts` measure the used rectangle of the laid-out text (the box it hugs); `src/app/board/gateway.ts` reports it through `textExtent` without a new command; `src/app/board/scene.ts` draws the text box outline and its handles from the box the core gives. The labels themselves are drawn in the default area while the box is auto, so no drawing rule changes.
- **Dictionaries**: no new word; the reset button keeps its names of `text-box`.
- **No change** to the `HostAdapter`, the shell, the file format version, the workspace fixtures of the earlier changes (no fixture stores a text box), the camera or the paint order.
- A decision record in `docs/decisions/` (next free number, 0034) at apply time.
