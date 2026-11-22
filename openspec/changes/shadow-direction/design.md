# Design: shadow-direction

## Context

See proposal.md (Why) and the brief of issue #176. Current state:

- One shared `feDropShadow` draws every shadow of the board. It is built in `Scene.defs()` (`src/app/board/scene.ts`) from the constant `SHADOW` of `src/app/board/shadow.ts` (`dx 0`, `dy 3`, `stdDeviation 5`, black at 0.15), with the filter region `x -100%`, `y -100%`, `width 300%`, `height 300%` in the object bounding box of each body.
- A turned shape keeps a fixed offset through `shadowTransforms(angle)`: the filtered group carries `rotate(-angle)` and holds the body turned back by `rotate(angle)` (decision 0071, D3). The filter therefore works in board axes whatever the angle, for any `dx` and `dy`.
- The export clones that filter (`Scene.exportShadowFilter()`), so an SVG and the PNG rasterized from it carry the same constant. The export box widens each shadowed shape by `shadowExtent()` in `src/app/export/box.ts`, today `3 * stdDeviation + |dy|` on the four sides.
- The shadow lives only in the web UI: no Rust code, no document field, no parity fixture and no host code is involved. Nothing in this change goes through the `HostAdapter`. The desktop shell draws the same page, so it gets the change with no code of its own.

## Goals / Non-Goals

**Goals:**

- One constant gives the new offset (4, 4). The board, the SVG and the PNG show it, and a turned element keeps it on the screen.
- No visible part of the shadow is cut, neither by the filter region nor by the export box.
- The 8 ms p95 budget of `shape-shadows` holds.
- Every scenario name that contradicts its THEN lines is renamed. The method is written down and can be replayed (D6).

**Non-Goals:**

- No new setting, no per-element direction, no change to the blur, the colour or the opacity.
- No requirement whose name alone is stale gets renamed unless one of its scenarios is renamed (D7). In particular, "The Display group is one button that unfolds a panel of the behavior settings" in `icon-toolbar` keeps its name, although the Display group now holds two buttons. Renaming it would touch the six specs that quote it (`shape-shadows`, `alignment-guides`, `shape-resize`, `grid-snap`, `base-non-overlap`, `icon-toolbar`), which the brief does not ask for. It is left as a follow-up.
- No change to behavior in the renamed requirements: their text and THEN lines are copied word for word.

## Decisions

### D1. One constant, `dx 4`, `dy 4`

`SHADOW` in `src/app/board/shadow.ts` becomes `{ dx: 4, dy: 4, stdDeviation: 5, 'flood-color': '#000', 'flood-opacity': 0.15 }`, and its doc comment says "offset 4 to the right and 4 down, the light from the top left". The comment of `shadowTransforms` changes in the same way ("falling down and to the right"). The rotation mechanism is not touched: since the filtered group is upright on the board (D3 of decision 0071), a horizontal offset is applied in board axes like the vertical one. Alternative considered: a light angle and a distance (polar form) in the constant. Rejected: the owner gave the offset in document units, and `feDropShadow` takes `dx` and `dy`.

### D2. The export box covers the larger of the two offsets

`shadowExtent()` becomes `3 * stdDeviation + max(|dx|, |dy|)`, still one distance on the four sides. That is 19 units with (4, 4), one unit more than today's 18, so a view box of an existing export test moves by one unit on each side at most. To make the rule testable apart from the values, `shadowExtent` takes the shadow as an optional parameter (default `SHADOW`). A Vitest checks that a horizontal-only offset widens the box (for example `{ dx: 10, dy: 0 }` gives 25). It fails today, because the current formula ignores `dx`. Alternative considered: a different extent per side (`3σ - dx` on the left, `3σ + dx` on the right). Rejected: a few units of extra margin on the top and left sides cost nothing, and one distance keeps the box of a turned shape trivially safe.

### D3. The filter region stays at -100 % / 300 %

The region reaches one body width (and one body height) beyond each side of the body. Seen from the body edge, the shadow reaches `offset + 3σ` = 19 units on the right and bottom sides. At 2σ beyond the shifted edge, the blurred alpha is below 0.15 × 2.3 % ≈ 0.35 %, under one level of 255. So the visible shadow ends about 14 units beyond the body edge on the offset sides. The smallest bodies are the star at its minimum of 16 by 16 (default 28), the badge and the free text line of 20.8 units, and each of them leaves at least 16 units of region. That holds what is visible, as the region did with `dy 3`. The scenarios "Every element casts its shadow down and to the right", "The PNG shows every shadow down and to the right" and "The PNG shows the shadow" (the pixel 4 below and 4 to the right of the tip of a star) check it on the board and in the file. Alternatives considered: a wider region such as -150 % / 400 %, rejected because it enlarges the filter raster of every large shape (a Base of 416 by 400 would filter 1664 by 1600 instead of 1248 by 1200) and puts the fluidity budget at risk for no visible gain; a region in `userSpaceOnUse`, rejected because it cannot be shared by bodies of different sizes, and "One filter draws every shadow, in document units" keeps one filter for every shape. Fallback: if the visual check of task 5 shows a cut on the smallest kind, widen the region on the board and in the export together, and record it in the decision record.

