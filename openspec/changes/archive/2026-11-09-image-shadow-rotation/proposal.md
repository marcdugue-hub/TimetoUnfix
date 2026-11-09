# Proposal

## Why

Today only the kinds with a filled surface cast a shadow (Crews, Forums, Turfs, Post-its, avatars, a filled Base), and only the Post-it and the free text rotate. A board therefore mixes elements that float and elements that look printed on it, and a picture or an official card pasted for a workshop cannot be tilted like a note. The owner decided on 2026-11-04 (issue #140) to give every element the same fixed shadow, and to let images and cards rotate, before the free shapes and the connectors of later changes are drawn on the old rules.

## What Changes

- **One shadow for every element.** Every shape of every kind of the table casts the same soft shadow: the Bases (filled or not, drawn as a Base or as a marker), the Turfs, the Crews, the Forums, the avatars, the stars, the lifecycle badges, the teaming options, the Post-its, the free texts, the images, the cards and the legend, and by default every kind a later change adds. One definition, the values the Post-it has today: black at 15 %, blurred with a standard deviation of 5 document units, offset 0 horizontally and 3 down. A shape casts the shadow of what it paints as its body: its filled surface, or its outline when it has no fill (a Base with no fill shows a thin soft shadow around its stroke only), the glyphs of a free text, the picture of an image, the picture and the banner of a card, the card of the legend. The pictogram, the disc, the label, the face of an avatar and the miniatures of the legend still cast none of their own. **BREAKING for tests**: the scenarios that said "casts no shadow" for a Base with no fill, a free text, a star, a badge, a teaming option, an image, a card and the legend change.
- **The shadow does not turn.** The light stays fixed: the shadow of a turned Post-it, free text, image or card falls in the same screen direction, with the same offset and blur, as the shadow of an upright shape, on the board and in the files. Today the filter turns with the shape.
- **The shadows are in the exports**, SVG and PNG, for every element, as the board draws them; the export box keeps the extent of the shadow.
- **The shadows switch stays as it is.** The document setting `shadows` and its switch in the Display panel keep turning every shadow off and on (design D9). No new setting, no per-element or per-kind switch.
- **Images and cards rotate.** The image and the card get the rotation handle and every behavior of the existing rotation: the angle about the centre, Shift snaps to 15 degrees, the double click that resets, one undo step per gesture, Escape restores, the angle saved in the file and kept by copy and paste, the selection outline and the handles on the turned outline, the hit test and the regions on the turned outline, a resize that keeps the ratio of the box in the frame of the shape, the containment rule unchanged (the parent follows the centre, which a rotation does not move), and an export that draws the turned shape and widens its box. The banner of a card turns with its picture. The unFIX kinds still do not rotate: orientation carries the role (V6, `unfix/02-lire-le-schema.md`).
- **Performance stays a hard limit.** The 8 ms p95 budget of `e2e/fluidity.spec.ts` stays enforced, and a new fluidity case drags a Base on a baseline-size document in which every kind casts its shadow. The cost of the shadow filter is measured before and after and written in `design.md`; if the filter breaks the budget, the shadow is drawn another way (design D6).
- **unFIX note.** The shadow on the unFIX elements departs from V3 of `unfix/02-lire-le-schema.md` (a Crew with no shadow), by the owner's decision; the departure is written in the decision record and in the notes of the `unfix-model` skill. `unfix/` is not edited.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `shape-shadows`: every element casts the one shadow (replaces "a shape with a filled surface" and "a shape with no surface casts no shadow"); the shadow does not turn with the element; every shape refers to the one filter; the shadows keep the board fluid at baseline size.
- `rotation`: the image and the card rotate like the Post-it and the free text; a turned image or card is drawn, hit, selected, resized and exported by its turned outline.
- `image-import`: an image casts the shadow and shows the rotation handle.
- `unfix-cards`: a card casts the shadow and rotates, its banner turning with its picture.
- `export`: every shadow of the board is in the SVG and the PNG file, and a turned shape's shadow falls in the screen direction.
- `shape-definitions`: every definition says that its kind casts the shadow, with no condition on a fill; the image and the card say that they rotate.
- `legend`: the legend casts the shadow of its card, on the board and in the export.
- `investment-stars`, `lifecycle-badges`, `teaming-options`: a star, a badge and a team stamp cast the shadow (they still do not rotate).

## Impact

- `crates/board-model/src/definitions.rs`: `style.shadow` true in every row, its comment (no fill condition); `rotatable` true for `image` and `card`; the unit tests over the table.
- `crates/board-core`: no new rule expected (rotation, hit test, regions, resize, clipboard and export box read `rotatable` and the turned outline already); Rust tests for a turned image (handle, gesture, resize with a kept ratio, copy).
- `src/app/board/scene.ts`, `src/app/board/shadow.ts`, `src/app/board/legend-layer.ts`, `src/app/board/image.ts` (or where `drawImage` lives): the body that carries the filter for every kind (outline of a Base with no fill, text of a free text, picture of an image, card of the legend), and a counter-rotated wrapper so that the filter works in the unturned space of the board.
- `src/app/export/box.ts`, `shapes.ts`, `build.ts`: no new path expected (they copy the board's groups and read `[data-part="surface"][filter]`); checked by tests.
- Tests: `e2e/shape-shadows.spec.ts`, `e2e/rotation.spec.ts`, `e2e/image-import*.spec.ts`, `e2e/unfix-cards.spec.ts`, `e2e/export*.spec.ts`, `e2e/legend.spec.ts`, `e2e/investment-stars.spec.ts`, `e2e/lifecycle-badges.spec.ts`, `e2e/teaming-options.spec.ts`, `e2e/shape-definitions.spec.ts`, `e2e/fluidity.spec.ts`; tests whose scenario changed are edited with the same intention.
- Docs: a decision record `docs/decisions/0071-image-shadow-rotation.md` (or the next free number) and its row; the V3 note of `.agents/skills/unfix-model/SKILL.md`.
- No file format change (the `angle` field and the `shadows` setting exist), no `HostAdapter`, IPC, preload or menu change, no new dependency.
