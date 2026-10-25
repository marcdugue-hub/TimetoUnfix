# 0024 - The inside of a Base, a region selection from anywhere, White, and a soft shadow

**Status**: Accepted pending the owner's review of the values listed under "Values chosen by the editor" (change `base-hit-shadows`, 2026-10-25). The owner decided before the design (issue #54): a Base is hit anywhere inside its outline, Alt and Control force a rectangle or a lasso from anywhere, the Base toolbar offers White, and every filled shape casts a soft shadow that a switch turns off.

## Context

A Base could only be grabbed by its 3-pixel outline, and a press on its empty inside cleared the selection: on a large Base, selecting the frame that holds a whole organisation was fiddly, and the empty area where a region selection could start shrank with every Base. The hit test already tells a `Role::Container` from a `Role::Member` or `Role::Free` (`crates/board-core/src/editor.rs`), so the rule needed no new kind. `unfix/` gives a Base no fill of its own (V1) and the kit draws a Crew with no shadow (V3), both unchanged: the shadow and the fill are editor choices.

## Decision 1: a container is hit anywhere inside its outline

`Editor::hit` gives `Role::Container` the surface test of a member plus the 3-pixel margin: `point_in_convex(p, &poly) || distance_to_outline(p, &poly) <= margin`. The polygon is the ellipse inscribed in the box (96 segments), so the box never becomes a hit area; the chord error at the largest Base stays below the margin at the maximum zoom. The walk is reverse paint order, so the ordering rules need no second pass: a member or any shape in front of the Base answers first, and a shape behind it is reached only outside the outline.

Everything that already keyed off "a press on a Base selects it" follows with no code: Shift adds or removes, a double click opens the label, a drag starts `Translating` with `moving_set()` (the Base and its members). The consequences live in the specs, not in the core: a press on the empty inside of a Base is no longer the background, so a rectangle from there requires Alt (decision 2), and `touched_by` is unchanged, so a region started elsewhere still selects a Base by crossing or wrapping its outline only.

Rejected: an "inside minus the members" polygon. The paint order already gives that answer, and a hole would duplicate the layering into the geometry.

## Decision 2: Alt and Control choose the brush at the press, before the hit test

`pointer_down` reads the modifiers after the armed tool and after the resize handles, and before `hit`: Control forces a lasso, otherwise Alt forces a rectangle. With one forced, the gesture is a `Pointing` with `target: None` and the forced kind, whatever is under the pointer; the selection is not touched at the press, and the brush replaces or extends it on the first move, exactly as a background press does today. A forced press released before the 4-screen-pixel threshold clears the selection unless Shift was held, which is the observable result of a click on the background.

The order of the branches is the spec: a press with an armed tool creates, a press on a handle resizes (and Alt on a handle keeps its existing "resize about the center" rule), a press on a toolbar or an open text is DOM above the SVG and never reaches the core. Control wins when both are held because the branch tests it first. Whether a modifier is held is read at the press only. The brush already carries the shape of the region (`path: Option<Path>`), so a second gesture variant would only duplicate Escape, the delta and the drawing of the region.

A double click with Alt opens nothing: two forced presses are two region clicks. Inventing a third rule for Alt plus double click would make the modifier unpredictable.

## Decision 3: White is one more swatch

`src/app/BaseToolbar.tsx` lists the seven swatches in the order of the spec: "No fill", White `#ffffff`, then the five greys. Nothing in the core changes: a fill is a colour string on the shape, written and read character for character (`document-file`), and the rules never read it. A white Base is a Base with a fill for every rule, the shadow included.

## Decision 4: the shadow is a part of the definition, drawn by one shared filter

The definition table gains `Style.shadow`: true for the Turf, the seven Crews, the ten Forums, the Post-it, the avatar and the four Bases; false for the free text, which has no surface. A Base carries no fill of its own, so it casts nothing until the user gives it one: the page casts a shadow when the definition says so **and** the shape has a surface colour (the fill of the definition, or the fill of the shape for a kind with none).