### D4. Spec deltas for the offset

- `shape-shadows`: "Every element casts the same soft shadow" and "The shadow does not turn with the element" are replaced (REMOVED + ADDED) by "Every element casts the same soft shadow, lit from the top left" and "The shadow keeps its direction when the element turns", because a scenario of each changes its name. The validator refuses a renamed scenario in a MODIFIED requirement. It also refuses one name in both REMOVED and ADDED, as a trial run of `openspec validate` showed. The new scenario "Every element casts its shadow down and to the right" compares, for a Base with no fill, a Crew bar, a Post-it, an image and a Post-it turned by 30 degrees, the board 6 screen pixels right of the middle of the right side of the outline box with the board 6 pixels left of the middle of the left side. Each of these bodies is point-symmetric about its centre (the house, the label and the pictogram are outside the body), so with no horizontal offset the two points are equally dark. The comparison fails today and passes only with a shadow to the right. "One filter draws every shadow, in document units" is MODIFIED for its wording (direction down and to the right) and its zoom scenario.
- `export`: "Every shadow of the board is in the file" is MODIFIED. Its text says the offset is down and to the right and that no part of a visible shadow is cut. The star scenario samples 4 below and 4 to the right of the tip, where the shifted tip of the shadow lies. Two new scenarios check the offset in the SVG filter and the right-over-left darkness in a PNG, with a background-coloured outer border. "The shadow of a turned shape falls downwards in the file" stays true (down and to the right is still downwards) and keeps its name.

### D5. Tests that change with the offset

These tests change with the same intention, and each commit gives the reason (the spec changed):

- `src/app/board/shadow.test.ts`: "The shadow is black at 15 % and offset downwards" becomes the new name and expects `dx 4`, `dy 4`. The describe blocks get the new requirement names.
- `e2e/shape-shadows.spec.ts`: the attribute test reads `dx 4` and `dy 4`. The turned Post-it test replaces "left and right equally dark within 2 levels" with "right darker than left". The image test adds the right-over-left check. The zoom test adds the right-over-left check. The describe blocks are renamed.
- `e2e/export-more.spec.ts`: the star pixel moves 4 units to the right. Before the implementation, this test may already pass: the blur of the tip with `dy 3` probably darkens that pixel too. If it does, its `test` commit says so (`Red: n/a`, a regression check whose point follows the new offset). The two new export scenarios fail first.
- Any other e2e test that samples the board next to a shape and breaks because the shadow moved right is edited with the same intention, one `test` commit per spec file, with the reason. Never weakened, never skipped. The full `npm run test:e2e` run of the apply step finds them.

### D6. The name audit: method and result

A script read every `openspec/specs/*/spec.md`. For each scenario, it compared the title with its THEN and AND lines. It flagged:

1. a THEN that carries the note "(the scenario keeps its name ...)" or mentions the validator;
2. a title that claims an absence or a position that its THEN contradicts: "no shadow" or "casts no shadow" against "with the shadow" or "refers to the shadow filter"; "no rotation" or "does not rotate" against "shows a rotation handle"; "stays behind" against "in front of"; "no text" against "opens a text"; "offset downwards" or "falls downwards" against "to the right";
3. as a second pass, a count word in the title ("five", "six", "32") with a different count for the same noun in the THEN.

```python
import re, glob
PAIRS = [(r"\bno shadow|casts? no shadow", r"with (the|a) (soft )?shadow|casts? the shadow|refers to the shadow"),
         (r"no rotation|does not (rotate|turn)", r"shows a rotation handle|can be turned|rotates"),
         (r"stays? behind", r"in front of the"), (r"\bno text\b", r"opens (a|the) text|text edit session opens"),
         (r"offset downwards|falls downwards", r"to the right|right of")]
NOTE = r"keeps its name|which the validator requires"
for f in sorted(glob.glob("openspec/specs/*/spec.md")):
    lines = open(f).read().split("\n")
    for i, l in enumerate(lines):
        m = re.match(r"#### Scenario: (.*)", l)
        if not m: continue
        body = []
        for k in range(i + 1, len(lines)):
            if lines[k].startswith("#"): break
            body.append(lines[k])
        then = " ".join(x for x in body if "**THEN**" in x or "**AND**" in x)
        hits = (["note"] if re.search(NOTE, then, re.I) else []) + \
               [t for t, o in PAIRS if re.search(t, m.group(1), re.I) and re.search(o, then, re.I)]
        if hits: print(f, m.group(1), hits)
```

