# Design

## Context

See `proposal.md` — Why, and `specs/` for the requirements. The state that shapes the approach:

- A label is laid out by `TextSpec.area` (insets of the kind), read by `src/app/text/area.ts` (`textArea`) for the drawing, the overlay and the fits, and by the definition tests in `crates/board-model`. The name of an avatar is laid out by `TextPlacement::Below { gap, width }`: the page draws it in that field and reports its drawn extent to the core, which uses it as hit area (`crates/board-core/src/editor_avatar.rs`).
- `Shape` already carries optional fields written only when set (`text`, `avatar`, `fill`, `iconFill`, `textFit`, `group`, `font`, `textColor`); the `.ttufx` codec and the clipboard fragment serialize the shape as a whole, and the format version is 1.
- The core owns every rule of a gesture: `editor.rs` decides what a press hits (`press_on_handle`, `hit`), which gesture starts, and records one history entry at the release. The page draws from `Delta` and relays raw input. `src/app/board/scene.ts` draws the selection outline and the eight handles of the selected shape (`handle-<name>`, hit within 6 screen pixels, 8 pixels wide); the page never decides which handle is hit.
- `TextLayout` measures and fits text; the fit is driven by a box (`area.w`, `area.h`) and the page hands measures to the core as data (`TextMeasured`, `TextExtent`), so a replay has no layout engine.
- The three toolbars (`BaseToolbar`, `ShapeToolbar`, `AvatarToolbar`) are published from sessions of the gateway and hidden by `Delta.dragging` / `Delta.resizing` / `Delta.editing`. Every button sends one command and the core records the one step.
- `unfix/02-lire-le-schema.md` establishes no spacing, alignment or label-position rule ("Not established"): the position of a label is the user's choice, and the editor encodes no unFIX constraint on it.

## Goals / Non-Goals

**Goals:**
- One optional field, written only when set, whose unit is given by the definition of the kind, so that a label box follows its shape with no rewrite and an older file opens unchanged.
- All geometry of the box (default, bounds, minimum, move, resize, scaling) in `crates/board-core/src/textbox.rs`, pure and covered by `cargo test`; the page resolves the same box for the drawing from the field it receives.
- A selection state and two gestures that follow the existing ones: 4 screen pixel threshold, Escape, one history entry, the toolbars hidden while a gesture runs.
- The fit, the drawing and the overlay keep agreeing: one box, one padding, one font.

**Non-Goals:**
- No rotation of the text box; the shapes of v1 are not rotated by a gesture.
- No text box on a Post-it or a free text: their text is their box.
- No alignment or magnet rule for the text box; it moves freely inside its shape.
- No new unFIX constraint: the box may cover the pictogram, the disc or a member, and nothing warns.
- No change to the `HostAdapter`, the shell, the file format version, the camera, the paint order or the parity fixtures.

## Decisions

### D1: One optional field, whose unit the definition gives

`crates/board-model/src/lib.rs` gains on `Shape`:

```rust
pub struct TextBox { pub x: f64, pub y: f64, pub w: f64, pub h: f64 }

#[serde(default, skip_serializing_if = "Option::is_none")]
pub text_box: Option<TextBox>,   // `textBox` in JSON
```

The unit of the four numbers is read from the definition of the kind, which already says where its text lies:

| `TextSpec.placement` | Kinds | Unit | Origin |
|---|---|---|---|
| `Inside` | Base, Turf, Crew, Forum | fractions of the box of the shape | top-left corner of the shape |
| `Below { .. }` | avatar | document units | top-left corner of the disc (the box of the shape) |

A Post-it and a free text are `Inside` too, so the kind alone does not say that they may carry a box: the rule is the `text.grow` flag. A kind whose text grows its shape has no text box (its text is its box), and a `textBox` field found on such a shape in a hand-written file is kept as written and ignored by the drawing and the gestures, as `iconFill` is kept on a kind without a pictogram. The field is additive and optional: the format version stays 1, a shape without one is written exactly as before, and no normalization is done on read, so a box written by another version or by hand is kept number for number.

The alternative — one unit for every kind, or a second field for avatars — was rejected: fractions are what makes a label follow its shape with no code and no write, and a second field would double the serialization, the clipboard and the undo surface for one kind.

### D2: The default box and the frame, in document units

`crates/board-core/src/textbox.rs` exports the pure functions. The **frame** is the rectangle a box may occupy, in document units relative to the origin of the shape:

- a label: the box of the shape, `(0, 0, w, h)`;
- an avatar: the union of the disc `(0, 0, w, h)` and the default name field, `((w - 96) / 2, h + 4, 96, 1.3 * 8)`. At 20 by 20 the frame is `(-38, 0, 96, 34.4)`.

The **default box**, in the stored unit:

| Kind | Default size | Default box (document units) | Stored |
|---|---|---|---|
| Base | 416 x 400 | `(100, 50, 216, 70)` | fractions `(0.2404, 0.125, 0.5192, 0.175)` |
| Forum | 143 x 226 | `(4, 4, 135, 162)` | fractions |
| Turf | 393 x 112 | `(4, 4, 385, 52)` | fractions |
| Horizontal Crew | 452 x 44 | `(4, 2, 400, 40)` | fractions |
| Vertical Crew | 56 x 266 | `(0, 4, 56, 210)` | fractions |
| Capability Crew | 136 x 128 | `(4, 4, 128, 64)` | fractions |
| avatar | 20 x 20 | `(-38, 24, 96, 10.4)` | units |

The label defaults are `TextSpec.area` (the existing insets) divided by the width and the height; the avatar default is `TextPlacement::Below`. `default_box(shape)` returns fractions for a label and units for an avatar, so that a command that resets the field gives back exactly the area the drawing uses when the field is absent. The **minimum** is `MIN_W = 24` document units and `min_h = min_font * line_height` (10.4 for every label at 8 and 1.3; for an avatar the height is derived from the fitted font, not from a drag). The frame is always larger than the minimum (a shape is at least 40 by 40), so a clamp never has to choose between them.

### D3: Move, resize and read, with the existing arithmetic

`textbox.rs` holds:

- `resolve(shape) -> Rect` — the box in document units, `default_box` when the field is absent, else the stored numbers converted to the frame's units (a label: multiplied by `w` and `h`; an avatar: used as they are);
- `clamp(shape, Rect) -> Rect` — cut to the frame and floored at the minimum, the opposite edge staying where it is;
- `moved(shape, start: TextBox, delta: Pt) -> TextBox` — `x` and `y` shifted, then clamped so that `x + w <= frame.right` and `y + h <= frame.bottom`; the size never changes;
- `resized(shape, start: TextBox, handle: Handle, delta: Pt) -> TextBox` — `crate::resize::resized` on the document rectangle with `Limits { min_w: 24, min_h: 10.4 }`, then the four clamps of `clamp`, then back to the stored unit. Shift and Alt are passed as `false`, as the spec says they do nothing. For an avatar the width only is taken: `x` and `w` from the horizontal arithmetic, `y` and `h` from the stored box, the height then following the fitted font;
- `store(shape, Rect) -> TextBox` and `resolve` are inverse for the values the gestures produce.

The multiplication and the division by the size of the shape are the only floating point operations of the scaling rule: a shape resized to `(w', h')` keeps the fractions, so `resolve` gives `(x * w', y * h', w * w', h * h')` with no write, no history entry and no code in the resize gesture (D6). The page uses the same conversion (D5), which is why an e2e test compares the drawn box to the four numbers of the document.

### D4: The selection state and the two gestures

`Editor` gains `text_box: Option<ShapeId>`, session state beside `selection` and `editing`, never a record. `Delta` gains `text_box: bool`, true only while the id is the only selected shape, its definition carries text and that text does not grow the shape, its text is not empty and no text is open for editing — a press that descends a group, a click on empty canvas, a delete, an undo or a new selection therefore clear it with no explicit clear, and `replace_session`, `seed` and `open` reset it. Escape in the idle state clears it and keeps the shape selected.

`pointer_down`, in this order:

1. a creation tool armed → `Creating`, as today, and the state is cleared;
2. a press on a **text box handle**, when `text_box` is the pressed shape → `ResizingTextBox` (a new variant holding the handle, the starting box and the press point);
3. a press **inside the selected text box** → `Pointing` whose target is the shape, as today, so that a release under 4 pixels is a click that keeps the box selected and a drag starts `MovingTextBox` instead of `Translating`;
4. anything else → the existing rules, with the state cleared.

A press on a shape that is not selected, or with Shift, never selects the box: the click selects the shape as before; the box is selected on the **release** of a click without Shift, when exactly one shape is selected, the click target is that shape, its text is not empty and the press point lies inside its resolved text area (measured with the drawn extent for an avatar, like `name_hit`). The double click that opens the text is still recognized in `pointer_up` (`register_click`), so a double click on the text selects the box on its first click and opens the editor on the second.

