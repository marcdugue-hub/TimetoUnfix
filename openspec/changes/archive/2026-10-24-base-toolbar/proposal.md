# Proposal

## Why

The Base type is read from the pattern of its outline (`unfix/02-lire-le-schema.md`, V8), so changing a Base from one type to another today means deleting the shape and drawing it again: the members, the label and the place in the paint order are lost. And a Base has no fill at all (V1), so a diagram cannot mark the frame of an organization without adding a Post-it or a Turf behind it. The owner asks for the two affordances the diagram needs most (issue #29): a small toolbar on a selected Base that changes its type in place and gives it a grey fill.

## What Changes

- **A Base toolbar**, following the avatar toolbar (`avatars` spec, `AvatarToolbar.tsx`): shown when exactly one Base of any of the four types is selected, no gesture is running and its label is not open for editing; placed above the Base, below it when there is no room, kept inside the board, drawn in screen pixels so its size does not follow the zoom, and following the Base when the camera, a move or a resize changes. It leaves a gap above the top edge of the Base so that the eight resize handles stay reachable (`shape-resize`), a press on it does not change the selection, and it is icon-only: every button has an accessible name and a tooltip in French and English.
- **A type toggle**: four buttons, one per Base type (Fully Integrated, Strongly Aligned, Loosely Aligned, Fully Segregated), each drawn as a mini outline with the dash pattern of its type, exactly one shown as pressed (`aria-pressed`). Pressing another type changes the kind of the shape in place: same id, position, size, label text, fill, parent relations and members, and the same place in the paint order. Pressing the current type does nothing.
- **A fill**: six swatches in a row, "No fill" then five greys (`#e8e8e8`, `#d4d4d4`, `#bfbfbf`, `#a6a6a6`, `#8c8c8c`), the current one marked. A new Base has no fill. The fill is drawn inside the ellipse, under the outline (the dash pattern stays visible) and under the members, and it is **not** part of the hit area: a Base is still hit by its outline only, so its members and the canvas inside stay reachable.
- **A new optional field on the shape** for the fill color, written only when it is set, so a document with no fill is written exactly as before and "no fill" removes the field. The model, the codec and the file tests change; the format version stays 1.
- **One undo step per gesture**: a type change and a fill change are one step each, and pressing the current type or the current fill adds no step (see `undo-redo`).
- Copy, paste and duplicate keep the fill, and a type change keeps it (see `clipboard`).
- The change depends on the merged `base-resize` change, which gives every Base its eight handles.

## Capabilities

### New Capabilities

- `base-toolbar`: the toolbar of a selected Base — when and where it is shown, its type toggle that changes the kind in place, and its six fill swatches.

### Modified Capabilities

- `unfix-shapes`: the Base of every type keeps its outline pattern and gains an optional fill, drawn under the outline and under the members and outside the hit area.
- `shape-definitions`: a Base is drawn from its definition plus the fill its shape carries, and a Base is hit by its outline whatever its fill.
- `document-file`: a new requirement states that the fill of a Base travels in `document.json`, once written only when set, and that a document with no fill is written as before.
- `clipboard`: a copy, a duplicate and a paste keep the fill of a Base.
- `undo-redo`: a type change and a fill change of a Base are one undo step each, and pressing the current type or fill is no step.
- `i18n`: the four type names of the Base toolbar, "No fill" and the five grey names are translated, and switching the language keeps the toolbar as it is.

## Impact

- `crates/board-model/src/lib.rs`: `Shape.fill: Option<String>` written only when set (`fill`), no format version bump.
- `crates/board-core`: two inputs (`setBaseKind`, `setBaseFill`), their arms in `Editor::handle` and one history entry each, in a module of their own; the fill changes no rule (hit test, membership, footprint, paint order).
- `src/app/board/gateway.ts`, `src/app/BoardPage.tsx`: a `base` session of the only selected Base (id, kind, fill, anchor), and the two commands.
- `src/app/BaseToolbar.tsx` (new), `src/app/board/figure.ts` (the fill under the outline, the backing of the house), `src/app/icons/`: the mini outlines come from the definitions, so no new pictogram is expected.
- `src/i18n/en.ts`, `src/i18n/fr.ts`: the toolbar name, the group names, "No fill" and the five grey names.
- Tests: `e2e/base-toolbar.spec.ts` (new), `e2e/unfix-shapes.spec.ts`, `e2e/document-file.spec.ts`, `e2e/clipboard.spec.ts`, `e2e/undo-redo.spec.ts`, `e2e/i18n.spec.ts`, plus Rust tests for the model and the two inputs.
- No change to the `HostAdapter`, the Electron shell, the file format version, the palette or the camera.
