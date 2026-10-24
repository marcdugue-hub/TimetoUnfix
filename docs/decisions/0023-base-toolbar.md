# 0023 - The Base toolbar: change the type in place, give the Base a grey fill

**Status**: Accepted pending the owner's review of the values listed under "Values chosen by the editor" (change `base-toolbar`, 2026-10-23). The owner decided before the design (issue #29): a selected Base shows a small toolbar above it with four type buttons and six fill swatches, drawn from the avatar toolbar pattern.

## Context

The type of a Base is read from the pattern of its outline (V8, `unfix/02-lire-le-schema.md`), so changing the type meant deleting the shape and drawing it again: the members, the label and the place in the paint order were lost. And `unfix/` gives a Base no fill of its own (V1): a diagram could only mark a frame with a Post-it behind it.

The avatar toolbar (`AvatarToolbar.tsx`, change `avatar-smileys`) already establishes the pattern of a floating toolbar: a session object published by the gateway, placement from the measured size, `IconButton`s with accessible names and tooltips, a press that keeps the focus on the board. `base-resize` (decision 0022) gave every Base its eight handles, so the toolbar must leave them reachable. The page draws shapes from their definitions through `figure()` (`src/app/board/figure.ts`), the same function the palette tiles use, and the model holds per-shape data as optional fields written only when set (`text`, `avatar`).

## Decision 1: the fill is one optional field of the shape, with no format bump

`Shape` gains `fill: Option<String>` with `#[serde(default, skip_serializing_if = "Option::is_none")]`, so `document.json` writes `fill` only when the shape has one, and a file written before the change reads back with no fill. The value is the color string exactly as it was set (`#bfbfbf`), not an index into the palette: the six greys are a choice of the interface, and a document may hold any color (written by hand, or by a later version that offers more). The core does not validate the syntax: it holds a string and draws nothing with it, and the page uses it as a CSS color.

The clipboard text and the file codec serialize the shape as a whole, so both carry the field with **no code change**; only their tests changed. There is no format version bump, since the field is additive and optional, like `avatar` and `text` before it. The format version stays 1.

Rejected: a `baseFill` sub-object or a `style` object on the shape. One color needs one field, and the nested shape of `avatar` exists because a face and a role belong together; a fill does not.

## Decision 2: two inputs, one shared helper, one entry each

`crates/board-core/src/input.rs` gains `SetBaseKind { kind, t }` and `SetBaseFill { fill, t }` (`#[serde(default)]` on `fill`, so an absent value is "no fill"). `Editor::handle` routes them to `crates/board-core/src/editor_base.rs`, and they join the list of inputs that a text open for editing swallows, next to `SetAvatarFace`.

Both call one helper, modelled on `change_avatar`:

1. return unless the gesture is `Idle`;
2. take the selection; return unless it holds exactly one id whose definition has `role == Role::Container` (the rule reads the role, never the key, so the four Base types are covered by construction);
3. clone the shape as `before`, apply the change to `after`;
4. return when `after == before` — this is what makes "a press on the current type or fill adds no step" true, with no special case;
5. write it, record `Entry { ops: vec![Op::Modify { before, after }] }`, mark the id dirty.

The kind input is accepted only for a key the table defines **and** whose role is `Container`: a page bug or a hand-written log entry can never turn a Base into a Crew, which would leave its members parented to a non-container. The fill input is `Some(color)` or `None`, and an empty string is read as `None`; it changes no other field. Because `Op::Modify` holds the whole shape, undo and redo restore the kind or the fill with no special code, and a no-op press does not call `record`, so it does not clear the redo stack.

## Decision 3: the page publishes a Base session and relays two commands

`src/app/board/gateway.ts` gains `BaseSession { id, kind, fill, anchor }` in `UiState.base`, computed like `avatarSession`: exactly one selected shape, whose definition has `role === 'container'`, `!delta.dragging`, `!delta.resizing` and `!delta.editing`; the anchor is the screen box of the Base (camera applied), and the same object is returned while nothing moved, so the toolbar does not re-render on every frame. The fill is read from `scene.dataOf(id)?.fill`.

`!delta.resizing` is how "no gesture is running" covers a resize: `Delta.dragging` covers a drag and a rectangle or lasso only, and adding the resize to it would change a field that other views read; the gateway composes the two instead. A press on a handle without movement is not a started resize, so the toolbar stays.

Two commands, each one recorded input: `setBaseKind(kind)` and `setBaseFill(fill: string | undefined)`.

## Decision 4: the toolbar follows the avatar toolbar pattern, with a 12-pixel gap

`src/app/BaseToolbar.tsx` is built on the same primitives and the same arithmetic as `AvatarToolbar.tsx`: `MARGIN` 8, placement above (or below when there is no room) from the measured size, clamped inside the board, `clearOfZoomCluster`, a `ResizeObserver` for a size change, `IconButton` with `pressed` for `aria-pressed`, `onMouseDown` that keeps the focus on the board, `data-testid="base-toolbar"`, and a `key` by shape id in `BoardPage.tsx`.

The gap to the Base is **12** screen pixels, not the 8 of the avatar: a resize handle is hit within 6 pixels of its center, so 8 would leave 2 pixels of slack, and 12 keeps the top and bottom handles clear at every zoom.

