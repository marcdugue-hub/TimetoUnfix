# Design

## Context

- **Shadow today** (`shape-shadows`, archived change `2026-10-25-base-hit-shadows`, design D4 there): one `<filter id="shape-shadow">` in the `<defs>` of the board (`src/app/board/scene.ts`, `defs()`), one `feDropShadow` with the constants of `src/app/board/shadow.ts` (`dx 0`, `dy 3`, `stdDeviation 5`, black at 0.15), region `-100% / 300%` of the bounding box, primitives in the user space of the shape. In `Scene.apply…` a shape group gets a child `<g data-part="surface" filter="url(#shape-shadow)">` that wraps its *skin* (the fill and the figure, or the disc and rings of an avatar) when `casts` is true: `def.style.shadow && surface colour is not empty`. So a Base with no fill casts none, the free text (fill none, stroke none) casts none, and the rows `image`, `card`, `legend`, the stars, the badge and the team stamps hold `shadow: false` (`crates/board-model/src/definitions.rs`). Pictograms, discs, labels, avatar faces are appended after the surface group and never filtered. The switch `settings.shadows` toggles the `filter` attribute in place (`paintShadows`).
- **Rotation today** (`rotation`, archived `2026-10-27-rotation`): `ShapeDef.rotatable` is the only gate, read by the core (`rotation.rs` `shape_radians`, `editor_rotate.rs`, `editor.rs`, `editor_copy.rs`, `editor_resize.rs` `apply_turned_resize`, hit test and regions through `rotation: shape_radians(s)`) and by the page (`scene.ts` `angleOf`). The shape group carries `transform="translate(x y) rotate(angle)"` (`placement()`), so every child, the surface group included, is in the turned frame. **Consequence: today the shadow of a turned Post-it turns with it** (its 3-unit offset points along the turned "down").
- **Images and cards** are drawn by `drawImage` (`src/app/board/image-layer.ts`): one `<image data-part="picture">` (or a dashed placeholder) plus, for a card, the banner nodes. Both rows hold `rotatable: false`, `shadow: false`; the image keeps the ratio of its box at the press (`keep_own_ratio`), the card the fixed ratio 200/214. `apply_turned_resize` already passes `kept_ratio(&snapshot)` in the local frame.
- **Legend**: `legendLayer` returns the card (`figure(def…)`), a clip path, the header and the rows (miniature + name).
- **Export** (`src/app/export/`): copies the live groups of the board (`Scene.exportParts`), reads `shadow` from `[data-part="surface"][filter]`, widens each part by `shadowExtent()` = `3·stdDeviation + |dy|` on four sides (`box.ts`), writes the filter once in the `<defs>` of a run that needs it (`build.ts`, `shapes.ts`). The PNG path replaces each text `foreignObject[data-part="label"]` by SVG `<text>` (`text.ts`).
- **Fluidity**: `e2e/fluidity.spec.ts` (project `chromium-fluidity`) measures, on `baselineDocument()` (`e2e/helpers/fixtures.ts`: 10 Bases with no fill, 19 Crew bars of 80 by 8 in each, 200 shapes) mixed with Governance Crews, Market Forums and Capability Crews, the pointer-move handling time (p95 ≤ 8 ms) and the median frame interval (≤ 1.1 × idle). Today 190 of the 200 shapes are filtered (the Bases are not).
- See `proposal.md` for the owner's decisions (issue #140).

## Goals / Non-Goals

**Goals:**

- One rule, read from the definition, says that a kind casts the shadow; one place in the scene decides what the *body* of a shape is.
- The shadow keeps one fixed screen direction whatever the angle, on the board and in the files, with the one shared filter kept.
- The image and the card rotate by setting their rows only; every rotation rule of the core is reused as it is.
- The fluidity budget is measured before and after, on the existing cases and on a new one with every kind.

**Non-Goals:**

- No new setting, no per-element or per-kind shadow choice, no shadow on the interface (selection, handles, guides, toolbars).
- No connector, no presentation frame (later changes; they will set `shadow: false` in their rows).
- No rotation of an unFIX kind, of an avatar, of the legend; no change to the rotation gesture itself.
- No file format change: `angle` is already an optional field of every shape, `shadows` an existing setting.

