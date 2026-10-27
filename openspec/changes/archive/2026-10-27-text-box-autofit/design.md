# Design

## Context

See `proposal.md` — Why, and `specs/` for the requirements. The state that shapes the approach:

- A shape with no `textBox` resolves its text box to `TextSpec.area` (the insets of its kind, which avoid the pictogram and the disc) through `crates/board-core/src/textbox.rs::resolve` and, on the page, through `src/app/text/area.ts::textArea`. The scene draws the text in that area, the overlay edits there, and `text-box` draws the outline and the eight handles on it, so a click on the label of a selected shape selects a box as large as the area.
- The core has no layout (decision 0013). It already receives two kinds of measure as data in the recorded log: `Input::TextMeasured` (the height a text needs at the smallest size, for a grown Post-it and a resize) and `Input::TextExtent` (the space the letters of a name take, for the hit test of an avatar). `Delta.measure` lists the shapes the page must measure, and the gateway answers in the same task, so no frame is painted between the question and the answer.
- The first measure of a label is not needed for the drawing: an auto label must be drawn exactly as today (the brief: the text does not jump when the box tightens), and only the box — outline, handles, hit test and the seed of the first gesture — needs the tight geometry.
- `text-box` already stores the four numbers of a box on the first move or resize (`start_moving_text_box`, `press_on_text_box_handle` seed `default_box`), so a manual box never shrinks back and one gesture is one undo step.
- `unfix/02-lire-le-schema.md` establishes no spacing or alignment rule ("Not established"): the position of a label stays the user's choice, and the auto box encodes no unFIX constraint, only the layout the kind already gives.

## Goals / Non-Goals

**Goals:**
- The box of a shape that carries no `textBox` is the tight box of its text, computed from a measure, never stored, never an undo step.
- The layout of the text is unchanged: the auto box is the box in which the text lays out exactly as it does in the default area.
- One gesture turns the auto box into a manual box with the same four numbers, so the user can move a label at once and nothing jumps.
- The rule lives in the core, pure and covered by `cargo test`; the page only measures and draws.

**Non-Goals:**
- No new shape field, no change to the file format, no new document setting, no format version bump.
- No text box on a Post-it or a free text (their text is their box); no auto box on an empty text.
- No new unFIX constraint: the tight box may cover the pictogram, as `text-box` already allows for a manual box.
- No change to the fit algorithm, to the fonts, to the padding or to the wrapping of a label.
- No new i18n word, no new pictogram, no toolbar button.

## Decisions

### D1: The measure is data, the box is a rule of the core

A new measure reaches the core through the existing `Input::TextExtent { id, text, width, height }`, extended to labels: the page reports the used rectangle of the text laid out in the **default area** of the kind, at the fitted size, in document units (D3). The core keeps it as transient state beside the extent it already keeps for an avatar name, and `crates/board-core/src/textbox.rs` computes the auto box from it:

```rust
/// The text area of a shape in document units from its origin: the insets of a label, the field
/// under the disc for an avatar (today's `area_of`, made public).
pub fn area(shape: &Shape) -> Rect;

/// The tight box of a text from the measured rectangle of its letters, in document units.
/// `None` for a shape that carries a text box, for an empty text and for a kind whose text grows
/// its shape (a Post-it, a free text).
pub fn auto(shape: &Shape, measured: (f64, f64)) -> Option<Rect>;

/// The box of a shape in document units: the stored one, the tight box of an auto label from the
/// measure, or the default area when no measure is known yet.
pub fn resolved(shape: &Shape, measured: Option<(f64, f64)>) -> Rect;
```

No callback (decision 0013 stays), no layout in the core, and a recorded session replays with no browser: the measure is in the log, and a session recorded without it falls back to the default area (D10).

### D2: The tight box, and why the text does not move

`auto(shape, (mw, mh))` is:

| Part | Value |
|---|---|
| width | `clamp(mw + 2 * padding, MIN_W, area.w)` |
| height | `clamp(mh + 2 * padding, min_h, area.h)` |
| x | `area.x` for a text anchored left, `area.x + (area.w - w) / 2` for one anchored centre |
| y | `area.y` |

