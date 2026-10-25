# Design

## Context

See `proposal.md` — Why for the motivation and `specs/` for the requirements. The current state that shapes the approach:

- `Settings` (`crates/board-model/src/lib.rs`) holds `non_overlap`, `member_non_overlap`, `scale_members` and `shadows`. Each is written in `document.json`; the three later ones carry `#[serde(default = "enabled")]` so a file written before them reads them as on. `Delta` (`crates/board-core/src/delta.rs`) relays each one to the page, `UiState` (`src/app/board/gateway.ts`) publishes it, and `src/app/Toolbar.tsx` shows it as an `IconButton` with `checked` (`aria-checked`), an on/off icon pair, an accessible name and a tooltip. A switch is set by `Input::Set…` and never records a history entry.
- A move is `Translating` in `crates/board-core/src/editor.rs`: `start_translating` snapshots the moving set (the selection plus the members of a selected Base, from `moving_set`), `translate` computes the offset from the press point at every move, applies the `TranslateClamp` of `base-non-overlap` when that setting is on, then `apply_offset` writes the snapshot plus the accepted offset. The offset is already recomputed from the press point and never accumulated.
- A resize is `Resizing` in `crates/board-core/src/editor_resize.rs`: `apply_resize` computes a delta from the press point, asks `resize::resized` for the box (modifiers, limits), lets `ResizeClamp` stop it against another Base footprint, then scales the members with `member_box`.
- A creation is `create_shape` in `crates/board-core/src/editor_lifecycle.rs`: the default size is centred on the click, the parent comes from the centre, and a Base goes through `placement::place` when the non-overlap rule is on.
- The page draws the board with `Scene` (`src/app/board/scene.ts`): the root SVG holds `<defs>`, then a camera group with the shapes and the overlays, then screen-space groups for the group outlines, the brush and the handles. The board background is the SVG element's CSS background `#f2f2f2` (V1 in `unfix/02-lire-le-schema.md`). `Scene.apply` receives one `Delta` per input and already caches signatures (camera, handles, brush, group outlines) so that an unchanged view is not rebuilt.
- The grid is an editor aid, not a statement of the unFIX model: `unfix/` says nothing about grids or snapping, and the app adds no rule to the model (`unfix/02-lire-le-schema.md`, `unfix/17-regles-implicites.md`). It is a document setting the user turns on, like the non-overlap switch, and it narrows nothing that the user can do.

## Goals / Non-Goals

**Goals:**
- One pure, unit-tested function decides a snapped value; the gestures only say which corner or edge feeds it.
- One grid layer for the whole board, drawn under every shape and updated by camera changes alone.
- Two settings that copy the chain of the existing four switches end to end, with no new mechanism.
- No accumulated snap and no drift: every step is computed from the snapshot and the unsnapped pointer.

**Non-Goals:**
- No grid-aware size for a created shape (the default size stays the default size), no snapping of the centre of a shape, no alignment guides, no distance threshold or configurable spacing.
- No grid in exported images or in the palette tiles, no grid node per dot, no grid in the document beyond the two booleans.
- No change to paste, duplicate, the composition commands, the non-overlap rules, the paint order, the file format version or the shell.

## Decisions

### D1: Two settings with a false default, written like the four others

`crates/board-model/src/lib.rs`:

```rust
pub struct Settings {
    // …
    /// The dot grid behind the shapes (`grid-snap`). Off by default.
    #[serde(default)]
    pub grid: bool,
    /// The magnet that snaps gestures to the grid (`grid-snap`). Off by default.
    #[serde(default)]
    pub snap: bool,
}
```

`#[serde(default)]` on a `bool` reads a missing field as `false`, which is the default the brief asks for; both fields are always written (no `skip_serializing_if`), like the four existing settings, so a save of this version records `"grid":false,"snap":false` when they are off. A document written before this change has no field and opens with both off. The format version stays 1: the fields are additive and optional, and a previous version ignores them.

The chain copies `shadows` exactly: `Input::SetGrid { enabled, t }` and `Input::SetSnap { enabled, t }` in `input.rs`, routed in `Editor::handle` to `self.doc.settings.grid` and `self.doc.settings.snap` with no history entry; `Delta.grid` and `Delta.snap`; `UiState.grid` / `UiState.snap` and `setGrid` / `setSnap` in `gateway.ts`; `grid` / `snap` state in `BoardPage.tsx`; two `IconButton`s in `Toolbar.tsx`. The values travel in the recorded log like the other settings, so a replayed session reproduces them.

Alternative rejected: a single `grid` setting with a mode (`off`, `grid`, `snap`, `both`). The brief makes the two independent, and a mode would make the toolbar switches lie about their state and would complicate the file with a value that has no natural order.