## Decisions

### D1. Every row casts: `style.shadow: true` in the 44 definitions, no fill condition

Every row of `DEFINITIONS` (and the row helpers: stars, badge, team stamps, legend, image, card, free text, Base helpers) sets `style.shadow: true`. The scene drops the colour condition: `casts = def?.style.shadow === true`. The field stays, with its comment rewritten ("the kind casts the one shadow of `shape-shadows`; a kind that draws no body, such as a later connector, sets false"), so that a later change opts out by data. The unit tests over the table assert: every definition casts, and `rotatable` is true for exactly `postIt`, `text`, `image`, `card` (spec `shape-definitions`, "Every definition casts the shadow", "Only four definitions rotate").

Alternatives: remove the field (rejected: connectors and frames will need "no shadow" and the rule must stay data); keep the fill condition and give a Base with no fill a fake transparent fill (rejected: a transparent fill has no alpha, it casts nothing, and it would change the hit area expectations).

### D2. The body of a shape: what the filter wraps, per kind of drawing

The scene builds one *body* list per shape and wraps it in the shadow group; everything else is appended after it, unfiltered, as today. The decision reads the definition, never the key:

| Drawing of the kind (definition) | Body (filtered) | Outside the body (unfiltered) |
|---|---|---|
| Figure kinds (Base filled or not, Turf, Crew, Forum, Post-it, star, lifecycle badge, team stamp) | the fill layer of a Base when it has one, and the figure (outline, rim, star, disc and its number, circle, dots, arrows) | pictogram, disc behind it, label |
| Base drawn as a marker (`def.marker` and mode) | the ring of the marker | the house in its disc, the name below |
| Avatar (`def.avatar`) | disc and rings (as today) | face, name below |
| A kind whose figure paints nothing (`fill: None`, `stroke: "none"`, no image, no layout: the free text) | its text node (`foreignObject[data-part="label"]`) | nothing |
| Image kinds (`def.image`) | the output of `drawImage` (picture or placeholder, and the banner of a card) | the `<title>` |
| Legend (`def.layout`) | the card (`figure(def…)`) | clip path, header, rows (miniatures and names) |

`feDropShadow` draws the shadow of the alpha of the *whole* body and composites the body over it, so a part inside the body (the white letter of a star, the number of a badge, the banner of a card over its own strip) casts nothing visible on the rest of the body. A transparent part of a picture has no alpha and casts nothing (spec `image-import`, "A transparent part of a picture casts no shadow"). `legendLayer` returns its card first; the split is done by returning `{ card, rest }` (or by the `data-part` of the card) so that the legend code stays the one drawing of the legend.

