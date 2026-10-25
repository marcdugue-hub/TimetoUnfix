# 0026 - Alignment guides during a move and a resize

**Status**: Accepted pending the owner's review of the values listed under "Values chosen by the editor" (change `smart-guides`, 2026-10-25). The owner decided before the design (issue #50): PowerPoint-style alignment guides, magenta, on by default, as a document setting with its own switch; a threshold of 6 screen pixels; size matching (same width, same height) with dimension markers; the core owns the geometry and the page only draws.

## Context

Nothing tells the user that a Crew bar is one unit away from the left edge of the Base beside it: the dot grid offers multiples of 20 and the composition palette aligns a selection after the fact, but a drag or a resize has no reference to the neighbours. `unfix/` states no alignment or spacing rule (`unfix/02-lire-le-schema.md`, "Not established"; `unfix/17-regles-implicites.md`), so the guides are an editor aid and add no rule to the model, exactly like the grid (decision 0025).

## Decision 1: one setting, `guides`, on by default, no format bump

`Settings` gains `guides: bool` with `#[serde(default = "enabled")]` and true in `Default`, always written. A file written before the field opens with the guides on and the format version stays 1 (additive, optional, ignored by a previous version). The chain copies `snap` end to end: `Input::SetGuides` routed in `Editor::handle` with no history entry, the delta, `UiState.guides` and `setGuides` in the gateway, the state value and the switch in the toolbar. The switch moves no shape, changes no other setting and is never an undo step. No modifier suspends the guides: Alt already starts a rectangle selection.

The delta carries the setting as `guidesEnabled` and the lines as `guides`, because the delta also carries the list of guides to draw; the document field keeps the name `guides` (the plan named both `Delta.guides`, which cannot hold a boolean and a list at once).

## Decision 2: a pure core module, a stateless computation

`crates/board-core/src/guides.rs` holds the arithmetic and nothing else: the three vertical and three horizontal lines of an axis-aligned box, the per-axis shift, the coincidences, the correction of a dragged edge, the size match and the size guide. No clock, no random source, no page. The gestures decide which boxes feed it:

- **Move**: the bounding box of the moved set (selection plus the members of a selected Base; a group counts for its box) is compared with every shape outside the set, taken alone over its box, rotation ignored. A member of the moving Base is in the set and is never a reference; the parent Base of a moved member is outside the set and is one. The smallest distance on each axis, when at most `6 / zoom` document units, shifts the whole set; every pair of lines that coincide within `0.01` after the shift draws a guide. The computation is made afresh at every pointer move from the snapshot and the pointer.
- **Resize**: only the dragged edges are candidates (the left, centre and right lines for a vertical edge; top, middle and bottom for a horizontal one). The width or the height also snaps to a reference size within the same threshold and then draws a dimension marker on both boxes. The smaller distance wins on an axis and a tie goes to the edge.
- **Modifiers**: Alt (resize about the centre) applies the edge correction to the raw delta and the doubling lands the dragged edge exactly on the line; Shift on a corner applies the ratio after the snap, so the ratio decides the final size and an edge the projection pulls off its line draws no guide. Neither ever matches a size. An edge handle under Shift is not a corner: it aligns as without Shift.

Size matching compares the new width or height with the sizes of the same references (every shape except the resized one and, for a Base, its members).

Alternative rejected: a `Guides` mode (off/always/never); the brief asks for one boolean and one switch.

## Decision 3: priority — the guide, then the magnet, then the clamps and the minimum

The chain of a gesture is fixed:

1. The guide shift or the guide correction on each axis (`6 / zoom`).
2. The magnet of the grid on the axes the guide left free, from the same unsnapped pointer; when the setting is off, both axes run the magnet as before.
3. The Base non-overlap clamp for a move, the minimum size then the `ResizeClamp` for a resize; both win.
4. The accepted position or the final box.
5. The guides and the markers are computed from the final position or box, never from the candidate.

Two readings of the specs are recorded here because the artifacts conflict:

- A guide that joins the two boxes **at their contact** (one box's right side touching the other's left side, their heights overlapping) is not drawn: that line belongs to the non-overlap rule, not to the guides. This is what "no guide is drawn for an alignment the contact took away" requires at exact contact, where the two sides coincide by construction.
- A move or a resize whose offset the clamp had to correct draws **no guide and no marker at all** for that gesture: the contact owns it, and the middle lines of two same-sized Bases would otherwise show guides the user did not ask for. Without a correction the guides of the final position are drawn as usual.