`MovingTextBox` and `ResizingTextBox` apply the pure functions on every pointer move from the state at the press, mark the shape dirty, and record one `Op::Modify` at the release — none when the box did not move (a press released under the threshold). Escape restores the box from the snapshot, records nothing and keeps the redo stack, exactly like a move or a resize of a shape. `Delta.dragging` is true while either runs, so the three toolbars hide as they do for any gesture; `Delta.resizing` stays reserved for a handle of a shape, which is the only gesture that asks the page for a height.

The page draws the box from `Delta.text_box`: a rectangle in a new `data-text-box` group, in screen pixels like the selection outline, in the accent colour `#2f80ed` that the shape handles use, with eight handles `text-box-handle-<name>` (8 pixels wide, `text-box-handle-hit-<name>` for the hit zone) while no drag runs. The shape keeps its own outline and handles: `Delta.handles` is unchanged, and the text box handles are drawn above them.

### D5: The page resolves the same box, one function for the three drawings

`src/app/text/area.ts` gains an optional box and returns it converted to document units:

```ts
textArea(spec, w, h, box?)
// box absent: the existing default (insets, or the Below field)
// box present and the text lies inside: { x: box.x * w, y: box.y * h, w: box.w * w, h: box.h * h }
// box present and the text lies below (avatar): { x: box.x, y: box.y, w: box.w, h: box.h }
```

`Scene.textNodes` (the drawn `foreignObject`), `Scene.fitFor` and `Scene.neededHeight` / `extentOf` (the hook and the measures), and `TextOverlay` (the editor, its placement and its refit) pass the `textBox` of the shape. `EditBox` gains the optional `textBox` of the shape; the overlay computes the area with it, so the editor sits exactly over the drawn text. The fit, the clip and the padding do not change: a label is still cut at the edge of its area, at the smallest font size of the kind, and a text that does not fit never grows the shape.

The avatar's name is drawn in the box, centered and clipped at its width as today, and `editor_avatar.rs` computes its hit polygon from the resolved box and the reported extent, so a moved name is clickable where it is drawn. The extent bookkeeping is unchanged: the page still measures the drawn name, and a change of box or of font asks for a new measure.

Alternative rejected: the core sends the resolved box in `Delta` for every shape. It would remove the six-line conversion but add a per-shape map in the scene and in the overlay that the page would have to keep in step with the shapes across deltas, for a mapping that is the definition's unit and nothing else. The rules stay in the core; the conversion is a view of the field.

### D6: Scaling is a consequence of the unit; nothing is rewritten

A label box is fractions, so a resize of the shape, of a member scaled with its Base or of a Base composed by `selection-composition` keeps it: the same fractions, a new document rectangle, and the page fits the text again at the new width and height. No history entry, no field written, and Escape of the resize restores the shape and the box together, since the box never left the shape. A shape resized down to its minimum may make the box narrower than 24 units in the document: the fractions stay inside `[0, 1]` and the next gesture of the box clamps again. An avatar is held in units and cannot be resized: its box keeps its offset from the disc when the avatar moves, when a Base that holds it is resized (the avatar keeps its size and its center follows) and when the camera moves.

### D7: The reset command and the button

`Input::ResetTextBox { t }` is handled by a new `crates/board-core/src/editor_text_box.rs` beside the gestures: return unless the gesture is idle, the selection holds exactly one shape, its definition carries text and it has a `text_box`; clone the shape as `before`, set `text_box = None`, return when nothing changed, write, record one `Op::Modify`, mark dirty. The page sends it from a new `BoardGateway.resetTextBox()`.

The button is `IconButton` with the new pictogram `assets/pictos/ui-text-box-reset.svg` (Lucide `move`, ISC, in `UI_ICON_KEYS` and in `assets/pictos/README.md`), `data-testid="reset-text-box"`, the name `text-box.reset` ("Reset text position" / "Replacer le texte"), a tooltip, and a divider before it. It is the last button of `BaseToolbar` (fifteenth), `ShapeToolbar` (after the text color) and `AvatarToolbar` (seventh), rendered only when the session says the shape has a text box. `BaseSession`, `ShapeSession` and `AvatarSession` gain `textBox: boolean`, read from the shape the scene holds and compared in the "same object" checks, so the toolbar does not re-render on every frame. A press on it keeps the focus off the board, like the other buttons, and the selection is unchanged.

### D8: File and clipboard

`Shape` is serialized as a whole by `crates/board-file` and by the clipboard fragment, so `textBox` travels with no codec code; the model tests pin the four numbers and the absence of the field, the codec tests pin a save and an open, and the clipboard tests pin the fragment. No `document.json` version change, no README change.

