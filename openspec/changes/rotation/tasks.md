# Tasks

Order: failing tests first — `cargo test` where no browser is needed, Vitest for the pure page geometry, Playwright for what the user does — then the core (field, definition, handle, gesture), the resize in the frame of the shape, the drawing and the overlay, the boxes the guides and the toolbars read, the undo and redo, the file, the clipboard and the parity fixtures, the checks and the commit. Test names are `<Requirement> › <Scenario>` exactly as in the specs. Work on the branch `change/rotation` (already created; do not switch). If the port 5173 is taken by another checkout, run the dev server of this branch on another port and never stop a process you did not start.

## 1. Branch and the tests without a browser

- [ ] 1.1 Verify the branch with `git branch --show-current` (expected `change/rotation`); do not switch it.
- [ ] 1.2 Add the definition tests first in `crates/board-model/src/definitions.rs`: `only_the_post_it_and_the_free_text_rotate` (exactly `postIt` and `text` have `rotatable`, every other row has it false, the four other Note and Person rows included). Run `npm run test:core` and see it fail because the property does not exist.
- [ ] 1.3 Add the pure tests first in a new `crates/board-core/src/rotation.rs` (functions declared but unimplemented): `the_angle_is_normalized_into_one_turn` (0 and 360 give `None`, −30 gives `Some(330)`, 370 gives `Some(10)`, −720 gives `None`), `a_rotation_keeps_the_centre` (`turned` of a 200 by 200 box at (100, 100) by 90 degrees puts the centre at the same point and the origin at (300, −0)), `the_pointer_angle_turns_clockwise` (`atan2` of a point under and right of the centre is positive, above it negative, left it is 180), `shift_snaps_to_fifteen_degrees` (37 gives 30, 38 gives 45, 7 gives 0, 353 gives 0), `the_handle_sits_twelve_pixels_outside_the_corner` (the centre is at distance 12 from the bottom-left corner of the shape, on its outward diagonal, in the shape's own frame, at 0 and at 90 degrees) and `the_handle_is_hit_within_nine_pixels` (a press 8 pixels away starts, 10 does not). Run `npm run test:core` and see them fail.
- [ ] 1.4 Add the core gesture tests first in `crates/board-core/src/editor_tests.rs`: `a_press_on_the_handle_turns_the_shape_and_keeps_the_centre`, `the_angle_is_one_history_entry` (one entry, the same angle after undo and redo), `escape_gives_the_angle_back_with_no_entry`, `a_double_click_on_the_handle_resets_the_angle`, `no_handle_and_no_gesture_for_a_kind_that_does_not_rotate` (a Crew seeded with an angle stays upright, no `Delta.rotate`) and `the_handle_is_not_offered_while_the_text_is_open_or_for_two_shapes`. Run `npm run test:core` and see them fail.
- [ ] 1.5 Add the Vitest tests first in a new `src/app/board/rotation.test.ts`: `the_centre_of_a_turned_box_does_not_move` (`centerOf`), `the_corners_of_a_turned_box_are_turned_about_its_centre` (`cornersOf` at 0 and 90 degrees), `the_bounds_of_a_turned_box_hold_the_four_corners` (`boundsOf` at 45 degrees is wider and higher than the box, at 0 it is the box) and `a_local_point_is_turned_with_the_shape` (`turnedPoint`). Run `npm run test:unit` and see them fail.

## 2. Failing Playwright tests for every scenario

- [ ] 2.1 Extend the helpers first: `e2e/helpers/editor.ts` gains `rotationHandle(page)` (the locator and its `data-x`/`data-y`), `turnedCorners(page, id)` (the four corners of the turned box in document units) and `turnedBounds(page, id)`; `e2e/helpers/gestures.ts` gains `rotateBy(page, id, degrees, opts)` (press the handle, move the pointer to the point at the target angle around the centre, release) and `rotateTo(page, id, degrees, { shift })`. Verify `npm run typecheck` and `npx playwright test e2e/helpers.spec.ts --project=chromium`.
- [ ] 2.2 Add `e2e/rotation.spec.ts` with the four tests of `Only a Post-it and a free text rotate` (`A selected Post-it shows the rotation handle`, `A selected free text shows the rotation handle`, `A Crew shows no rotation handle`, `An angle on a Crew is kept and not drawn`).
- [ ] 2.3 Add the six tests of `The rotation handle of a selected note` to `e2e/rotation.spec.ts` (`The handle sits 12 screen pixels outside the bottom-left corner`, `The handle follows the corner when the shape turns`, `The handle keeps its size at every zoom`, `The handle is hidden while the text is open`, `The handle is hidden for two shapes and for a kind that does not rotate`, `The handle is not shown while a gesture runs`), reading the drawn handle by `data-testid` and its attributes, never a pixel.
- [ ] 2.4 Add the five tests of `Dragging the rotation handle turns the shape about its centre` to `e2e/rotation.spec.ts` (`Dragging the handle turns the shape about its centre`, `Shift snaps the angle to 15 degrees`, `A double click on the handle resets the angle`, `Escape gives the angle back`, `A rotation changes nothing else in the shape`).
- [ ] 2.5 Add the three tests of `A turned shape is drawn and taken by its turned outline` to `e2e/rotation.spec.ts` (`The text of a turned Post-it is drawn turned`, `A lasso around the turned box selects the Post-it`, `A region over the empty corner of the bounding box takes nothing`).
- [ ] 2.6 Add to `e2e/post-it.spec.ts` the test `The toolbar of a turned Post-it stays above its turned box`, and to `e2e/free-text.spec.ts` the test `The toolbar of a turned free text stays above its turned box`, measuring the toolbar against the bounding box of the turned outline.
- [ ] 2.7 Add to `e2e/shape-resize.spec.ts` the tests `A turned post-it shows its handles on its turned corners` and `A resize of a turned post-it keeps its opposite corner`, and to `e2e/board-interaction.spec.ts` the tests `A click on the corner area of a turned Post-it hits it` and `A click on the empty corner of the bounding box takes nothing`.
- [ ] 2.8 Add to `e2e/alignment-guides.spec.ts` the test `A turned Post-it aligns on the box of its turned outline`, and to `e2e/grid-snap.spec.ts` the test `The magnet lands the box of a turned shape on the grid`.
- [ ] 2.9 Add to `e2e/document-file.spec.ts` the three tests of `The angle of a shape travels in the file` (`An angle survives a save and an open`, `A shape with no angle writes no field`, `A file of the previous version opens upright`), and rewrite the allowed-keys list of `The font size is not in the file` to hold `angle` instead of `rotation`, with the reason in the commit message.
- [ ] 2.10 Add to `e2e/undo-redo.spec.ts` the two tests of `Rotating a shape is one undo step` (`Undo gives the former angle back`, `A canceled rotation adds no step and keeps the redo stack`), and to `e2e/clipboard.spec.ts` the two tests of `A copy keeps the angle` (`A duplicate keeps the angle`, `A pasted shape keeps the angle`). Undo and redo are a group of their own for the new gesture, as every change that adds one.
- [ ] 2.11 Add to `e2e/rich-text.spec.ts` the two tests of `A turned text is edited in place` (`A turned text is edited in place`, `The formatting toolbar follows a turned text`).
- [ ] 2.12 Run the new tests one by one and record that each fails for the expected reason (no handle is drawn, no `angle` field, the text is not turned, the toolbar is placed on the unrotated box, the handles do not turn) and not for a missing helper or a bad selector: `npx playwright test e2e/rotation.spec.ts e2e/post-it.spec.ts e2e/free-text.spec.ts e2e/shape-resize.spec.ts e2e/board-interaction.spec.ts e2e/alignment-guides.spec.ts e2e/grid-snap.spec.ts e2e/document-file.spec.ts e2e/undo-redo.spec.ts e2e/clipboard.spec.ts e2e/rich-text.spec.ts --project=chromium`.

## 3. Model and definitions

- [ ] 3.1 Replace `Shape.rotation` by `Shape.angle: Option<f64>` in `crates/board-model/src/lib.rs` (degrees, `#[serde(default, skip_serializing_if = "Option::is_none")]`, `tsify(optional)`), drop the field from every `Shape` literal of the workspace and the tests, and add `rotatable: bool` to `ShapeDef` with `postIt` and `text` true; verify the test of 1.2 and `npm run test:core`.
- [ ] 3.2 Build the binding and fix every call site of the old field: `npm run build:core`, `npm run typecheck`, and `npm run lint:rust` (`cargo fmt --check`, `cargo clippy -D warnings`).

## 4. Core: the pure arithmetic and the handle

- [ ] 4.1 Implement `rotation::normalized`, `rotation::radians`, `rotation::centre`, `rotation::turned`, `rotation::angle_of`, `rotation::handle_point` and `rotation::hit` in `crates/board-core/src/rotation.rs` (design D2 and D4); verify the six tests of 1.3 pass with `npm run test:core`.
- [ ] 4.2 Change `shape_polygon` and `kind_polygon` to turn a shape by its angle (`radians(shape)`, 0 for a kind that does not rotate), so that the hit test, the rectangle, the lasso and the non-overlap clamps take the turned outline; verify the existing core tests of `npm run test:core`.
- [ ] 4.3 Add `Outline.angle` (degrees) and `Delta.rotate: Option<RotateHandle>` in `crates/board-core/src/delta.rs`, computed in `take_delta` from the only selected shape when its definition rotates (design D3), and regenerate the TypeScript types with `npm run build:core`.

## 5. Core: the rotation gesture

- [ ] 5.1 Add `Gesture::Rotating` and `crates/board-core/src/editor_rotate.rs`: the press on the handle before the eight handles, the 4-pixel threshold, the pointer angle around the centre, the 15-degree steps of Shift read at the press, the one entry at the release, the reset of the double click and the gesture in `Delta.dragging` so that the floating bars hide while the shape turns (design D5); verify the six tests of 1.4.
- [ ] 5.2 Add Escape for the rotation to `key_down`, restoring the snapshot and becoming `Canceled` with the redo stack kept; verify the Escape test of 1.4 and the second test of 2.10.
- [ ] 5.3 Stop refusing the handles of a shape whose angle is not 0 in `editor_resize.rs` (`resizable`), and compute the eight handle positions and their hit test with `rotation::handle_point`; verify `A turned post-it shows its handles on its turned corners`.

## 6. Core: the resize of a turned shape

- [ ] 6.1 Read the resize in the shape's own frame (design D6): turn the pointer movement back by the angle, run `resize::resized` on the local box, put the origin back from the world anchor; verify `A resize of a turned post-it keeps its opposite corner` and the existing tests of `npm run test:core` for the resize.
- [ ] 6.2 Build the clamp, the minimum, the text minimum and the exact height of a free text from the local box, and skip the magnet and the guides when the angle is not 0 (design D7); verify the scenarios of `shape-resize` and `free-text` about resizing.

## 7. Core: the boxes the guides, the magnet and the toolbars read

- [ ] 7.1 Add `turned_bounds` and use it in `snapshot_bounds`, `reference_boxes`, `resize_refs` and `groups::unit_bounds` (design D7); verify `A turned Post-it aligns on the box of its turned outline` and `The magnet lands the box of a turned shape on the grid`, and the existing tests of `alignment-guides` and `grid-snap`.
- [ ] 7.2 Verify that a rotation changes no parent, no containment and no paint order (no reparent call in the gesture), with the core test `a_rotation_changes_no_parent_and_no_paint_order`.

## 8. Page: the drawing, the handles, the overlay and the anchors

- [ ] 8.1 Add `src/app/board/rotation.ts` (`centerOf`, `cornersOf`, `boundsOf`, `turnedPoint`, `radiansOf`) and make its Vitest tests of 1.5 pass.
- [ ] 8.2 Draw the shape group and the selection outline with `rotate(angle)` in `src/app/board/scene.ts`, place the eight handles on `cornersOf`, and draw the rotation handle from `Delta.rotate` as a screen-space disc of `#5afa84` with a white ring and a `#1f1f1f` circular arrow, `data-testid="rotate-handle"`, `data-x`/`data-y`/`data-fill` and `aria-hidden="true"` (design D4); verify the tests of 2.2 to 2.5 and 2.7 that read the drawing.
- [ ] 8.3 Turn the text overlay in `src/app/text/overlay.ts` with `transform-origin` at the centre of the shape and `rotate(angle)` after `scale(zoom)`, pass the angle from the gateway's `EditSession`, and verify `A turned text is edited in place`.
- [ ] 8.4 Anchor every toolbar and the composition palette on `boundsOf(outline)` in `src/app/board/gateway.ts` (design D7), so that the text toolbar of a turned Post-it or free text sits above its turned bounding box; verify the two toolbar tests of 2.6 and `The formatting toolbar follows a turned text`, and that the toolbars of the kinds that do not rotate are unchanged (the existing tests of `npm run test:e2e` for `post-it`, `free-text`, `shape-toolbar`, `base-toolbar` and `avatars`).

## 9. Undo and redo

- [ ] 9.1 Verify that one rotation is one step, that a press under 4 pixels and a double click on an upright shape add none, that Escape restores and keeps the redo stack, and that undo and redo restore the angle and the position exactly; run `npx playwright test e2e/undo-redo.spec.ts e2e/rotation.spec.ts --project=chromium`.

## 10. File, clipboard and parity fixtures

- [ ] 10.1 Verify that an angle is written only when it is not 0, that an opened file gives the same angle and the same drawing, and that a file of the previous version opens upright and saves without `rotation`; verify the three tests of 2.9 and `npm run test:core` for the codec.
- [ ] 10.2 Rewrite `crates/board-file/tests/clipboard.rs`, `crates/board-file/tests/codec.rs` and `crates/board-core/tests/clipboard.rs` where they name `rotation`, with the same intention (the angle, not the radian field), and verify `npm run test:core`; the clipboard format keeps its version 1 because the shape travels whole.
- [ ] 10.3 Verify that a duplicate, a copy and a paste keep the angle (the tests of 2.10), and that a clip of an older build (with `rotation`) pastes upright without an error.
- [ ] 10.4 Extend `withDefaults` in `e2e/replay-fixtures.spec.ts` to drop the `rotation` key of the recorded document, with a comment that the field left the model, and replay every fixture with `cargo test -p board-core --test replay` and `npx playwright test e2e/replay-fixtures.spec.ts --project=chromium`; no fixture is regenerated. If a fixture legitimately changes, stop and explain the diff in the commit instead of hiding it.

## 11. Decision record, checks and commit

- [ ] 11.1 Write `docs/decisions/0035-rotation.md` (the field and the definition property, the rotation about the centre with the origin kept, the handle and its green, the gesture and its modifiers, the resize in the frame of the shape, the boxes the guides read, the turned overlay, the old `rotation` field, nothing shell-dependent) and add its row to `docs/decisions/README.md`.
- [ ] 11.2 Run `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core`, `npm run test:unit` and `npm run test:e2e`; fix every failure without weakening a test, and note in the commit the two tests edited from the old field (`e2e/document-file.spec.ts`, `crates/board-file/tests/codec.rs`) with the reason.
- [ ] 11.3 Commit with Conventional Commits (`feat(rotation): ...`), the tests edited from the old assumption named in the body; the coordinator opens the pull request.
