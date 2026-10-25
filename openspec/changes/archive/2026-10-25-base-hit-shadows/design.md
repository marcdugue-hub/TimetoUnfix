# Design

## Context

See `proposal.md` — Why for the motivation and `specs/` for the requirements. The current state that shapes the approach:

- `Editor::hit` (`crates/board-core/src/editor.rs`) walks the shapes in reverse paint order and asks `role_of` what a hit means: `Role::Container` is hit by `distance_to_outline <= HIT_MARGIN / zoom` (3 screen pixels), `Role::Member | Role::Free` by `point_in_convex` or the outline or the measured name. The polygon of an ellipse is inscribed with 96 segments (`geometry.rs`), so its chord error is 0.11 document units at the largest Base — below the 0.375 unit margin at the maximum zoom of 800 %.
- A press (`pointer_down`) is routed in this order: an armed tool creates; a handle resizes; otherwise the hit target selects and the gesture becomes a move, or, on the background, a rectangle. `Ctrl` held at the press on the background turns the same gesture into a lasso (`editor_brush.rs`: `Brush { path: Option<Path> }`).
- A selection by region tests a Base by `Region::touches_outline` and any other shape by `Region::touches_surface`, which is what "a region never selects a Base by its inside" already relies on.
- The document settings are `Settings { non_overlap, member_non_overlap, scale_members }` (`crates/board-model/src/lib.rs`), each written in `document.json`, each with `#[serde(default = "enabled")]` for the later ones, each relayed by `Delta` to the page, each shown as an icon switch with `aria-checked` (`src/app/Toolbar.tsx`) and each never an undo step.
- A shape is drawn by `Scene.drawShape` (`src/app/board/scene.ts`) as `[fillLayer…, figure…, iconLayer…, textNodes…]` inside a group keyed by id; the selection outline and the handles live in overlays outside the shapes group; `figure()` is shared with the palette tiles.
- The definitions table carries the visual data (`crates/board-model/src/definitions.rs`); a Base has no fill of its own, every other drawn kind has one.

## Goals / Non-Goals

**Goals:**
- One hit rule change, read from the role, so that no rule elsewhere learns the name of a kind.
- One place decides the modifier form of a press, and the existing rectangle and lasso keep their machinery.
- One document setting, following the three existing ones byte for byte in shape and behaviour.
- One shadow filter for the whole board, drawn from a definition part, so that the palette tile and the drawn shape cannot disagree about who casts one.

**Non-Goals:**
- No shadow on the palette tiles, no shadow in an export, no per-shape shadow switch, no colour or strength control.
- No change to `Region::touches_outline` / `touches_surface`, to membership, to the footprint, to the non-overlap rules or to the paint order.
- No change of the file format version (1), no new IPC, no new host surface.

## Decisions

### D1: A container is hit inside its outline, in one line of the hit test

`Editor::hit` gives `Role::Container` the same surface test as a member, plus the outline margin:

```rust
Role::Container => point_in_convex(p, &poly) || distance_to_outline(p, &poly) <= margin,
```

The paint order keeps every ordering rule the spec states, without a second pass: the walk is reverse paint order, so a member or any shape in front of the Base is asked first, and a shape behind the Base is only reached outside it (inside, the Base answers first). The box of the Base never becomes a hit area: `point_in_convex` on the inscribed ellipse polygon is the ellipse, not the box.

Everything that already keyed off "a press on a Base selects it" keeps working with no code: a drag from inside starts `Translating` with `moving_set()` (the Base plus its members), a double click inside registers a second click on the same id and opens the label, Shift adds or removes.

The two consequences are left to the page and to the specs, not to the core:

- `pointer_down` now selects the Base where it used to clear the selection, so a press inside a Base no longer reaches the "background" branch. A rectangle from inside a Base requires Alt (D2); the spec states it, and the test that asserted the old behaviour is rewritten.
- `touched_by` is unchanged: a region started elsewhere still selects a Base by crossing or wrapping its outline only. That is exactly the rule the spec keeps.

Alternative rejected: a separate "inside" polygon test with a hole (the inside minus the members). The paint order already gives that answer, and a hole would duplicate the layering into the geometry.

### D2: Alt and Control choose the brush at the press, before the hit target

`pointer_down` gains one branch, after the armed tool and after `press_on_handle`, and before the hit test:

```rust
let forced = if mods.ctrl { Some(BrushKind::Lasso) } else if mods.alt { Some(BrushKind::Rect) } else { None };
```

With `forced` set, the gesture becomes a `Pointing` with `target: None` and `forced`, whatever is under the pointer. The selection is **not** touched at the press: `before` (the selection the brush adds to under Shift) is captured as today, and the brush replaces or extends it on the first move. When the pointer is released before the 4 pixel threshold, `pointer_up` clears the selection unless Shift was held — the observable result of a click on the background, without the early clear a background press does.

