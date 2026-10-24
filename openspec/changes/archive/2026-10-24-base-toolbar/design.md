# Design

## Context

See `proposal.md` - Why for the motivation and `specs/` for the requirements. The current state that shapes the approach:

- The four Base kinds are four rows of `crates/board-model/src/definitions.rs` that differ only by `style.dash`; the role that every rule reads is `Role::Container`.
- A shape is drawn from its definition by `figure()` (`src/app/board/figure.ts`), which the palette tile (`src/app/Tile.tsx`) also calls, so a tile cannot disagree with its shape. The definition of a Base gives no fill (V1 in `unfix/02-lire-le-schema.md`).
- The only per-shape data beyond geometry are `text` and `avatar`, both optional and skipped when absent (`crates/board-model/src/lib.rs`); the file codec serializes the `Shape` as it is and the clipboard text is the same `Shape` JSON (`crates/board-file/src/clipboard.rs`).
- `AvatarToolbar.tsx` already establishes the pattern of a floating toolbar: a session object published by the gateway (id, look, screen anchor), placement from the measured size, `IconButton`s with accessible names and tooltips, a press that keeps the focus on the board. `Delta.dragging`, `Delta.editing` and `Delta.resizing` tell the page when to hide it.
- `base-resize` (merged) gives every Base eight handles, hit within 6 screen pixels of their center.
- Document settings are additive optional fields, defaulted on read, with no format version bump; the same rule applies to a new optional shape field.
- `src/layering.test.ts` and `crates/board-core/tests/layering.rs` keep the layers apart: only the gateway imports values from `src/core-pkg`, and the core decides, the page draws.

## Goals / Non-Goals

**Goals:**
- One optional field carries the fill, written only when set, with no format bump and no change to the clipboard or codec code.
- Two core inputs, one per gesture, each one `Entry` and nothing else: no rule (hit test, membership, footprint, paint order) reads the new field.
- A toolbar that reuses the avatar toolbar pattern and the `figure()` drawing shared with the palette, so that the type buttons cannot drift from the drawn types.
- The fill drawn under the outline and under the members, and outside the hit area.

**Non-Goals:**
- No fill for any other kind (the field is kept, not drawn), no color picker, no custom color, no transparency, no fill of a Forum or a Crew.
- No change of type between a Base and a non-Base kind, no type change of several shapes at once, no type in the palette (the type is still chosen at creation by the tile).
- No change to the `HostAdapter`, the shell, the file format version or the camera.

## Decisions

### D1: The fill is one optional field of the shape

`Shape` gains `fill: Option<String>` with `#[serde(default, skip_serializing_if = "Option::is_none")]`, so `document.json` writes `fill` only when the shape has one and a file written before this change reads back with no fill. The value is the color string exactly as it was set (`#bfbfbf`), not an index into the palette: the six greys are a choice of the interface, and a document may hold any color (a file written by hand, or by a later version that offers more). The core does not validate the syntax: it holds a string and draws nothing with it; the page uses it as a CSS color. The clipboard text and the file codec serialize the shape as a whole, so both carry the field with **no code change**; only their tests change. No format version bump: the field is additive and optional, like `avatar` and `text` before it.

Alternative rejected: a `baseFill` sub-object or a `style` object on the shape. One color needs one field, and the nested shapes of `avatar` exist because a face and a role belong together; a fill does not.

### D2: Two inputs, one shared helper, one entry each

`crates/board-core/src/input.rs` gains `SetBaseKind { kind: String, t }` and `SetBaseFill { fill: Option<String>, t }` (`#[serde(default)]` on `fill`, so an absent value is "no fill"). `Editor::handle` routes them to a new module `editor_base.rs`, and adds them to the list of inputs that a text open for editing swallows, next to `SetAvatarFace`.

Both call one helper, modelled on `change_avatar`:

1. return unless `Gesture::Idle`;
2. take the selection; return unless it holds exactly one id whose definition has `role == Role::Container` (the rule reads the role, never the key, so the four Base types are covered by construction);
3. clone the shape as `before`, apply the change to `after`;
4. return when `after == before` — this is what makes "pressing the current type or fill adds no step" true, without a special case;
5. write it, record `Entry { ops: vec![Op::Modify { before, after }] }`, mark the id dirty.

The kind input is accepted only for a key the table defines **and** whose role is `Container`: a page bug or a hand-written log entry can never turn a Base into a Crew, which would leave its members parented to a non-container. The fill input is `Some(color)` or `None` (an empty string is read as `None`); it changes no other field. Because `Op::Modify` holds the whole shape, undo and redo restore the kind or the fill with no special code, and redo is not cleared by a no-op press (no `record` call), as the spec requires.

### D3: The page publishes a Base session and relays two commands

`src/app/board/gateway.ts` gains a `BaseSession { id, kind, fill, anchor }` in `UiState.base`, computed like `avatarSession`: exactly one selected shape, whose definition has `role === 'container'`, `!delta.dragging`, `!delta.resizing` and `!delta.editing`; the anchor is the screen box of the Base (camera applied), and the same object is returned while nothing moved, so the toolbar does not re-render on every frame. The fill is read from `scene.dataOf(id)?.fill`.

`!delta.resizing` is how "no gesture is running" covers a resize: `Delta.dragging` covers a drag and a rectangle or lasso only, and adding the resize to it would change a field that other views read; the gateway composes the two instead. A press on a handle without movement is not a started resize, so the toolbar stays and the handle stays reachable.

Two commands, each one recorded input: `setBaseKind(kind)` and `setBaseFill(fill: string | undefined)`.

### D4: The toolbar follows `AvatarToolbar.tsx`

`src/app/BaseToolbar.tsx` is a new component built on the same primitives and the same arithmetic: `MARGIN` 8, placement above (or below when there is no room) from the measured size, clamped inside the board, `clearOfZoomCluster`, a `ResizeObserver` for a size change, `IconButton` with `pressed` for `aria-pressed`, `onMouseDown` that keeps the focus on the board, `data-testid="base-toolbar"`, and a `key` by shape id in `BoardPage.tsx`. The gap to the Base is 12 screen pixels, not the 8 of the avatar: the handles are hit within 6 pixels of their center, so 8 would leave 2 pixels of slack and 12 keeps the top and bottom handles clear at every zoom.

Two groups in the bar, each a `fieldset` with a name (the type buttons and the swatches), separated by a thin divider. The type buttons call `figure(def, 22, 22, false, 0.55)` — the same function as the palette tile — on the four Base definitions in the order of the table, so each mini outline carries the dash pattern of its type and no drawing code is duplicated. The swatches are plain colored squares (`No fill` is a white square with a border); their names come from the dictionaries.

Test hooks: `base-kind-<kindKey>` for the four type buttons, `base-fill-none` and `base-fill-<hex without #>` for the swatches.

### D5: The fill is drawn under the outline, under the members, and the house keeps no board-colored patch

`figure()` keeps drawing the figure of a definition. A new `fillLayer(def, w, h, color)` in `figure.ts` returns the ellipse of the box, filled, with no stroke, and the scene draws it first: `[fillLayer, ...figure(def, …), ...iconLayer(…)]`. The rule that decides whether a shape draws a fill is read from the definition: a kind whose `style.fill` is absent is an outline, and only an outline draws the fill of its shape; today that is the four Bases only, and every other kind keeps ignoring the field. The fill element is inside the shape group, which the paint order puts before the members, so the members are drawn in front of it; the outline element comes after the fill, so the dash pattern stays visible over it.

The house of a Base sits astride the bottom of the outline and carries a backing of the board color that hides the outline behind it (`iconLayer`). On a filled Base that backing would be a board-colored patch in the fill; `iconLayer` therefore takes the backing color of the shape (the fill when it has one, the board color otherwise).