### D9: The shell

Nothing of this change goes through the `HostAdapter`: the box is document data written by the core inside `document.json`, and the page never sees a file path, a dialog or a native control for it. No IPC handler, no preload function, no menu item and no `app://` change; the packaged smoke is untouched.

### D10: Names, test ids and the icon

- i18n keys in `src/i18n/en.ts` and `src/i18n/fr.ts`: `textBox.reset` = "Reset text position" / "Replacer le texte". `fr.ts` is typed against `en.ts`, so a missing key fails the build.
- Test ids: `reset-text-box` for the button, `data-text-box` for the outline group, `text-box-handle-<tl|t|tr|r|br|b|bl|l>` for a handle, `text-box-handle-hit-<name>` for the hit zone. The shape handles keep `handle-<name>` and `handle-hit-<name>`.
- The pictogram of the button is `assets/pictos/ui-text-box-reset.svg`, a Lucide icon (ISC), one row in `assets/pictos/README.md`; no Microsoft Office icon and no official unFIX image (`AGENTS.md`, decision 0004).

### D11: The readings of the brief recorded here

- **The avatar's font range is 8 to 8.** `TextSpec` of the avatar has `min_font = max_font = 8` today, and the brief says the name is fitted to the width of the box between the smallest and the largest font of its kind: the fit therefore keeps 8 and the width of the box only decides where the name is cut. Widening the range would change the drawn size of every avatar name and contradict `avatars` ("drawn at a size of 8"); it is not done here.
- **A resize may bring a label box below 24 units.** The minimum is enforced by the gestures of the box, not by a rewrite when a shape is resized to its own minimum: the fractions are what must survive, and narrowing a 40-unit Base below a 24-unit box would need a second rule that changes the stored box behind the user's back. The next gesture clamps.
- **The text box handles are drawn above the shape handles and win the press.** A text box that covers the whole shape (the default of a Base, or the whole width of a vertical Crew) can hide shape handles under its own; the press order of D4 gives the box the press. A user who wants to resize the shape presses a handle the box does not cover, or clears the box with Escape first.
- **A text box belongs to one shape and not to a group.** With one shape selected inside a group, a click on its text selects the box; the group is not affected and the descent rule of `groups` applies only to the press that changes the selection.
- **Shift never selects the box.** A Shift-click is a selection command, as the click rules of `board-interaction` say; a click with Shift on the text of the only selected shape removes it from the selection as before.
- **The default name box already fills the width of its frame.** The frame of an avatar is the union of the disc and the default field, and the default field is the widest part of it, so a name at its default width (96) cannot be widened: a drag of the right handle outward stops at once. Widening is reachable after the user narrowed the box, and the scenario "The name is resized in width only" is exercised from a narrowed box, where it also checks the one-line height. A frame wider than the default field would put the name outside the rectangle the brief bounds it by, and is rejected.
- **The default label box of a small bar almost fills it.** On a horizontal Crew the default box is 400 by 40 in a bar of 452 by 44, so a corner drag can grow it by 52 and 4 at most before the frame stops it. The gestures still follow the spec (the dragged edge stops at the shape); the scenarios that need a size change seed a smaller box, and the clamp, not a narrower frame, is the rule.
- **A name is selectable on its letters only.** `text_box_click` for an avatar uses the extent the page reported, as `name_hit` does: until the first measure arrives, a click on the name selects the avatar and no box, the same transient state the hit test has.
- **Resetting clears the box selection with the box.** The outline and the handles belong to the field; once it is gone there is nothing to draw, and the shape stays the only selected shape.

### Risks and trade-offs

- Two places resolve the box (core `resolve`, page `textArea`): a drift would draw the text off its own outline. The conversion is four multiplications given by the definition, `src/app/text/area.test.ts` pins it, and an e2e scenario compares the drawn box to the document's four numbers after a move and after a resize.
- The press order gives a wide text box most of the surface of a small shape. The Escape key and the reset button are the ways back, and the spec states the order.
- The avatar's minimum width of 24 units and its 96-unit frame let a name be narrowed to a quarter of its default: the name is cut, as the spec says, not wrapped.

## Migration and compatibility

A `.ttufx` file written before this change opens with no `textBox`: every label and every name is drawn in the default area, and saving it writes no field, so the bytes of a document without a text box are the ones the previous version wrote (decision 0012, format version 1). The clipboard copy of another version opens without a box, for the same reason.