`pointer_move` starts the brush from `forced` instead of from `mods.ctrl`, and `start_brushing` takes the kind. Everything else — the live selection, the retreat, Escape, the selection after the release, Shift read at the press alone, `Ctrl` winning because the branch tests it first — is the existing brush code.

The order of the branches is the spec: a press on a handle resizes (the handle check is before), a press with an armed tool creates (the tool check is first), and a toolbar or an open text is DOM above the SVG and never reaches the core.

Alternative rejected: a separate gesture variant. The brush already carries the shape of the region (`path: Option<Path>`); adding a second variant would duplicate Escape, the delta and the drawing of the region.

Consequence recorded as a decision: with Alt held, a double click never opens a label. Two forced presses are two region clicks, and the label opens on the plain gesture. The brief does not say otherwise, and inventing a third rule for Alt plus double click would make the modifier unpredictable.

### D3: White is one more entry in the swatch list

`src/app/BaseToolbar.tsx` holds the swatches in the order of the spec; "White" (`#ffffff`, test id `base-fill-ffffff`, key `base.fill.white`) goes between "No fill" and `#e8e8e8`. Nothing in the core changes: a fill is a colour string on the shape, already written and read character for character (`document-file`), and the code that draws it does not know the palette. A Base with a white fill is a Base with a fill for every rule, the shadow of `shape-shadows` included.

### D4: The shadow is a part of the definition, drawn on the surface of the shape

`Style` (`crates/board-model/src/definitions.rs`) gains `shadow: bool`: true for the Turf, the seven Crews, the ten Forums, the Post-it and the avatar, false for the Base rows and the free text. The rule that turns it into a drawn shadow is the surface, computed by the page from the data and not from a key:

- the surface colour of a shape is its own fill when the definition gives one (`def.style.fill`), otherwise the fill of the shape (`shape.fill` — the Bases);
- a shape casts a shadow when `style.shadow` is true **and** it has a surface colour.

So a Base with a fill casts one, a Base with no fill does not, and no row needs a second flag. A definition with no fill of its own and no shape fill — the free text — never casts one.

`Scene.drawShape` builds the shape group as:

```
<g data-shape-id>            (the paint order acts on this group)
  <g data-part="surface" filter="url(#shape-shadow)">   when it casts a shadow
    fillLayer…  figure…
  </g>
  iconLayer…                 the pictogram, never shadowed
  textNodes…                 the label, never shadowed
</g>
```

The pictogram and the label stay outside the surface group because the house of a Base straddles the outline and an avatar's name sits under the disc: inside, they would cast. The avatar's `avatarLayer` output (disc, rings, face) is the surface group; the rings and the face lie inside the disc, so the union silhouette is the disc.

One filter, created once by the `Scene` in a `<defs>` of the root SVG: `<filter id="shape-shadow" data-testid="shape-shadow">` with one `feDropShadow` — `dx` 0, `dy` 3, `stdDeviation` 5, `flood-color` `#000`, `flood-opacity` 0.15 — and a filter region of `x="-100%" y="-100%" width="300%" height="300%"` in bounding-box units, generous enough that a 44 high bar does not clip its own blur. The primitives are in user space of the element, so the offset and the blur are document units and follow the zoom; the filter is inside the camera group, so the shadow scales with the shape.

`Scene` keeps the setting as one field. Toggling it does not rebuild a shape: it sets or removes the `filter` attribute of every drawn `[data-part="surface"]`, an attribute change on an existing node (the shadow appears or disappears without re-laying out text). The flag is part of the content signature so that a shape drawn while the setting is off never gets the attribute.

Alternatives rejected:

- `filter` on the whole shape group: the house of a filled Base and the name of an avatar would cast their own shadow.
- One filter per shape: 200 filters for the baseline document, and the cost grows with the document, which the spec forbids.
- A drawn copy of the shape behind it, blurred: two geometries to keep in step, and a blur without a filter is not available in SVG.

### D5: The setting follows the three existing ones, end to end

`Settings` gains `shadows: bool` with `#[serde(default = "enabled")]`, written like the others (no `skip_serializing_if`), so an older file reads it as `true` and a file written by this version keeps the value. The chain is the one of `scaleMembers`, copied:

1. `Input::SetShadows { enabled, t }` in `input.rs`, routed in `Editor::handle` to `self.doc.settings.shadows = enabled` — no history entry, like the other three.
2. `Delta.shadows` (`delta.rs`), filled by `take_delta`.
3. `UiState`/`Gateway` (`src/app/board/gateway.ts`), `BoardPage.tsx` state (`shadows`, `setShadows`).
4. `Toolbar.tsx`: one `IconButton` with `checked={shadows}`, `testId="shadows-switch"`, after the three rule switches, an icon pair `ui-shadows-on` / `ui-shadows-off`, and `t('toolbar.shadows')`.
5. `Scene.apply` reads `delta.shadows` (D4).

The switching value travels in the recorded log like the other settings, so a replay reproduces it, and the document of a replay holds it (the parity fixtures compare the document).

### D6: Names, icons and test hooks

`src/i18n/en.ts` / `fr.ts`:

- `toolbar.shadows`: "Shapes cast a shadow" / "Les formes projettent une ombre" — a rule statement like the three others ("Bases do not overlap", "Resizing stops at other Bases", "Scale members with the Base").
- `base.fill.white`: "White" / "Blanc".

Two icon pairs in `src/app/icons/` next to the three rule pairs: `ui-shadows-on` and `ui-shadows-off`, drawn with the same stroke weight and the same 24 by 24 grid, and pairwise different from the three other pairs (the icon-toolbar spec requires four different drawings). A filled rounded square with a soft edge under it for "on", the same square alone for "off".

Test hooks: `shadows-switch` (the switch) and `base-fill-ffffff` (White). The drawn shadow is read from the `filter` attribute of `[data-part="surface"]` and from the single `[data-testid="shape-shadow"]` filter element, so no new attribute is needed on the shape group.

### D7: Tests, fixtures and the look

Rust, first (`npm run test:core`):

- `crates/board-core/src/editor_tests.rs`: the hit test (inside a Base selects it; a point of the box outside the ellipse does not; a member in front wins; a Turf behind is hit outside only; a drag from inside moves the members), the modifier press (rect with Alt, lasso with Ctrl, Ctrl wins, a press released before the threshold clears, a modifier press never moves a shape, a handle still resizes), and `set_shadows` (changes the setting, records no entry, survives `document()`).
- `crates/board-model/src/lib.rs`: `shadows` defaults to true, is written, and reads true when absent.
- `crates/board-file/tests/codec.rs`: the setting survives a save and an open, and a `document.json` without it opens with it on.

Playwright, one test per scenario, named `<Requirement> › <Scenario>` (`e2e/board-interaction.spec.ts`, `e2e/shape-icons.spec.ts`, `e2e/base-toolbar.spec.ts`, `e2e/document-file.spec.ts`, `e2e/undo-redo.spec.ts`, `e2e/icon-toolbar.spec.ts`, `e2e/i18n.spec.ts`, `e2e/unfix-shapes.spec.ts`, `e2e/shape-definitions.spec.ts`, and the new `e2e/shape-shadows.spec.ts`).