`scene.drawShape` adds the fill to the content signature and writes the color on the group (`data-fill`), so a fill change redraws the shape without touching `Delta` and without a new delta field.

Hit testing is untouched: `Editor::hit` hits a container by `distance_to_outline` only, so a fill can never capture a press inside the ellipse. Membership, footprint and non-overlap use the polygon, not the drawing, so nothing changes there either.

### D6: Shell-dependent parts

**None through the `HostAdapter`.** The toolbar is page UI with no native surface; the new field is written and read by the Rust codec inside the bytes the host already moves, so no IPC handler, dialog, window, menu entry or preload function changes. The web build and the desktop shell behave identically, and the file format version stays 1.

### D7: Names and dictionaries

`src/i18n/en.ts` and `src/i18n/fr.ts` gain `base.toolbar` ("Base options" / "Options de la Base"), `base.types` ("Type" / "Type"), `base.fills` ("Fill" / "Remplissage"), `base.fill.none` ("No fill" / "Aucun remplissage") and `base.fill.lightest`, `light`, `medium`, `dark`, `darkest` ("Lightest grey" ... "Darkest grey" / "Gris très clair" ... "Gris très foncé"). The four type buttons reuse the existing `kind.base*` keys, so a type button and a palette tile name the same type with the same words in both languages. French keeps the unFIX terms as they are (Base is not translated), per `unfix/10-sources-et-limites.md`.

### D8: Tests and fixtures

- Rust, first: `crates/board-model/src/lib.rs` for the field (written only when set, read back, old document reads with none), `crates/board-core/src/editor_tests.rs` for the two inputs (one entry each, no entry for the current value, ignored for another kind, for two shapes and while a text is open).
- Playwright, one test per scenario, named `<Requirement> › <Scenario>`: `e2e/base-toolbar.spec.ts` (new), `e2e/unfix-shapes.spec.ts`, `e2e/shape-definitions.spec.ts`, `e2e/document-file.spec.ts`, `e2e/clipboard.spec.ts`, `e2e/undo-redo.spec.ts`, `e2e/i18n.spec.ts`.
- Fixtures: no recorded session presses the new toolbar or sets a fill, and the toolbar is DOM outside the SVG, so no parity fixture should change. If one does, the diff is a regression to explain, not a fixture to regenerate.
- Existing Rust tests that build a `Shape` literal gain `fill: None`; that is a compile change, not a behavior change.

## Risks / Trade-offs

- **A fill that a later version offers** → the toolbar marks nothing (`No fill` included) and the file keeps the color; the spec's "a fill the toolbar does not offer is kept with no swatch pressed" covers it, and no warning is shown, as the product asks.
- **A fill on a container in front of the members** → the fill is inside the Base group, which the paint order puts before its members; a member drawn behind its Base by hand would be hidden by the fill, which is the order the document already holds.
- **Toolbar versus handles at a small zoom** → the Base box shrinks to a few screen pixels while the toolbar keeps its size; the 12-pixel gap still separates them vertically, and the toolbar can be wider than the Base, so it is clamped to the board instead of following the sides. Handles stay reachable because the gap is measured on the axis where they sit.
- **Toolbar versus the zoom controls** → `clearOfZoomCluster` already keeps the avatar toolbar off the zoom cluster; the Base toolbar reuses it, so the same overlap cannot appear at the bottom right.
- **An unknown `fill` type in a file** (a number, an object) → the file is refused as an invalid document, like any other malformed field; there is no silent correction.
- **The type change is only between Bases** → a Base can never become a Crew through the toolbar, so a member can never end up with a non-container parent; the core refuses any other kind even if the page asks.

## Migration Plan

No migration and nothing to roll back in a file: a document written before the change opens with no fill, and a document written after it keeps a `fill` field that a previous version ignores (serde skips unknown fields) while reading the shapes as before. Rolling the code back therefore loses only the fills, not any shape, member or setting.
