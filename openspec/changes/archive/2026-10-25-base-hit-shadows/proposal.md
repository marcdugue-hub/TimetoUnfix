# Proposal

## Why

Three small frictions of the Base and one missing visual cue (issue #54):

- A Base can only be grabbed by its outline, and a press on the empty inside clears the selection. On a large Base the outline is thin and the members cover the middle, so selecting the frame that holds a whole organisation is fiddly.
- A rectangle selection can only start on the background. As soon as the inside of a Base becomes clickable, the empty area where a region selection could start shrinks further, and a press on a shape always starts a move or a resize.
- The Base fill offers five greys and no white, so a Base cannot be shown as a plain white card over a Turf or another shape.
- Nothing tells a filled shape from the board behind it: a Crew, a Forum, a Turf, a Post-it and an avatar all lie flat on the grey board, where one soft shadow would separate them at a glance.

## What Changes

- **The inside of a Base belongs to it.** A Base is hit anywhere inside the closed outline of its type (its ellipse), not by its outline alone; 3 screen pixels outside the outline stay valid. Hit order follows the paint order as today: members and any shape in front of the Base are hit first, a shape behind the Base only outside it. A click inside selects the Base (Shift adds or removes it as usual), a drag from the inside moves the Base with its members, and a double click inside opens its label. **BREAKING** for the behaviour: a press on the empty inside of a Base no longer starts a rectangle, and the scenarios that said so are rewritten (see Capabilities).
- **Alt and Ctrl force a region selection from anywhere.** With Alt (Option on macOS) held at the press the board starts a rectangle; with Control it starts a lasso, wherever the press lands (a shape, the inside of a Base, the background). The pressed shape is not selected, moved or resized by that press; it is selected only if the region reaches it. Same 4 screen pixel threshold, Shift keeps the previous selection, Escape cancels, Ctrl wins when both keys are held. A press on a resize handle, a toolbar, an open text or with a creation tool armed keeps its own behaviour.
- **White fill for Bases.** The Base toolbar offers seven fill buttons: "No fill", "White" `#ffffff`, then the five greys already there.
- **A soft shadow on every filled shape.** A Crew, a Forum, a Turf, a Post-it, an avatar disc and a Base that has a fill cast a diffuse black shadow at 15 % opacity, blurred by about 10 px (SVG standard deviation 5) and offset 0 horizontally and 3 vertically in document units. A Base with no fill, a free text, a pictogram, a label and a selection outline cast none. One shared SVG filter draws every shadow, so the cost does not grow with the number of shapes.
- **A new document setting `shadows`**, on by default, written in `document.json` and read back (an older file reads as on), with its switch in the top toolbar next to the rule switches: same icon, tooltip, accessible name and undo behaviour as the others (a document setting, never an undo step).
- The change rewrites the scenarios that the clickable inside replaces: `board-interaction` "Click inside an empty Base clears the selection" becomes "Click inside an empty Base selects the Base", "A rectangle inside a Base selects its members and not the Base" becomes an Alt rectangle, and `shape-icons` "A double click inside a Base does nothing" becomes "A double click inside a Base opens its label".

## Capabilities

### New Capabilities

- `shape-shadows`: which shapes cast a soft shadow and how it looks, the one filter that draws them all, and the `shadows` switch that turns them off.

### Modified Capabilities

- `board-interaction`: a Base is hit anywhere inside its outline; a new requirement lets Alt and Ctrl force a rectangle or a lasso from anywhere; the rectangle and the lasso requirement lose the "a press inside a Base starts a region" rule and gain the Alt and Ctrl forms.
- `shape-icons`: a double click inside a Base opens its label, not nothing.
- `base-toolbar`: seven fill swatches (White after "No fill") and eleven buttons on the toolbar.
- `document-file`: the `shadows` setting travels in `document.json`, and a white fill survives a save and an open.
- `undo-redo`: the shadows switch is a document setting and adds no undo step.
- `icon-toolbar`: a fourth switch in the top toolbar, with its own icon and name.
- `i18n`: the name of the shadows switch, and seven fill names including "White" / "Blanc".
- `unfix-shapes`: a Base is hit anywhere inside its outline, and a Crew carries the soft shadow of `shape-shadows` (V3 in `unfix/02-lire-le-schema.md` draws none: the shadow is an editor choice).
- `shape-definitions`: the container role means "hit anywhere inside its outline".

## Impact

- `crates/board-model/src/lib.rs`: `Settings.shadows`, a boolean written in `document.json` and defaulting to true.
- `crates/board-core/src/editor.rs`: the hit test of a container adds "inside the outline"; a press with Alt or Ctrl starts a brush from anywhere; `Input::SetShadows` and `Delta.shadows`.
- `crates/board-core/src/editor_brush.rs`: the modifier decides the brush, not the hit target.
- `src/app/board/gateway.ts`, `src/app/BoardPage.tsx`, `src/app/Toolbar.tsx`: the `shadows` session field, its switch and the fourth icon pair.
- `src/app/board/figure.ts` and `src/app/board/scene.ts`: one shared shadow filter, a `data-part="surface"` group per shape, and the setting applied without a redraw.
- `src/app/BaseToolbar.tsx`: the White swatch between "No fill" and the greys.
- `src/i18n/en.ts`, `src/i18n/fr.ts`: the switch name, "White" / "Blanc".
- Tests: `e2e/board-interaction.spec.ts`, `e2e/shape-icons.spec.ts`, `e2e/base-toolbar.spec.ts`, `e2e/document-file.spec.ts`, `e2e/undo-redo.spec.ts`, `e2e/icon-toolbar.spec.ts`, `e2e/i18n.spec.ts`, `e2e/shape-shadows.spec.ts` (new), `e2e/unfix-shapes.spec.ts`, `e2e/shape-definitions.spec.ts`, `e2e/fluidity.spec.ts` (kept green), plus Rust tests for the model, the hit test and the two modifiers.
- Parity fixtures: the recorded sessions whose press now hits the inside of a Base are inspected one by one; only the ones that legitimately change are regenerated, and the diff is explained.
- No change to the `HostAdapter`, the Electron shell, the file format version (1), the palette, the camera or the non-overlap rules. A shadow is drawn by the page only: it is not in the document and cannot be selected.