It flagged 24 scenarios, and the count pass flagged one more. Each was read by hand.

**Renamed (17 for the cleanup, plus the 2 of the offset in D4):**

| Spec | Old requirement → new requirement | Old scenario → new scenario |
|---|---|---|
| `connectors` | A selected connector shows a handle on each end → A selected connector shows its two end handles | A connector opens no text → Enter opens the empty label of a connector |
| `export` | The Export button opens the Export dialog → The Export button and its shortcut open the Export dialog | The Export button is the last of the File group and opens the dialog → The Export button sits between Properties and Help and opens the dialog |
| `icon-toolbar` | The palette is a side panel of tiles grouped by family → The palette is a side panel of tiles in family groups | The palette shows the five groups in order → The palette names its groups in order |
| `icon-toolbar` | The top bar holds a File group and a Display group → The top bar is split into a File group and a Display group | The Display group is one button → The Display group holds the Presentation button and the settings button |
| `icon-toolbar` | The grid and the magnet are two switches in the settings panel → The grid and the magnet each have a switch in the settings panel | The six switches are six different controls → Every switch of the panel is a different control |
| `investment-stars` | The four Investment Horizon stars are four kinds of one table → The four Investment Horizon stars are four rows of one table | A star casts no shadow and does not rotate → A star casts the shadow and does not rotate |
| `lifecycle-badges` | The lifecycle badge is one kind that carries a number → The lifecycle badge is one row that carries a number | A badge casts no shadow and does not rotate → A badge casts the shadow and does not rotate |
| `teaming-options` | The four Teaming Options are four kinds of one table → The four Teaming Options are four rows of one table | A team stamp casts no shadow and does not rotate → A team stamp casts the shadow and does not rotate |
| `legend` | The legend is drawn from its rows with the figures of the shapes → The legend draws its rows with the figures of the shapes | The legend casts no shadow → The legend casts the shadow under its card |
| `legend` | The legend is part of the export → The legend is exported like the other shapes | The exported legend has no shadow → The exported legend casts the shadow under its card |
| `shape-definitions` | Every kind has a definition → Every kind has one definition in the table | The table holds 32 kinds → The table holds the shown and the hidden kinds; The image has no text, no shadow and no rotation → The image has no text, casts the shadow and rotates; The card has no text, no shadow and no rotation → The card has no text, casts the shadow and rotates; Every definition casts the shadow → Every definition but the connector and the frame casts the shadow; Only four definitions rotate → Only the Post-it, the free text, the image, the card and the free shapes rotate |
| `unfix-cards` | A card is an image with a banner → A card is an image of an asset with a banner | A card has no rotation handle and no shadow → A card has a rotation handle and casts the shadow |
| `unfix-shapes` | Layer ranks follow the layering of the norm → Each kind takes the layer rank of the norm | A Post-it created later stays behind a free text → A Post-it sent to the back goes behind a free text |
| `shape-shadows` | Every element casts the same soft shadow → … lit from the top left | The shadow is black at 15 % and offset downwards → … offset down and to the right |
| `shape-shadows` | The shadow does not turn with the element → The shadow keeps its direction when the element turns | The shadow of a turned Post-it falls downwards → … falls down and to the right |

The new names avoid counts that a later kind would make stale ("The table holds the shown and the hidden kinds", "The palette names its groups in order"). The note "(the scenario keeps its name, ...)" is removed from each renamed scenario. Nothing else changes in the copied text.

**Kept, because the title agrees with the THEN lines:** `export` "A connector casts no shadow in the file", `frames` "A frame casts no shadow", `shape-shadows` "A connector has no shadow on the board", `image-import` "An image has no text", `unfix-cards` "A card has no text" (all true absences); `presentation` "Present changes nothing in the document yet" (the THEN checks that nothing changed; the note only explains that the press now starts the presentation); `text-style` "The default is top" (the THEN checks top for the four unFIX kinds; the note refers to the free shapes of the next scenarios).

**Specs of the brief with no contradicting name:** `image-import` (the image scenario of the brief is in `shape-definitions`) and `stacking-order` (the Post-it scenario of the brief is in `unfix-shapes`). Neither gets a delta.

### D7. Requirement renames and their quotes

Each requirement of D6 gets a new name, because ADDED and REMOVED cannot share one. The other requirements that quote an old name are MODIFIED with the new quote and are otherwise copied word for word:

- `shape-shadows`: "The shadows keep the board fluid", "A connector casts no shadow";
- `connectors`: "Dragging an end of a selected connector detaches and attaches it";
- `icon-toolbar`: "The toolbar shows icons, not text", "The remaining toolbar commands keep their behavior";
- `presentation`: "The Presentation button opens the Presentation panel";
- `shape-definitions`: "A definition says whether the text of a kind offers a vertical alignment";
- `unfix-cards`: "A click on a card puts it on the board";
- `export`: "Every shadow of the board is in the file" (also modified for the offset).

The deltas were generated from the main specs by a script that copies each block and applies only the renames and the listed replacements, so that a copied requirement cannot drift. Tests follow the names. Every `test.describe` or `describe` named after an old requirement, and every test named after an old scenario, is renamed. The doc comments that quote an old name (`crates/board-core/tests/connector_label.rs`, `crates/board-model/src/definitions.rs`, `crates/board-model/tests/shape_style.rs`, `crates/board-core/tests/roles.rs`, `src/app/board/legend-layer.ts`) are updated too. Describe blocks that carry a suffix, such as "Every kind has a definition (cards)", keep the suffix after the new name. A rename changes no assertion, so it is a `test(...)` commit of its own with `Red: n/a (rename after the specs of shadow-direction, no assertion changed)`, one per spec. `grep` for every old name returns nothing at the end (task 6.x).

### D8. Record and measurement

During apply, the decision record `docs/decisions/NNNN-shadow-direction.md` takes the next free number (0086 when this proposal was written, after 0085-dock-name). Its row goes in `docs/decisions/README.md`. The record supersedes the point "The light direction" of decision 0071 and holds the fluidity table, measured three times before and three times after with `TTUFX_PORT=5191 npx playwright test e2e/fluidity.spec.ts --project=chromium-fluidity --no-deps`, as decision 0071 did. It also holds the result of the visual check (task 5).

## Risks / Trade-offs

- [Other pixel tests read the board next to a shape and assume no horizontal offset] → The full e2e suite runs before the end of apply. Each legitimate break is edited with the same intention in its own `test` commit, with the reason. None is weakened or skipped.
- [The star pixel test passes before the implementation] → Allowed as a regression check with a written reason (D5). The two new export scenarios and the board scenarios are the failing tests that drive the change.
- [The new offset darkens the inside of a container near the left edge of a member] → A member is painted after its container, so a container's shadow never falls on it ("The shadow of a container does not darken its members" stays). A member's own shadow now falls 4 units further right, on the container. That is the intended look.
- [Many renamed tests make the diff large] → Renames are separate commits with no assertion change, one per spec file, easy to review with `git diff -M --word-diff`.
- [A requirement name still stale ("The Display group is one button that unfolds ...")] → Out of scope (Non-Goals). It is left as a follow-up for the owner.

## Migration Plan

None. No document field and no format version change: the shadow is not stored. A file opens unchanged and draws the new offset.

## Apply notes

Choices made during apply, with no one to ask (the simplest reading of the brief and the specs):

- **"The middle of the right side of its outline box" of a turned shape.** For the Post-it turned by 30 degrees, the middle of the right side of its axis-aligned bounding box is 17 units away from the paper (the turned square touches its bounding box at its corners, away from the middle), out of reach of any shadow, so the comparison could never pass. The tests read the sides of the turned outline instead: of the four sides of the box turned by the angle about the origin of the shape, the one whose middle lies furthest right and the one furthest left. For an upright shape these are the middles of the left and right sides of its box, as the spec says. The turned outline is still point-symmetric, so with no horizontal offset the two points read alike up to the vertical offset projected on the side; its right side faces partly down, so the old offset already darkens it by about 3 levels, and the four upright shapes are the ones that drive the scenario.
- **"Darker than".** A symmetric shadow reads up to 2 levels apart on the two sides through rounding, so "darker" is read as more than 2 levels darker, like `isDarker` of `e2e/shape-shadows.spec.ts`.
- **The picture of an image in the PNG.** "The PNG shows every shadow down and to the right" includes an image. The PNG draws the picture of an image or a card from its blob URL with `drawImage` (design D4 of `export`: the policy of the desktop page refuses a `data:` image inside an SVG drawn as an image), outside the SVG filter, so no picture ever cast its shadow in a PNG. The requirement "Every shadow of the board is in the file" already said that the PNG shows the same shadows as the SVG. The picture layer now carries the shadow flag of its part, and the canvas draws its shadow from the same constant (`rgba(0, 0, 0, 0.15)`, offset `dx` and `dy` times the scale, blur `2σ` times the scale, since a canvas blur of `2σ` is a Gaussian of deviation `σ`). Nothing changes in the SVG.
- **Grep of the Red commands.** Playwright joins the titles of a test with spaces, so a `-g` filter written with `›` finds nothing; the Red commands use spaces.