### D2: One screen-space pattern draws every dot

`Scene` gains a grid layer as the first child of the root SVG after `<defs>`, before the camera group:

```
<defs> … </defs>
<rect data-testid="grid-layer" fill="url(#grid-pattern)" pointer-events="none">  (screen space)
<g class="camera">  shapes, selection outlines, brush … </g>
<g> group outlines </g>
<g> brush </g>
<g> handles </g>
```

The pattern is one `<pattern id="grid-pattern" data-testid="grid-pattern" patternUnits="userSpaceOnUse">` with one `<circle>`. Because the camera group comes later in DOM order, every shape is painted over the grid, a Crew/Turf/Post-it/filled Base hides the dots, and a Base with no fill lets them show. The rectangle takes no pointer event; the core does the hit testing from the board events, never from the SVG.

The grid lives in screen space, on purpose:

- The tile is `GRID_SIZE * zoom` square, so the spacing follows the zoom.
- The circle is at the centre of the tile with a radius of `1.2` screen pixels, so it keeps that size at every zoom; the pattern is never inside the camera group, so it needs no compensating factor.
- `patternTransform="translate(ox oy)"` with
  `ox = mod(-camera.x * zoom - tile / 2, tile)` and the same on `y`, puts the dot centres at `(20k - camera.x) * zoom`, which are the document multiples of 20 under the current camera. A pan or a zoom changes only the tile and the two offsets.
- The layer is hidden with `display="none"` when the grid setting is off **or** the tile is under 8 pixels. At exactly 8 pixels it is drawn: the brief says "under 8".
- Colour `#c4c4c4`, radius `1.2`, both constants of the page next to the other drawing constants.

`Scene` keeps a grid signature of the setting, the camera and the visibility, and only touches the two pattern attributes and the layer's `display` when it changes; no shape and no text is rebuilt. There is no element per dot, so the cost is constant whatever the visible area, the document or the zoom. The magnet is core state and keeps working when the layer is hidden by the threshold or by the setting.

Alternative rejected: a pattern inside the camera group. Its circle would scale with the zoom, so the radius would have to be rewritten as `1.2 / zoom` at every camera change, and the rectangle would have to be sized in document coordinates to the viewport; screen space gives the same look with less arithmetic.

Alternative rejected: one `<circle>` per visible dot. It is the obvious implementation and the one the brief forbids: the node count would grow with the zoom and the window size.

### D3: The magnet is pure arithmetic, applied at the three gestures that own a placement

A new module `crates/board-core/src/grid.rs`:

```rust
/// Document units between two dots (`grid-snap`).
pub const GRID_SIZE: f64 = 20.0;

/// The nearest multiple of `GRID_SIZE` to `value`, with no threshold. A tie goes away from zero,
/// as Rust's `round` does; the specs never ask for a particular side of a tie.
pub fn snap(value: f64) -> f64 {
    (value / GRID_SIZE).round() * GRID_SIZE
}
```

It is declared in `lib.rs` and tested with `cargo test` (positive, negative, zero, a tie, a value just under and just over a dot). No clock, no random source, no page: the same rule runs natively and in the WASM build.

**Move (`editor.rs`).** `translate` already has the `snapshot` (the moving set) and the unsnapped `target` offset. With `settings.snap` on, it replaces the target by the offset that puts the top-left of the snapshot's bounding box on a dot:

```rust
let (min_x, min_y) = snapshot bounds;
let snapped = pt(
    grid::snap(min_x + target.x) - min_x,
    grid::snap(min_y + target.y) - min_y,
);
```

Then the non-overlap clamp runs on `snapped` exactly as it runs on `target` today; the clamp's result is the accepted offset, so a Base stopped at contact stays there even if that is off-grid, and the magnet applies again on the next move that is free. Nothing is accumulated: the snapshot is the state at the press, and the pointer position is the unsnapped one of the current move, so a back-and-forth ends where the final pointer position snaps, with no drift.

The bounding box is taken over the whole moving set, which is what `moving_set` already builds: the selection plus the members of a selected Base. A group is selected as its shapes (`groups`), and a Base carries its members, so one box covers a single shape, a Shift selection, a group and a Base with its members. Members are never snapped on their own.

**Resize (`editor_resize.rs`).** In `apply_resize`, the raw delta comes from the pointer. When the magnet is on, and neither Alt is held nor Shift on a corner, each axis whose edge the handle drags is snapped before `resized`:

- `sx < 0` drags the left edge: `delta.x = snap(start.x + delta.x) - start.x`.
- `sx > 0` drags the right edge: `delta.x = snap(start.x + start.w + delta.x) - (start.x + start.w)`.
- `sx == 0` drags no vertical edge: `delta.x` is unchanged; same on `y`.