Most of the look is verifiable without reading pixels: `e2e/shape-shadows.spec.ts` reads the filter (`feDropShadow` attributes) and the `filter` attribute of the surfaces for "what casts". Two scenarios need the rendered pixels — "The shadow falls on what is behind the shape" and "The shadow follows the zoom" — and get a small helper (`e2e/helpers/pixels.ts`): take a screenshot with `page.screenshot({ clip })` at `scale: 'css'`, decode it in the page with `createImageBitmap` into a canvas, and read the colour of a few points. The assertions are about darkness (a channel below the board's `#f2f2f2`) and about the extent of the darkened band under a Post-it at 100 % and 200 %, with a tolerance of 3 pixels; no golden image.

`e2e/helpers/gestures.ts` gains `Alt` in `HeldKey` and an `alt` option on the rectangle and the lasso helpers, so that a test holds the modifier like a user.

Fixtures: record nothing new for the shadow (it is drawing only) and for the setting (no recorded session touches the switch). Four fixtures press inside a Base (measured: `avatars`, `creation-and-deletion`, `full-session`, `unfix-shapes`): their expected **selection** changes where the press was on the empty inside of a Base and used to clear the selection. Each one is inspected first; only those whose diff is exactly that legitimate change are regenerated, one scenario at a time (`-g "<scenario>"`), and the diff is spelled out in the commit.

### D8: Shell-dependent parts

**None through the `HostAdapter`.** The shadows switch is page UI; the setting travels in `document.json` inside the bytes the host already moves; the modifiers are read from the pointer events the page already forwards. No IPC handler, dialog, menu, preload function, `app://` route or Electron file changes, and the web build and the desktop app behave identically.

### D9: The spec bookkeeping

OpenSpec 1.13 refuses a `MODIFIED` requirement that drops a scenario the main spec still has (validate reports it and archive refuses to apply it), and it has no rename for a scenario. Four requirements have a scenario whose **name** becomes false and cannot be kept: `board-interaction` "Selecting shapes" (whose "Click inside an empty Base clears the selection" is the behaviour the change reverses), `board-interaction` "Selecting with a lasso" ("A Control press on a shape does not start a lasso"), `shape-icons` (its "A double click inside a Base does nothing"), and the `base-toolbar` fill requirement whose count is in its name. Each is therefore removed and re-added under a name that fits the new behaviour, with a `Reason` and a `Migration` that list where each scenario went — the pattern the repository already used for "Opening a document" in `selection-clipboard`. Every other requirement of this change is a plain `MODIFIED` block that keeps all its scenario names, so tests stay named as before except for the scenarios the brief rewrites.

One `Purpose` sentence goes stale and is edited in the main spec when this change is archived (a delta cannot carry a Purpose for an existing capability): the Purpose of `base-toolbar` says "the six swatches that give it a grey fill", and becomes seven swatches, white included.

## Risks / Trade-offs

- **Fluidity** → one filter, one surface group per shape, and a cached filter region; the `chromium-fluidity` project runs the baseline of 10 Bases and 200 shapes with the shadows on, and the switch makes the cost one attribute per node when it is turned off. If the 8 ms p95 or the frame interval breaks, the fallback is to apply the filter to the shape group and drop the no-shadow-on-pictogram refinement — but that changes a spec, so it would come back to the owner instead of being decided silently.
- **A filter region too small for a thin bar** → `-100% / 300%` in bounding-box units, checked by the zoom scenario and by the screenshot of the Post-it.
- **A region selection is harder to start inside a Base** → that is the brief: Alt (rectangle) and Control (lasso) work from anywhere, and the specs say so.
- **Four parity fixtures hold a press inside a Base** → inspect one by one, regenerate only the ones whose expected selection legitimately changes, and explain the diff; a change in the shapes or the history of a fixture is a regression, not a fixture to regenerate.
- **The shadow under a Base with a white fill may read as a card** → the switch exists for that, and the setting travels in the file.
- **A shape whose fill the toolbar does not offer** (hand-written `#123456`) → it casts a shadow like any filled Base, since the rule is "has a surface", not "has a swatch".

## Migration Plan

No migration and nothing to roll back in a file: an older document has no `shadows` field and opens with shadows on; a document written after the change carries `"shadows": false` only when the user turned it off, which a previous version ignores (serde skips unknown fields) while reading every shape and the three other settings as before. Rolling the code back therefore loses the off state of the shadows, nothing else.

## Open Questions

None that change a spec, the approach or the tasks. The choices the brief left open are recorded in D2 (a double click with Alt opens nothing), D4 (no shadow on the palette tiles, the Forum and the avatar cast one, a white Base casts one) and D6 (the words of the switch in both languages).

## Notes from the apply step

Three points of this design did not survive the code and the geometry; the implementation follows the brief and the specs, and this section records how.

- **D4, the shadow flag of a Base.** D4 says `Style.shadow` is false "for the Base rows". With one flag, a Base with a fill could then never cast the shadow that `shape-shadows` requires of it. The flag is therefore **true for the four Bases**: the page still casts nothing for a Base with no fill, because the rule is `style.shadow && the shape has a surface colour`. The free text is the only row with `shadow: false` (it has no surface, and a hand-written fill must not give it one). `the_shadow_is_a_part_of_the_drawn_kinds` states that rule.
- **"A rectangle that touches only the inside of a Base does not select it".** For a convex outline, a rectangle whose press is on the background and whose pointer ends inside the ellipse always has an edge that crosses the outline, so the literal scenario cannot be drawn. The e2e test presses in the gap between the ellipse and its box (a background point inside the box) and drags inside that gap: the rectangle touches only the inside of the box of the Base, never its outline, and the Base is not selected. That is the reading that keeps the rule the scenario is about (the box is not the hit area of a region selection).
- **"The pressed shape is selected only if the region reaches it".** A rectangle anchored at the press point always contains that point, so a press *on the surface* of a shape is always inside the region. The test presses 2 screen pixels outside the bar, within the 3-pixel hit margin that still hits it, and drags the rectangle away: the press is a press on the shape, the region never reaches its surface, and nothing is selected. With the same press and a rectangle back over the bar, the bar is selected.
- **Fixtures.** The e2e helper that fills the defaults of a field added after a fixture was recorded (`withDefaults`) gained `shadows: true`, as it already did for the three other settings. With that, no fixture changed: the four sessions that press inside a Base (`avatars`, `creation-and-deletion`, `full-session`, `unfix-shapes`) still end on the selection their fixture records, and the replay of their committed events reproduces it exactly. Nothing was regenerated.

