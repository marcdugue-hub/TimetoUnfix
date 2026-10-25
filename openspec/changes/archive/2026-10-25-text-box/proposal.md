# Proposal

## Why

The label of a Base, a Turf, a Crew and a Forum, and the name of an avatar, are laid out in an area that the kind decides: the top band of the shape or a fixed field under the disc. The owner wants that area to be a text box the user can move and resize inside the shape, so that a label can leave room for the pictogram, sit beside a member, or take the middle of a Base, and the wrapping and the fit follow it. The brief is issue #53 and its decisions are followed exactly.

## What Changes

- An optional shape field `textBox` with four numbers, written only when set: **fractions of the box of the shape**, from its top-left corner, for the label of a Base, a Turf, a Crew and a Forum; **document units relative to the disc** for the name of an avatar (design D1). Absent means the default text area of the kind (`TextSpec.area`, which avoids the pictogram and the disc), so an older file opens unchanged and the format version stays 1. A Post-it and a free text never carry one: their text is their box.
- **Bounds and minimum size**: the box stays inside the box of its shape (`0 ≤ x`, `0 ≤ y`, `x + w ≤ 1`, `y + h ≤ 1`), at least 24 document units wide and one line of the smallest font of the kind. An avatar's name box is bounded by the rectangle that contains the disc and the default name zone; it is resized in width only, stays on one line and is fitted to the width of the box.
- **New gesture, the text box of a single selected shape**: a press and release under 4 px on the text of the only selected Base, Turf, Crew, Forum or avatar **selects the text box**. It draws an outline in the accent colour with **eight handles** and nothing else; the selection is not an undo step and is cleared by a change of selection, Escape, a click elsewhere and any gesture on the shape. A click on the text of a shape that is not selected still selects the shape; a double click and Enter still edit the text.
- **Move and resize**: a drag inside the selected box moves it, clamped to its bounds, live; the eight handles resize it like a shape (opposite edge fixed, no flip, minimum size, Shift and Alt ignored). The fit recomputes the font and the wrapping while the user drags, and a label never changes the size of its shape: a text that does not fit at the smallest size is cut at the edge of the box. Each drag is **one undo step**, and Escape cancels it.
- **Scaling**: fractions make the box follow its shape — a resized Base or Crew scales its label box, and the members of a resized Base carry theirs. An avatar cannot be resized, so its name box keeps its place when the avatar moves or when its Base is resized.
- **Reset**: the Base toolbar, the shape toolbar of `shape-toolbar` and the avatar toolbar gain a **Reset text position** button (fr "Replacer le texte"), shown only when the shape carries a text box; it removes the field and gives the default area back, as one undo step.
- The label area of `shape-icons` becomes the default text box, and the name field of `avatars` becomes the text box of the avatar. The text of a label laid over the pictogram is the user's choice and is not prevented.
- The box travels in the `.ttufx` file and in every duplicate, copy and paste, like the other optional fields of a shape; names in French and English; scenarios in the new `text-box` capability and in the capabilities it touches.

## Capabilities

### New Capabilities

- `text-box`: the optional text box of a label and of an avatar name, its default, its bounds and minimum size, the state of the editor that selects it, the eight handles, the move and resize gestures, the fit inside it, the way it follows its shape, and the reset button of the three toolbars.

### Modified Capabilities

- `shape-icons`: the area of a label is the default text box of its kind, and a label laid out in a text box is drawn there instead, fitted and cut inside it.
- `avatars`: the name field of an avatar is its text box (96 units wide by default), and the avatar toolbar holds the reset button of `text-box`.
- `board-interaction`: a click on the text of a single selected shape selects its text box instead of moving or descending.
- `shape-resize`: a text box stored in fractions scales with the shape it belongs to, and the fit is redone.
- `base-toolbar`: the Base toolbar holds the reset button of `text-box` when the Base carries a text box.
- `shape-toolbar`: the shape toolbar holds the reset button of `text-box` when the Crew, Forum or Turf carries a text box.
- `document-file`: the optional `textBox` field of a shape, written only when set.
- `clipboard`: a duplicate, a copy and a paste keep the text box.
- `undo-redo`: moving, resizing and resetting a text box are undo steps; selecting it is not.

## Impact

- **Model**: `crates/board-model/src/lib.rs`: `text_box: Option<TextBox>` with four numbers, `#[serde(default, skip_serializing_if = "Option::is_none")]`; no new definition part and no format bump (stays 1). The unit of the numbers is given by the text placement of the kind, which the definition already holds.
- **Core**: a new `crates/board-core/src/textbox.rs` with the pure geometry (default box, frame, clamp, move, resize, minimum size), `cargo test`; `editor.rs` and a new `editor_text_box.rs` for the press on a text box and on its handles, the drag, Escape and the one history entry; `editor_avatar.rs` for the name box of an avatar (hit area and extent); a new input `ResetTextBox`; `Delta.text_box` for the state of the editor; `shape.text_box` travels through the file and the clipboard with no codec change of its own.
- **Page**: `src/app/text/area.ts` (the stored box replaces the insets), `scene.ts` (drawn text and name), `overlay.ts` (the editor over the box), `gateway.ts` (the state and the reset command), `BaseToolbar.tsx`, `ShapeToolbar.tsx`, `AvatarToolbar.tsx` and one icon, `BoardPage.tsx`, `src/i18n/fr.ts` and `src/i18n/en.ts`.
- **No change** to the `HostAdapter`, the shell, the file format version, the camera, the paint order or the parity fixtures of the earlier changes; new scenarios add their own recorded sessions.