`resized` then applies the limits, so the minimum size wins over the snap; the `ResizeClamp` then applies the Base footprint rule, so a contact wins over the snap; the members are scaled from the final snapped box by `place_members`, and are not snapped themselves; the auto/fit rules of a free text apply after and win like the minimum. Alt (all handles) and Shift on a corner keep their arithmetic and never snap. The delta is still computed from the press point at every move, then snapped, so no earlier move sticks.

**Creation (`editor_lifecycle.rs`).** With the magnet on, `create_shape` takes the top-left corner it computed for the click and snaps `x` and `y` before anything else; the centre used for the parent and for `placement::place` is the centre of the snapped box, and the default size is untouched. The placement of a Base that would overlap another then runs on that centre and can push the Base off-grid: the clamp wins. With the magnet off, the existing "centred on the click" path is byte for byte the same.

Alternative rejected: snapping inside `moving_set`, `resized` or `place`. Those are shared with the composition commands, paste and the non-overlap placement; snapping there would make commands snap, which the brief forbids, and would give the rules two masters.

**Commands that never snap.** Duplicate (`duplicate_selection`), paste (`paste_fragment`) and the composition commands (`editor_compose.rs`) never call the snap arithmetic: they keep their own placement. There is no keyboard nudge in the board today; the requirement records that a nudge, when one is added, will not snap, and the design leaves the arrow keys out of `key_down`.

### D4: Two icon switches after the four rule switches

`src/app/Toolbar.tsx` gains two `IconButton`s after the shadows switch and before the language separator:

| Setting | Test id | English name | French name | On / off icons |
|---|---|---|---|---|
| grid | `grid-toggle` | Show the grid | Afficher la grille | `ui-grid-on` / `ui-grid-off` |
| snap | `snap-toggle` | Snap to the grid | Aligner sur la grille | `ui-snap-on` / `ui-snap-off` |

Both use `checked` (so `aria-checked`), the shared tooltip of `IconButton`, and the `toolbar.grid` / `toolbar.snap` keys of `src/i18n/en.ts` and `fr.ts`. The brief names the test ids `grid-toggle` and `snap-toggle`, so those are used even though the four older switches end in `-switch`; the difference is recorded here.

Four new pictograms in `assets/pictos/` (Lucide `grid-3x3` and `magnet`, ISC, like the rest of the set), with their rows in `assets/pictos/README.md` and the existing licences. The on and off drawings differ, and the two pairs are pairwise different from the four existing switch pairs, as `icon-toolbar` requires. `src/app/icons/` already loads every file of the folder by stem, so no index change is needed.

The switches are independent of the four rule switches and of each other. Pressing one changes only its own setting; no shape moves, no undo step is recorded, and a language change renames both at once through the dictionaries.

### D5: One gesture stays one undo step

Snapping changes the value a gesture writes, never how it is recorded. A snapped move records the `Entry::between` of the snapshot and the document exactly as today; a snapped resize records the Base and its members; a snapped creation records the created shape at its snapped place. Undo and redo restore the recorded states without re-applying the magnet, as `undo-redo` already states for the non-overlap rule. The two switches go through the `SetGrid` / `SetSnap` inputs, which record nothing, like `SetShadows`.

### D6: The file and the replay helper

The codec (`crates/board-file`) serialises `Settings` from the model and needs no change. The model tests state that both fields default to false, are written, and read false when absent; the codec tests open a hand-built `document.json` without them and read both off. `e2e/replay-fixtures.spec.ts` `withDefaults` gains `grid: false` and `snap: false`: a fixture recorded before the change fills them with the default, and because no recorded session presses either switch and both gestures stay free with the magnet off, every committed fixture keeps its expected document and no fixture is regenerated.

### D7: Tests

Rust first (`npm run test:core`), then Playwright one test per scenario, named `<Requirement> › <Scenario>` exactly as in the specs.