Alternative: filter the whole shape group (rejected: pictograms and labels would cast, against the spec, and a Base's house overhanging the outline would draw a second shadow).

### D3. The shadow does not turn: a counter-rotated wrapper inside the turned group

A filter works in the user space of the element that references it, and that space includes the `rotate()` of the shape group. To keep the offset straight down on the board, the shadow group of a shape with an angle `a ≠ 0` carries `transform="rotate(-a)"` and holds one inner `<g transform="rotate(a)">` with the body:

```
<g data-shape transform="translate(x y) rotate(a)">
  <g data-part="surface" filter="url(#shape-shadow)" transform="rotate(-a)">
    <g transform="rotate(a)"> …body… </g>
  </g>
  …pictogram, label…
</g>
```

The CTM of the filtered element is then `translate(x y)` only: the offset `dy 3` is screen-down at every angle, the blur is isotropic anyway, and the body is drawn exactly where it was. With `a = 0` no transform is written (the DOM of an upright shape is byte-identical to today's, so the parity of the existing export tests holds). The export copies the groups, so the file gets the same structure (spec `export`, "The shadow of a turned shape falls downwards in the file"). The filter region (`-100% / 300%` of the bounding box of the wrapper, which is the axis-aligned box of the turned body) still contains the blur. `box.ts` keeps one symmetric extent on four sides, which covers the fixed direction too; its comment "its filter turns with it" is corrected.

Alternatives: one filter per angle with a turned `dx/dy` (rejected: unbounded filters, breaks "one filter"); move the `rotate()` off the shape group onto its children (rejected: the group transform is read by tests, the text overlay and the export, and every child would need it); a CSS `drop-shadow()` (rejected: it also works in the local space of the element, same problem, and it is not copied as a `<filter>` into an SVG file).

### D4. Image and card rotate by their rows only

`rotatable: true` in the rows `image` and `card`. Expected to need no other code: the handle, the gesture, Shift, the double click, Escape, the history entry, the hit test, the regions, the turned resize with `kept_ratio`, the copy (`editor_copy.rs` normalises the angle for a `rotatable` kind), the file (`angle` is optional on every shape), the parent (taken from the centre, which a rotation keeps), the export box (turned outline) all read `rotatable` or the turned outline already. The Rust tests of group 3 prove it on an image and a card (handle point, angle after a drag, snap, resize with the ratio kept in the local frame, duplicate keeps the angle, parent kept); several may pass as soon as they are written: each is then kept as a guard and its commit says so (TDD protocol). The page draws the picture inside the turned group already; the card's banner is part of the same `drawImage` output and turns with it.

### D5. The free text casts the shadow of its glyphs

The free text body is its `foreignObject` label (D2). Chromium applies an SVG filter on a group that contains a `foreignObject` (the content is painted into the filter's source image). This is checked first by the failing test of the free text scenario (group 2); if Chromium does not paint it, the fallback is to draw the text body as SVG `<text>` from the live layout for the filter source only, as the PNG path already does (`src/app/export/text.ts`), and to record it under "Choices made during apply". While a free text is open for editing its drawn text is hidden (as today) and its shadow with it.

### D6. Performance: measure first, then decide; fallback ladder

The 8 ms p95 and the frame tolerance of `e2e/fluidity.spec.ts` stay enforced, unchanged, and a new test `The shadows keep the board fluid › Free drag with every shadow at baseline size` uses a baseline variant (`everyKindBaseline()` beside `mixedBaseline()` in `e2e/fluidity.spec.ts`) in which every kind of the table appears among the 200 shapes: Bases with and without a fill, Turfs, Crews, Forums, avatars, stars, badges, team stamps, Post-its, free texts holding a word, images and cards (assets seeded through the hook) and one legend, with the shadows switch on. Procedure:

1. **Before**: run `npx playwright test e2e/fluidity.spec.ts --project=chromium-fluidity` on the branch before any implementation, three times; record `moveP95Ms`, `drawP95Ms`, `frameMedianMs`, `idleFrameMs` of each case (the test prints them) in the table below.
2. Write the new fluidity test; run it before the implementation (it measures today's drawing of that document: fewer filters) and record it; it is a guard and may pass (say so in its commit).
3. **After** the implementation of groups 1 to 4: run the whole fluidity file three times and record the numbers.
4. If a case breaks the budget, in this order: (a) tighten the filter region (`x/y -50%`, `width/height 200%`, checked against the thinnest bar of the baseline, 8 units high: the region must still hold `3·σ + dy = 18` units below, so a percentage alone fails on thin bars; use `filterUnits="userSpaceOnUse"` only if a per-shape region is not needed); (b) set `color-interpolation-filters` and `primitiveUnits` to the cheapest equivalent; (c) only then change technique — an offset copy of the body in black at 15 %, blurred once per zone (the unFIX zone and the free stack), drawn behind its zone. A change of technique changes what "One filter draws every shadow" and "The shadow is black at 15 % and offset downwards" say: the apply step then stops, updates the specs first (`openspec-update-change`), writes the new failing tests, and reports it.

| Case (p95 move ms / p95 draw ms / median frame ms / idle ms) | Before | After |
|---|---|---|
| Free drag at baseline size | 0.7 / 0.3 / 16.7 / 16.7 | 0.8 / 0.3 / 16.7 / 16.7 |
| Drag against an obstacle at baseline size | 4.3 / 0.3 / 16.7 / 16.7 | 4.3 / 0.2 / 16.7 / 16.7 |
| Camera zoom at baseline size | – / – / 16.7 / 16.7 | – / – / 16.7 / 16.7 |
| Resize of a shape with text at baseline size | 2.2 / 1.5 / 16.7 / 16.7 | 2.2 / 1.5 / 16.7 / 16.7 |
| Resize of a member against an obstacle at baseline size | 1.4 / 0.3 / 16.7 / 16.7 | 1.4 / 0.3 / 16.7 / 16.7 |
| Free drag with every shadow at baseline size (new) | 0.9 / 0.4 / 16.7 / 16.7 | 1.0 / 0.4 / 16.7 / 16.7 |

### D7. The shadow values: the Post-it's, unchanged

`dx 0`, `dy 3`, `stdDeviation 5`, black at `0.15`, in document units: the values of `shadow.ts` today, as the brief asks. On the largest default element (a Base, 416 by 400, with no fill) the shadow is a thin soft line along the stroke, which the owner accepted; on a filled Base and a Turf it is a soft band under the bottom edge. The check on a large element is the screenshot of task 2.8; if the values "fail" there (a band so wide it hides members, which the paint order already prevents), they are changed in `shadow.ts` only and recorded below. The brief also says "the light stays at the top left": read as "the light does not move with the element", since the numbers it asks to reuse put the light straight above (offset straight down). Changing it to a top-left light would be `dx > 0` in the one constant and in the scenario "The shadow is black at 15 % and offset downwards" (open point for the owner, see the final report).

### D8. Export: no new path

The export copies the board's groups (D3 structure included), writes the one filter when a run holds a shadowed part, and widens the box by the shadow extent for every shadowed part. Nothing to add for the new kinds: they are shadowed parts now. Tests whose exact view box assumed a kind without shadow while the switch was on (legend at `-32 -32 364 148`, view boxes of documents with images, free texts, stars) are updated with the same intention: the legend scenario now sets the switch off (spec `legend`), the others either set the switch off or expect the extent. No `HostAdapter` change.

### D9. The shadows switch stays

The brief says "no setting, no per-element switch". The document setting `shadows` and its switch in the Display panel already exist (specs `shape-shadows`, `icon-toolbar`, `document-file`, `undo-redo`, `laser-pointer`, `alignment-guides`), and the brief lists none of those specs as changing. Reading: no *new* setting and no per-element or per-kind switch; the existing global switch keeps turning every shadow off and on. Removing it would change six specs, the file reader and the panel (seven switches), which the brief does not ask. Recorded as a doubt for the owner.

### D10. Scenario names that the validator keeps

A MODIFIED requirement must keep every scenario name of the current spec (OpenSpec refuses to drop one). The scenarios "A star casts no shadow and does not rotate", "A badge casts no shadow and does not rotate", "A team stamp casts no shadow and does not rotate", "The legend casts no shadow", "The exported legend has no shadow", "A card has no rotation handle and no shadow", "The image has no text, no shadow and no rotation" and "The card has no text, no shadow and no rotation" keep their names with a new outcome and a note, as earlier changes did (`export`, "The Export button is the last of the File group…"). The tests keep their names and change their assertions, with the reason in the commit. In `shape-shadows` the two old requirements are REMOVED and replaced, so their tests are renamed to the new `<Requirement> › <Scenario>` (the migration lines of the delta map each old name to its new one).

### D11. Specs looked at and left unchanged

- `unfix-shapes`: already gives the Crews the shadow of `shape-shadows` and says V3 is departed from.
- `shape-icons`: "The disc casts no shadow" still holds (the disc is outside the body).
- `document-file`, `clipboard`, `undo-redo`, `shape-resize`, `board-interaction`, `grid-snap`, `alignment-guides`, `pages`, `rich-text`: their rotation rules read "a shape that carries an angle" and their scenarios use a Post-it; an image or a card follows them without a word changed.
- `stacking-order`: "outlines as drawn, with the rotation of a Post-it or a free text" — the implementation (`shape_polygon`) reads the turned outline of any kind that rotates; the wording is a description, not a limit. Left as is to keep this change to the specs of the brief; a later wording fix is harmless.
- `icon-toolbar`, `laser-pointer`, `alignment-guides` (the seven switches): unchanged (D9).
- `base-marker`: the marker's ring now casts the shadow; the requirement is in `shape-shadows` ("A Base drawn as a marker casts the shadow of its ring").

### D12. Shell and HostAdapter

Nothing goes through the `HostAdapter`: the shadow is drawn by the page, the rotation is a gesture of the core, the file and the export already carry the angle and the filter. No IPC, preload, menu or Electron change. The desktop smoke (`npm run test:desktop`) is run by the gate (`--desktop`) because the drawing is shared by the two builds.

### D13. Parity fixtures

The recorded sessions of `crates/board-core/tests/fixtures/` replay inputs and compare deltas. Making two rows `rotatable` changes no delta of a session that never turns an image (an image without an angle reads `angle: 0`); no fixture is regenerated unless the replay shows a legitimate difference, which is then explained in its commit.

### D14. The decision record and the unFIX note

During apply: `docs/decisions/0071-image-shadow-rotation.md` (or the next free number) with the departure from V3 of `unfix/02-lire-le-schema.md` (a Crew with no shadow) by the owner's decision of 2026-11-04, the body table of D2, the counter-rotation of D3 and the measured numbers of D6; its row in `docs/decisions/README.md`. In `.agents/skills/unfix-model/SKILL.md`, the row V3 keeps the unFIX fact and gains a note: "the editor draws one soft shadow under every element, a departure decided by the owner (decision 0071)". `unfix/` is not edited.

## Risks / Trade-offs

- [Filters on 200 shapes, now including the 10 large Base outlines and the texts, cost frames while dragging] → measured first (D6), budget unchanged, fallback ladder; the new fluidity case covers every kind.
- [Chromium does not paint a `foreignObject` inside a filtered group] → caught by the first free text test (D5); fallback to SVG text for the filter source.
- [The counter-rotated wrapper changes the DOM of turned shapes, read by tests (`transform` of the group, `[data-part="surface"]` lookups)] → the shape group keeps its transform; only turned shapes get the two extra transforms; the rotation and export tests run in group 2.
- [A soft shadow under the glyphs of a free text or around the outline of a Base looks heavier than expected] → accepted by the owner for the Base; the screenshot of task 2.8 is attached to the pull request for review.
- [Exact view boxes in existing tests assumed no shadow on some kinds] → updated with the same intention (D8), reason in the commit.
- [Scenario names that keep "no shadow" in their name] → validator constraint (D10); the outcome and the note say the truth.

## Migration Plan

No data migration: older files open unchanged and their shapes are drawn with the shadow (rendering only); a file that gives an image an `angle` (none can exist, the angle was never written for an image) would now draw it turned. Rollback is a revert of the change.

## Choices made during apply

- **Fluidity before (D6, steps 1 and 2).** Run with `TTUFX_PORT=5191 npx playwright test e2e/fluidity.spec.ts --project=chromium-fluidity --no-deps` (`--no-deps` so that the project does not first run the whole `chromium` project; a port of its own because other checkouts may hold 5173), three times on the branch before any implementation. The three runs gave the same figures to the tenth of a millisecond (p95 move / p95 draw / median frame / idle, ms): free drag 0.7 / 0.3 / 16.7 / 16.7 (three times); drag against an obstacle 4.3 / 0.3 / 16.7 / 16.7, 4.3 / 0.2 / 16.7 / 16.7, 4.3 / 0.3 / 16.7 / 16.7; camera zoom – / – / 16.7 / 16.7 (three times); resize of a shape with text 2.2 / 1.5 / 16.7 / 16.7 (three times); resize of a member against an obstacle 1.4 / 0.3 / 16.7 / 16.7 (three times). The new case, written first as a guard: 0.9 / 0.4 / 16.7 / 16.7, 0.9 / 0.4 / 16.7 / 16.7, 0.8 / 0.4 / 16.7 / 16.7. The table holds the medians.
- **The new fluidity case.** `everyKindBaseline()` reads the table of the page: the 10 Bases take the four Base types in turn (so that every kind of the table is drawn, which the test asserts), half of them filled; the 190 members take in turn every other kind but the legend, at the default size of the kind scaled into 80 by 40 (a Post-it, which can have no parent, lies on its Base without belonging to it); the images and cards show one seeded PNG, drawn by leaving the page and entering it again after the asset is seeded (a seed resets the assets); one legend lies outside the Bases.

- **Fluidity after (D6, step 3).** Three runs of the whole fluidity file after groups 1 to 4 (same command); all six cases pass their thresholds. Per run (p95 move / p95 draw / median frame / idle, ms): free drag 0.7 / 0.3, 0.8 / 0.4, 0.8 / 0.3; drag against an obstacle 4.5 / 0.2, 4.3 / 0.2, 4.3 / 0.3; resize of a shape with text 2.3 / 1.5, 2.2 / 1.6, 2.2 / 1.5; resize of a member against an obstacle 1.4 / 0.3 (three times); free drag with every shadow 1.0 / 0.4, 0.9 / 0.4, 1.0 / 0.4; every median frame 16.7 for an idle 16.7, camera zoom included. The table holds the medians. Task 5.2 was not needed: the one filter and its region are kept as they were.
- **The values (D7).** Kept: the screenshot at 100 % of task 2.8 (a Base with no fill of 416 by 400 holding a filled Turf, a Crew, an avatar and a free text, beside a Post-it, an image and a card, saved at `~/.cache/ttufx-batch/runs/image-shadow-rotation-shadows-100.png` for the pull request) shows a thin soft line along the Base outline and a soft band under the filled shapes; no member is hidden.
- **The free text (D5).** Chromium paints the `foreignObject` label inside the filtered group (the test reads the glyphs through the filter and the board around them): no SVG text fallback.
- **The legend (D2).** `legendLayer` returns `{ card, rest }`; the scene puts the card in the body and draws the clip, the header and the rows after it.
- **The export box of a turned shape (D3).** The box of the export read `getBBox()` of the shape group; with the two cancelling turns of the shadow group, Chromium maps each child box through its transform as an axis-aligned box and widened the box of a turned shape (the turned box tests of `export-more.spec.ts` caught it, 366 instead of 83 units). `localBox` in `scene.ts` measures the body of a turned shape in its own frame, the other children as before; an upright shape keeps `getBBox()`.
- **Images and cards (D4).** No code other than the two rows: every Rust and Playwright test of group 3 passed once `rotatable` was true. Guards that passed when written: `a_duplicate_keeps_the_angle_of_an_image` (a duplicate copies every field), `a_turned_card_dropped_on_a_turf_belongs_to_it` (the parent is read from the centre), and the two undo scenarios of task 3.4.
- **Order of the tests.** Group 2 was split so that each implementation commit makes its own tests pass: "Every kind of the palette casts the shadow" needs the free text, so it was written with the text, picture and legend scenarios (task 2.7). Removing the fill condition (task 2.6) already made the image, the card and the filled star and team stamp cast (the old scene rule cast a filled row), so a few scenarios of tasks 2.5 and 2.7 passed when written; each commit names them.
- **Test placement.** The two export scenarios of `rotation` ("A turned image widens the box and is exported turned", "A turned card is exported turned with its banner") and the export scenarios of "Every shadow of the board is in the file" live in `export-more.spec.ts`, beside the existing tests of the same requirements, rather than in `rotation.spec.ts` and `export.spec.ts`.
- **`The PNG shows the banner`** (`unfix-cards`) read the strip 32 units inside the PNG, which assumed a card casts no shadow; it turns the shadows off (design D8).
- **The table holds 45 rows** (the robot avatar), while the spec `shape-definitions` says 44: the new Rust and Playwright tests read every row instead of a count.
- **Final checks (task 7.2).** `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core` (1525 passed), `npm run test:unit` (804 passed), `npm run test:e2e` (3184 passed, 1 skipped: the lasso fluidity case disabled by the owner), the fluidity file three times, `openspec validate image-shadow-rotation --strict`: green. `npm run build && npm run build:electron && npm run test:desktop`: 225 passed, 6 skipped, 2 failed, both outside the drawing: `locale.spec.ts` "A missing file is reported in the language of the window" (reads the document language right after a menu click, with no poll: `undefined` instead of `fr`) and `product-name.spec.ts` "macOS: the system names the development launch TimeToUnfix" (the system name of the development Electron bundle reads empty); not fixed here, reported to the coordinator.

## Open Questions

- The light direction (D7): straight above (offset straight down, the Post-it's values, chosen) or top left (a horizontal offset). One constant and one scenario; can be changed later without changing the approach.
- The global shadows switch (D9): kept; the owner may later decide to remove it in a change of its own.