`MIN_W` is 24 and `min_h` is `min_font * line_height` (10.4), as "The text box stays inside the shape and keeps a minimum size" already says; `area` is the default area of the kind (D1). For an avatar the padding is 0 and the placement is `Below`, so the box is the letters, one line high, centred under the disc. The box is never larger than the default area, and it lies inside the shape because the area does.

**The anchor is the alignment of the text, not the default alignment of the kind** (D11, recorded at
apply): a paragraph carries its own alignment (`::center::`, written by the editor when the user types
or presses the toolbar) and a line with no marker is left, so the box is anchored left as soon as one
paragraph starts at the content left and centred when every paragraph is centred. A plain text (the
name of an avatar) carries no marker and takes the alignment of its kind. Anchoring on the kind alone
leaves the letters outside the box in two reachable states: a label the user centres in a horizontal
bar, and one returned to the left in a centred kind (`shape-icons`, "A return to left is kept in a
centred kind").

The layout is unchanged when the box replaces the area, which is what makes the mode change invisible:

- **Width**: the area laid the text out with `area.w - 2p` available, and it broke a line where `line + next word` did not fit. The inner width of the tight box is `mw`, the widest line of that layout, and every line of that layout is at most `mw`; a break still happens where it happened, because `line + next word > area.w - 2p >= mw`, so the same words stay on the same lines. A line that is exactly `mw` wide still fits, as it did.
- **Height**: the used height of the layout plus the padding is exactly the height the fit gives at the same size, so the fitted size is found again; a size one larger needs more height or breaks a word.
- **Position**: the text starts at `padding` from the top left of its box, and the box starts where the text starts in the area (`area.x` for a left-aligned kind; the box centred in the area for a centred kind, where the text is centred too), so every letter keeps its place.

The consequences for the tests: the tight width depends on the machine's fonts (decision 0013, "absolute sizes differ between machines"), so the scenarios assert relations — the box is inside the default area and smaller than it on at least one side, the drawn font size is the one the default area gives, the letters lie in the box — and never a pixel width.

### D3: The page measures the used rectangle, not the natural one

`DomMeasure` gains the measure of the **used** rectangle of the text laid out at a font size in a width: the union of the line rects of the text — a `Range` over each text node, whose `getClientRects` gives one rect per line box (the rect of a paragraph is as wide as the box, so it would give the box instead of the letters) — with the width of the union (a centred line does not start at the content left) and the height of the block from the first line's top, which is the height the fit compares at the same width. That differs from the existing `natural` (the whole text on one line, used for a name) and from `height` (the block height at a width alone): the first is too wide, the second says nothing about the widest line.

```ts
// src/app/text/measure.ts
used(fontSize: number, width: number): { width: number; height: number }

// src/app/text/layout.ts
/** The rectangle the text takes when laid out in `w`: what the box of an auto label hugs. */
used(spec: TextSpec, text: string, w: number, h: number, font = SYSTEM_STACK): { width, height }
```

`used` fits the text in `(w, h)` — the default area — then measures the laid-out text at that size in `w - 2 * padding`, exactly as the scene draws it. `Scene.extentOf` returns it for a label that carries no text box, and the existing extent for an avatar name; `undefined` for everything else. The gateway already sends `Input::TextExtent` for the ids of `Delta.measure`, so no new command and no new page state.

### D4: The core asks for the measure of the box it may show

`asks_extent` today is "the text is not empty and the kind draws it below its shape". It becomes:

- an avatar name (text below the shape): as today, always, because the extent is the hit area of the name;
- a label (text inside the shape, `textbox::storable`, no `text_box`): only while the shape is the **only selected shape**, because that is the only moment the core needs the tight box (the outline, the handles, the hit test, the seed of the first gesture). The page draws an auto label in the default area whatever the measure says, so no other shape needs one.

The remembered extent is dropped when the text, the font, the width or the height of the shape changes, or when the shape gains a text box; the key of `asked` gains the width and the height of the shape (a resized label is fitted again and hugs another box). `settle_extents` also looks at the selection, so a shape that becomes the only selected one is measured even though nothing changed in it.

Order of a click that selects a box, with no extra input:

1. the click selects the shape (nothing changed, the selection delta asks for its extent);
2. the gateway measures and sends `TextExtent` in the same task;
3. the core keeps the extent; the next click on the text selects the tight box.

A measure that arrives for a shape that now carries a text box, or whose text changed, is ignored, as `text_extent` already ignores a stale one.

### D5: The outline is drawn from the box the core resolves

`Delta.text_box: bool` becomes `Delta.text_box: Option<TextBoxView>` with `TextBoxView { id, x, y, w, h }` in document units from the origin of the shape, present only when the condition of today's boolean holds (one selected shape, a text that is not empty, a kind that carries a box, no open text). `Scene.drawTextBox` draws the outline and the eight handles from it instead of calling `textArea` with `shape.textBox`; the group keeps `data-testid="text-box"` and the `data-x/y/w/h` attributes, so the helpers of `text-box` read the tight box with no change. The signature of the group gains the four numbers, so a box that follows the text is redrawn.

`text_box_click`, `press_inside_selected_text_box`, `press_on_text_box_handle` and `start_moving_text_box` read the same resolved box through one helper of the editor, `fn resolved_box(&self, shape: &Shape) -> Rect`, which asks `textbox::resolved` with the extent the editor holds. `editor_avatar.rs::name_polygon` reads it too: for an avatar the auto box is the letters centred under the disc, so the hit polygon of a name that was never moved stays where it is.

### D6: The first gesture stores the tight box

`start_moving_text_box` and `press_on_text_box_handle` seed their start from `shape.text_box.unwrap_or_else(|| textbox::default_box(&shape))`; they seed it from `textbox::store(&shape, resolved_box(&shape))` instead, which is the tight box when the shape is auto and the stored box otherwise. The rest of the two gestures does not change: every pointer move recomputes from the state at the press, the release records one `Op::Modify`, Escape restores the snapshot, and the fit is the fit of the box, which by D2 is the fit the text had. A press under the 4-pixel threshold stores nothing, so a click that selects the box does not make it manual.

The handles of a text box are hit within **4** screen pixels (`TEXT_HANDLE_HIT`), the side of the square drawn for them and the distance at which a press becomes a drag, instead of the 6 of the shape handles: a box may be one line high (10.4 units, 5.2 from its middle to an edge), and a 6-pixel zone around the top and bottom handles covered the whole middle, so the name of an avatar could not be moved by pressing it (the spec drags the tight box of every kind). The shape handles keep their 6 pixels (D11).

The selection state itself does not change: it is session state, never a record, and no step is added.

### D7: The reset gives the auto box back, and only a stored box shows the button

`reset_text_box` already clears `text_box` when it is set and refuses otherwise; it keeps doing exactly that, so the reset returns to the auto mode with no new rule. The three toolbars read `shape.textBox !== undefined` to show the reset button, which is still right: an auto box has no field, so a box that hugs its text shows no button, and the button appears with the first move or resize and disappears with the reset. This is the behavior the specs of `base-toolbar`, `shape-toolbar` and `avatars` now say in words, since the box is visible without a field.

### D8: File, clipboard and the pasted box

Nothing is written for an auto box: `Shape` serializes `text_box: Option<TextBox>` with `skip_serializing_if`, so a shape in auto mode writes no `textBox`, and opening it gives back the auto mode, which recomputes the box from the text. The format version stays 1, the codec and the README do not change, and two saves of the same document stay byte for byte identical.

A copy carries the `textBox` of the shape as a whole, so a manual box travels and an auto box travels as its absence; the pasted shape hugs its own text (same kind, same size, same text) and its box is computed there, not copied from the source. No clipboard code changes.

Parity fixtures: no fixture holds a `textBox` (checked: `grep -l textBox crates/board-core/tests/fixtures/*.json` finds none), and the auto box is never stored, so no recorded session changes its document. Sessions that select a label will ask for a measure the fixture does not hold; the native replay falls back to the default area and the Chromium replay answers it, and neither changes the document, the history, the selection or the camera, which is what a fixture compares. No fixture is regenerated. If one turns out to change, it is regenerated with the diff explained in the commit, never to hide a failure.

### D9: The shell

Nothing of this change goes through the `HostAdapter`: the box is computed by the core from a measure of the page, drawn by the page, and never written outside `document.json`. No IPC handler, no preload function, no menu item, no `app://` change, no packaging change.

### D10: The readings of the brief recorded here

- **The drawn text does not change, only the box.** The brief says the box hugs the text laid out "the way the shape lays it out today (same font fit, same wrapping width limit = the default text area)". The simplest reading that keeps that promise is: an auto label is laid out in the default area, exactly as today, and the tight box is the box of those lines. Applying the tight box to the layout at once would refit the text and could change it, which the brief forbids. The two agree by D2, which is why the first gesture moves nothing.
- **The measure of a label is asked only for the only selected shape.** The tight box is needed for the outline, the handles, the hit test and the seed of the first gesture, and all four exist only for that shape. Measuring every label of a document at the open would cost a layout pass per label for a box nobody sees; the drawing does not depend on it.
- **A shape without a measure yet is in the default area.** Until the extent arrives (one task), the box is today's box. A measure never arrives on a native replay of a log recorded before this change, and the replay still gives the same document; the box is not part of it.
- **The minimum size of the auto box is the minimum of a manual box** (24 wide, one line of the smallest font). A one-letter label therefore has a box of 24 units even when its letter is narrower, and the letter keeps its place because the box is anchored where the area anchors it.
- **The avatar name keeps its one-line field as the bound of the auto box.** The tight box is the letters, centred under the disc, and it never exceeds the 96-unit field: a name longer than the field is cut as today, and its auto box is the field.
- **An empty text has no box.** The core keeps no box for it (the tight box of nothing is nothing) and the click on the shape selects the shape, as `text-box` already says.
- **A label whose text box was moved keeps the old behavior**, including a box written by hand outside the bounds of its shape: the tight box is only for a shape with no field.

### D11: What apply recorded beyond the plan

- **The anchor reads the text alignment** (D2): the brief names the horizontal bars as left and the
  centred kinds and vertical bars as centre, which is the text the editor writes; a paragraph
  alignment chosen with the toolbar is a normal user action (`shape-icons`), and anchoring on the
  kind alone would then leave the letters outside the box. The core reads the paragraphs of the
  stored string (`richtext::read`), so no new field crosses the boundary; a text mixing both
  alignments is anchored left, which keeps the lines that start at the content left in place.
- **The used width is the union's** (D3): a centred line does not start at the content left, so the
  width is the union's right minus its left; the height is the block height the fit compares. An
  e2e scenario asserts the letters inside the box for a centred label.
- **The text box handles are hit within 4 screen pixels** (D6) and the drawn cursor zone of the text
  box is 8 (`TEXT_HANDLE_ZONE`), so that the middle of a one-line box is a press on the box.
- **The e2e helpers** gained `lettersOf` (the letters of a shape in document units) and
  `textPoint` (a press point on the letters in the units the gesture helpers take). The scenarios
  that assumed the box fills the area now press the letters; the two that narrowed the full-area
  box by 40 units seed a manual box with room, since a tight box stops at its minimum.
- **Two shapes seeded in one scenario must be far enough apart to be clicked** (the board is the
  window): the new scenarios place them inside the visible area.
- **A text of only an alignment marker** (`::center::`) is not empty for the core, so it keeps a box;
  that is today's emptiness rule (`shape.text.is_empty`), unchanged by this change, and the scenario
  "An empty text has no box to select" seeds a shape with no text at all.

### Risks and trade-offs

- **Two places compute the box** (the core for the gestures and the delta, the page for the drawing of the default area): the page never computes the tight box, it only draws the area, so the only shared fact is "auto = the default area for the drawing", which is today's `textArea`. The delta is the single source for the outline. An e2e scenario compares the drawn outline to the letters.
- **The tight box depends on the fonts of the machine**, like the fit: the tests assert relations, never absolute widths, as decision 0013 requires.
- **A resized shape re-measures its label**: the key of the extent includes the width and the height, so a resize asks for a new measure at the next delta. The label is only measured while it is the only selected shape, so a Base full of labels does not measure them all.
- **A click on the empty part of a label's area no longer selects the box**: the box is now the letters, so that click selects the shape and can start a move. That is the visible change the owner asked for; the existing scenario "A press on the shape outside the text box moves the shape" already covers the shape's part.

## Migration and compatibility

A `.ttufx` file written before this change opens with no `textBox` on its labels: they open in the auto mode and hug their text, which is the point of the change, and saving them writes no field, so the bytes of a document with no text box stay the ones the previous version wrote (format version 1). A document with a manual box is untouched. A clipboard fragment of an older version opens without a box, for the same reason.