The scene creates one `<filter id="shape-shadow" data-testid="shape-shadow">` in a `<defs>` of the root SVG, with one `feDropShadow`: dx 0, dy 3, stdDeviation 5, black at 15 %, filter region `-100% / 300%` in bounding-box units. The primitives are in the user space of the shape, so the shadow follows the zoom; being inside the camera group, it scales with the shape.

`Scene.drawShape` wraps the fill layer and the figure in a `<g data-part="surface">` that carries `filter="url(#shape-shadow)"` when the shape casts one. The pictogram, the label and the face of an avatar stay outside the group, so a house astride the outline and a name under a disc never cast their own shadow. Turning the switch off sets or removes that one attribute on every drawn surface; the flag is part of the content signature, so a shape drawn while the setting is off never gets it.

Rejected: the filter on the whole shape group (the house and the name would cast), one filter per shape (the cost would grow with the document), and a blurred copy of the shape (two geometries to keep in step).

## Decision 5: the shadows setting follows the three existing ones

`Settings` gains `shadows: bool` with `#[serde(default = "enabled")]`, written like the others, so an older file reads it as on and the format version stays 1. The chain copies the member scaling setting: `Input::SetShadows` routed in `Editor::handle` with no history entry, `Delta.shadows`, the gateway state and `setShadows`, the `shadows-switch` `IconButton` in the top toolbar after the three rule switches, and `Scene.apply` reading the delta. The switching value travels in the recorded log, so a replay reproduces it, and the document of a replay holds it.

## Decision 6: names, icons and test hooks

`toolbar.shadows` is "Shapes cast a shadow" / « Les formes projettent une ombre », a rule statement like the three others; `base.fill.white` is "White" / « Blanc ». The two icon pairs `ui-shadows-on` and `ui-shadows-off` are original drawings on the same 24 by 24 grid and stroke weight as the Lucide placeholders: a filled rounded square with a soft edge under it, and the same square alone. Test hooks: `shadows-switch`, `base-fill-ffffff`, the filter's `data-testid="shape-shadow"` and the `filter` attribute of `[data-part="surface"]`.

## Values chosen by the editor (not unFIX facts)

The shadow is black at 15 %, standard deviation 5 document units, offset 0 horizontally and 3 vertically; the seven fill swatches and their order; the words of the switch in both languages; the icon drawings. V3 of `unfix/02-lire-le-schema.md` draws a Crew with no shadow and V1 gives a Base no fill: those stay true of the definitions, the shadow and the fill are choices of the editor that the switch and the toolbar take away.

## Consequences

- `crates/board-model/src/lib.rs` (`Settings.shadows`), `definitions.rs` (`Style.shadow`).
- `crates/board-core/src/editor.rs` (the hit rule, the forced press, the setting), `editor_brush.rs` (`start_brushing` reads the forced kind), `input.rs`, `delta.rs`.
- `src/app/board/gateway.ts`, `BoardPage.tsx`, `Toolbar.tsx`, `BaseToolbar.tsx`, `board/scene.ts` (the filter, the surface group, the toggle), `src/i18n/{en,fr}.ts`, `src/app/icons/keys.ts`, `assets/pictos/ui-shadows-{on,off}.svg`.
- Tests: `e2e/board-interaction.spec.ts`, `shape-icons.spec.ts`, `base-toolbar.spec.ts`, `document-file.spec.ts`, `undo-redo.spec.ts`, `icon-toolbar.spec.ts`, `i18n.spec.ts`, `unfix-shapes.spec.ts`, `shape-definitions.spec.ts`, `shape-shadows.spec.ts` (new, with `e2e/helpers/pixels.ts`), plus Rust tests in the model, the core and the codec.
- No parity fixture was regenerated: the four sessions that press inside a Base still end where their fixture says, and the helper that fills the defaults of a field added after a fixture was recorded gained `shadows: true`.
- No change to the `HostAdapter`, the Electron shell, the file format version (1), the palette, the camera or the non-overlap rules. A shadow is drawn by the page only: it is not in the document and cannot be selected.
- Out of this change: a shadow on the palette tiles or in an export, a per-shape shadow switch, a shadow colour or strength control, a colour picker for the Base fill, and a region selection that would start inside a Base without a modifier.