## Decision 4: drawing — a camera-space layer with one-pixel strokes

`Scene` adds one `g[data-testid="guides"]` inside the camera group, after the shapes and before the overlay that holds the selection outlines: above the shapes and below the selection outline, as the requirement states. It takes no pointer event. A guide is a `<line>` with `stroke="#ff2d95"`, `stroke-width="1"` and `vector-effect="non-scaling-stroke"`, so it is one screen pixel at every zoom; its `data-axis`, `data-at`, `data-from`, `data-to` keep the document coordinates the core gave (the 8-pixel margin already included, in document units). A size match is a group `guide-size-<i>` with `data-axis` and `data-value` holding one line and two end ticks per box; a width runs along the top edge, a height along the left edge, the ticks turning away from the box. The ticks are 4 document units long, so the cache never depends on the camera: a pan and a zoom keep the layer as it is, and only a change of the two lists rebuilds it. (The plan suggested 4 screen pixels; the camera-free cache of the same plan wins over that detail.)

The e2e reader `readGuides` in `e2e/helpers/editor.ts` reads the lines and the markers by `data-testid`, never by pixel.

## Decision 5: one gesture stays one undo step

The guides change the geometry a gesture writes, never how it is recorded: a move records the `Entry::between` of the snapshot and the document, a resize the shape and its members, and the extra shift is part of the recorded state. The guides are session view data, dropped when the gesture ends (release or Escape), so undo and redo never restore or clear them. The switch records nothing.

## Decision 6: existing tests and fixtures

The guides are on by default, so a gesture that ends within 6 screen pixels of an alignment now lands on the line. Tests about something else keep their intention by seeding `settings: { guides: false }` (or by turning the switch off), never by loosening an assertion: `board-interaction` "Threshold does not depend on zoom" and "Press on an unselected shape selects it then drags it", `shape-definitions` "A free shape moves alone", and the Rust tests `the_threshold_is_in_screen_pixels_at_every_zoom`, `pressing_an_unselected_shape_selects_it_then_drags_it`, `a_free_shape_moves_alone`. The three "writes unchanged" model tests gain `"guides":true` in their settings, because the field is always written like the other settings.

The parity fixtures keep their events; `withDefaults` gains `guides: true`. Only `avatars` was re-recorded: its recorded drag ends with the avatar's centre 2 document units from the centre of its Base, so the avatar now lands at x = 298 instead of 300. The re-record also refreshes the `performance.now` timestamps of the log, which carry no behaviour.

## Values chosen by the editor (not unFIX facts)

The threshold of 6 screen pixels; the coincidence tolerance of 0.01 document units; the margin of 8 screen pixels at each end of a guide; the colour `#ff2d95`; the 4-document-unit end ticks; the same-width and same-height matching; the guides on by default. The guides are an editor aid and add no rule of the unFIX model; they must not be presented as an unFIX fact in the interface or the docs.

## Consequences

- `crates/board-model/src/lib.rs` (`Settings.guides`).
- `crates/board-core/src/guides.rs` (new), `editor.rs` (the move), `editor_resize.rs` (the resize), `input.rs` (`SetGuides`), `delta.rs` (the two lists, the four types, `guides_enabled`).
- `src/app/board/scene.ts` (the layer, the lines and the markers), `board/gateway.ts`, `BoardPage.tsx`, `Toolbar.tsx`, `src/i18n/{en,fr}.ts`, `src/app/icons/keys.ts`, `assets/pictos/ui-guides-{on,off}.svg` and their README rows.
- Tests: the new `e2e/alignment-guides.spec.ts` (twenty-eight scenarios), new scenarios in `base-non-overlap.spec.ts`, `grid-snap.spec.ts`, `icon-toolbar.spec.ts`, `document-file.spec.ts` and `undo-redo.spec.ts`, the name assertions of `i18n.spec.ts`, the helper `readGuides`, Rust tests in `guides.rs`, `editor_tests.rs`, the model and the codec, and the `avatars` parity fixture.
- No change to the `HostAdapter`, the Electron shell, the file format version (1), the palette or the palette tiles.
- Out of this change: equal spacing distribution, guides on a rotated edge (no kind rotates), alignment between two shapes that both move, a configurable threshold, and guides outside a move or a resize.