- `crates/board-core/src/grid.rs`: the pure snap function (nearest, negative values, zero, a tie, no threshold).
- `crates/board-core/src/editor_tests.rs`: a snapped move lands on a dot; the box is the one of a Base and an overhanging member; a selection and a group snap as one block; the clamp wins at contact; a snapped resize lands the dragged edge(s); the opposite edge stays; Alt and Shift-on-a-corner do not snap; the minimum wins; a snapped creation lands its top-left corner; the Base placement wins; `SetGrid` / `SetSnap` change the settings and record no entry; the default settings are false.
- `crates/board-model/src/lib.rs`: the two defaults, their JSON, and a document without them reading false.
- `crates/board-file/tests/codec.rs`: the two settings survive a save and an open, and a file without them opens with them off.
- Playwright: new `e2e/grid-snap.spec.ts` for the twenty-two scenarios of the new capability, and the new scenarios of `board-interaction`, `shape-resize`, `shape-lifecycle`, `base-non-overlap`, `document-file`, `icon-toolbar` and `undo-redo` in their files. The grid layer is read from its `data-testid`, the pattern from `pattern`/`circle` attributes (`width`, `height`, `r`, `fill`, `patternTransform`) and the DOM order from the root children; one scenario reads a rendered pixel through a Base with no fill with the existing `e2e/helpers/pixels.ts`, because "the dots show through" is a pixel fact. Every other assertion is attributes, the document or the history.
- `e2e/replay-fixtures.spec.ts` and the whole suite run at the end; no fixture is regenerated. The existing count and name assertions of `e2e/icon-toolbar.spec.ts` and `e2e/i18n.spec.ts` are updated for the two extra switches, which is a legitimate consequence of the change and is named in the commit.

### D8: Shell-dependent parts

**None through the `HostAdapter`.** Both settings travel inside `document.json`, in the bytes the host already moves; the switches are page UI; the magnet is core arithmetic. No IPC handler, dialog, menu, preload function, `app://` route or Electron file changes, and the web build and the desktop app behave identically.

### D9: Spec bookkeeping

All eight delta files keep every existing scenario name of the requirements they modify, so no test name moves. New scenarios are appended to the owning requirement:

- `grid-snap` is new, with its `Purpose`; it owns the drawing, the two settings and the generic magnet rules.
- `board-interaction` "Moving a Base with its members" gains four scenarios (single shape, Base with an overhanging member, selection, group).
- `shape-resize` "Dragging a handle resizes the shape" gains six scenarios, and "The members of a Base are scaled with it" one; its text gains the magnet sentence.
- `shape-lifecycle` "Creating a shape with an armed tool" gains one scenario and the magnet sentence.
- `base-non-overlap` gains one scenario in each of the three requirements that a snap could fight (move, creation, resize), and one sentence each.
- `document-file` "The document settings are written in the file" gains the two settings and two scenarios; the default sentence now covers a setting that is off by default.
- `icon-toolbar` "The toolbar shows icons, not text" and "The toolbar commands keep their behavior" gain the two switches in their text (the counts in two THENs become "the switches"), and a new requirement, "The grid and the magnet are two switches in the toolbar", holds the two toggles.
- `undo-redo` gains "A snapped drag is one undo step" and the two switch scenarios.

Three THEN clauses change wording without changing their scenario name (the switch counts in `icon-toolbar`), which keeps the tests named as before. No requirement is removed or renamed.

## Risks / Trade-offs

- **The magnet fights the pointer at low zoom** → that is what a magnet is; both settings are off by default and the switch is one press away. A 1-pixel move can jump up to 10 units, which the "nearest point, no threshold" scenario states.
- **A pattern with a sub-pixel tile at low zoom** → below 8 pixels of spacing the layer is hidden, which is exactly the noise the brief wants to avoid; the magnet keeps working.
- **Fractional camera and zoom** → the offsets use a positive modulo of the screen-space tile, so the dots stay seamless; the dot radius stays 1.2 screen pixels by construction.
- **The grid layer in the DOM order** → it is a sibling before the camera group, not a background of the shapes group, so a future reordering of the scene must keep that order; the DOM-order scenario and the `data-testid` make a regression visible.
- **Replay fixtures** → a new setting written by default can break the document comparison; `withDefaults` fills the two false values, and no fixture is regenerated. A fixture diff would be a regression to investigate, not to record again.
- **Grid vs unFIX** → the grid is an editor aid and adds no rule to the model; it must not be presented as an unFIX fact in the interface or the docs.
- **A snapped drag on an off-grid selection** → the box's top-left moves to a dot, so individual shapes that were off-grid stay off-grid relative to it; that is intended (the set is rigid) and the scenarios state it.

## Migration Plan

No migration. An older document has no `grid` and no `snap` field and opens with both off, the format version stays 1, and a document written after the change can still be opened by the previous version, which ignores the two fields and every shape as before. Rolling the code back loses the on state of the two settings and nothing else. No fixture is regenerated: the replay helper fills the two defaults.

## Open Questions

None that change a spec, the approach or the tasks. The choices left open by the brief are recorded here: the dot radius is fixed at exactly 1.2 screen pixels (D2), a tie in the snap goes away from zero (D3), the two fields are always written so a new save names them explicitly (D1), and the grid and snap test ids follow the brief's `-toggle` form rather than the older `-switch` form (D4).