Two groups in the bar, each a `fieldset` with a name (the four type buttons and the six swatches), separated by a thin divider. The type buttons call `figure(def, 20, 20, false, 0.55)` — the same function as the palette tile — on the four Base definitions in the order of the table, so each mini outline carries the dash pattern of its type and no drawing code is duplicated. The swatches are plain colored squares; "No fill" is a white square with a border. Every button is icon-only with an accessible name and a tooltip, through the dictionaries.

Test hooks: `base-kind-<kindKey>` for the four type buttons, `base-fill-none` and `base-fill-<hex without #>` for the five swatches.

## Decision 5: the fill is drawn under the outline and under the members, and the house keeps no board-colored patch

`figure()` keeps drawing the figure of a definition. A new `fillLayer(def, w, h, color)` in `figure.ts` returns the primitive of the box, filled, with no stroke, and the scene draws it first: `[fillLayer, ...figure(def, …), ...iconLayer(…)]`. The rule that decides whether a shape draws a fill is read from the definition: a kind whose `style.fill` is absent is an outline, and only an outline draws the fill of its shape; today that is the four Bases only, and every other kind keeps ignoring the field. The fill element is inside the shape group, which the paint order puts before the members, so the members are drawn in front of it; the outline element comes after the fill, so the dash pattern stays visible over it.

The house of a Base sits astride the bottom of the outline and carries a backing of the board color that hides the outline behind it (`iconLayer`). On a filled Base that backing would be a board-colored patch in the fill; `iconLayer` therefore takes the backing color of the shape (the fill when it has one, the board color otherwise).

`scene.drawShape` adds the kind and the fill to the content signature and writes the color on the group (`data-fill`), so a fill change, and a kind change, redraw the shape from the delta without a new delta field. The selection outline signature takes the kind too, so a type change redraws it.

Hit testing is untouched: `Editor::hit` hits a container by `distance_to_outline` only, so a fill can never capture a press inside the ellipse, and the fill element takes no pointer event. Membership, footprint and non-overlap use the polygon, not the drawing, so nothing changes there either.

## Decision 6: the type change is limited to the Base kinds

Both the page and the core only offer, and only accept, a kind whose definition has the container role. The toolbar lists exactly those four definitions, and the core refuses any other key even if a page or a log entry asks for it. So a Base can never become a Crew through the toolbar, and a member can never end up with a non-container parent.

## Decision 7: shell independence

**None through the `HostAdapter`.** The toolbar is page UI with no native surface; the new field is written and read by the Rust codec inside the bytes the host already moves, so no IPC handler, dialog, window, menu entry or preload function changes. The web build and the desktop shell behave identically, and the file format version stays 1.

## Decision 8: names and dictionaries

`src/i18n/en.ts` and `fr.ts` gain `base.toolbar` ("Base options" / « Options de la Base »), `base.types` ("Type" / « Type »), `base.fills` ("Fill" / « Remplissage »), `base.fill.none` ("No fill" / « Aucun remplissage ») and `base.fill.lightest` … `base.fill.darkest` ("Lightest grey" … "Darkest grey" / « Gris très clair » … « Gris très foncé »). The four type buttons reuse the existing `kind.base*` keys, so a type button and a palette tile name the same type with the same words in both languages. French keeps the unFIX terms as they are (Base is not translated), per `unfix/10-sources-et-limites.md`.

## Values chosen by the editor (not unFIX facts)

The six greys `#e8e8e8`, `#d4d4d4`, `#bfbfbf`, `#a6a6a6`, `#8c8c8c`, offered in that order after "No fill"; the 12-pixel gap to the Base; the accessibility pattern of two named groups; the mini outlines at 20 by 20 with a 0.55 scale. `unfix/` gives no fill palette and no toolbar; V1 only says that a Base has no fill of its own, which stays true of the definition.

## Consequences

- `crates/board-model/src/lib.rs`: `Shape.fill`, written only when set, with its three tests.
- `crates/board-core/src/editor_base.rs` (new), `input.rs`, `editor.rs`, `editor_lifecycle.rs`: the two inputs, the helper, the routing and the empty fill of a new shape.
- `src/app/board/gateway.ts`, `src/app/BoardPage.tsx`, `src/app/BaseToolbar.tsx` (new), `src/app/board/figure.ts`, `src/app/board/scene.ts`, `src/i18n/{en,fr}.ts`.
- Tests: `e2e/base-toolbar.spec.ts` (new), `e2e/unfix-shapes.spec.ts`, `e2e/shape-definitions.spec.ts`, `e2e/document-file.spec.ts`, `e2e/clipboard.spec.ts`, `e2e/undo-redo.spec.ts`, `e2e/i18n.spec.ts`, plus Rust unit tests.
- No parity fixture was regenerated: no recorded session presses the toolbar, and the toolbar lives outside the SVG. No change to the `HostAdapter`, the Electron shell, the file format version, the palette or the camera.
- Out of this change: a fill on any other kind (the field is kept, not drawn), a color picker, a custom color, transparency, a type change between a Base and a non-Base, a type change of several shapes at once, and a type in the palette.
