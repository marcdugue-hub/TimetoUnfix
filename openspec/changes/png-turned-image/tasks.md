# Tasks: png-turned-image

Strict TDD (AGENTS.md, Workflow; `.agents/skills/opencode-batch/scripts/tdd-protocol.md`). Test names are `<Requirement> › <Scenario>`, exactly as in the delta spec, in one `test.describe('A turned picture is drawn turned in a PNG', ...)` block of a new file `e2e/export-turned-picture.spec.ts`. Order of the work:

1. The two regression scenarios first, which already hold: committed with `Red: n/a (regression test of behavior that already holds)`, so they guard the unturned draw through the change (design D3, D9).
2. Then every turned scenario, written and seen failing together in one test commit, because one fix of the shared rasterization (design D6) makes them all pass: implementing after the first one only would make the next ones pass at their first run, which would make them vacuous.
3. Then one implementation commit, then a refactor of the comments.

No user gesture is added (turning a card in the card scenario is the existing gesture of `rotation`), so there is no undo/redo task. The behavior needs a canvas and a decoded PNG, so the tests are Playwright tests; the geometry of the layer is covered through them (no Vitest: `snapshotExport` reads live SVG nodes, which the Vitest environment of the project does not provide).

If port 5173 is used by another checkout, run every Playwright command below with `TTUFX_PORT=<free port>`.

## 1. Baseline

- [ ] 1.1 Build the core (`npm run build:core`) and run `npx playwright test e2e/export.spec.ts e2e/export-more.spec.ts e2e/export-scope.spec.ts e2e/export-pages.spec.ts --project=chromium`; verify that all pass before any change. Nothing is committed.

## 2. Regression guards of the unturned picture

- [ ] 2.1 Test helper, in a `test(e2e)` commit with `Red: n/a (helper only, no assertion)`: extend `pngOf` of `e2e/helpers/images.ts` (or add a helper beside it) so that a test can build a PNG of 200 by 100 pixels with a red left half and a blue right half, and add to `e2e/helpers/export.ts`, if missing, a reader of the pixel of a decoded PNG at a point given in document units (the box and the scale of the file). Verify with `npm run typecheck` and `npm run lint`.
- [ ] 2.2 Write the regression tests "A turned picture is drawn turned in a PNG › An unturned image is drawn as before" and "A turned picture is drawn turned in a PNG › An unturned card is drawn as before" in `e2e/export-turned-picture.spec.ts`. Run `npx playwright test e2e/export-turned-picture.spec.ts --project=chromium -g "drawn as before"`; both pass (behavior that already holds). Make each strict enough not to be vacuous: run it once against a deliberately broken local draw (for example `rect.w * sx + 4` in `png.ts`, never committed) and see it fail, then restore. Commit the tests alone with `Red: n/a (regression test of behavior that already holds; seen failing against a deliberately broken local draw of png.ts)`.

## 3. The turned picture is drawn turned

- [ ] 3.1 Write the failing tests, in the same file and one test commit: "A turned picture is drawn turned in a PNG › A picture turned by 30 degrees is drawn turned and whole", "› A picture turned by 90 degrees keeps its ratio", "› The shadow of a turned picture falls down and to the right", "› A turned card is drawn turned in a PNG", "› The PNG of a frame draws a turned picture turned", "› The PNG of a selection draws a turned picture turned" and "› Every file of all pages draws a turned picture turned". Seed the documents as the other export tests do (`e2e/helpers/fixtures.ts`, `e2e/helpers/pages.ts`, `e2e/helpers/frames.ts`); give each image its origin from its centre and angle (the origin is the turned top-left corner, `centerOf` of `src/app/board/rotation.ts`); turn the card with `rotateTo` or `rotateBy` of `e2e/helpers/gestures.ts`. Run `npx playwright test e2e/export-turned-picture.spec.ts --project=chromium`. Expected failures, all assertions on decoded pixels: the pixel inside a corner of the box of the turned outline is red, not `#f2f2f2` (30 degrees, shadow); the pixel 50 units above and 25 units right of the centre is blue, not red (90 degrees, frame, selection, all pages: the picture is upright and stretched, its left half on the left); the pixel 5 units inside the middle of the bottom side of the turned card is `#f2f2f2` (the picture is drawn in the top of the box). The two regression tests still pass. Commit the tests alone with the `Red:` line naming each failing test and its message.
- [ ] 3.2 Implement it (design D1 to D5): `exportParts` in `src/app/board/scene.ts` gives each part the origin `(x, y)` of its shape and the angle it is drawn with; `snapshotExport` in `src/app/export/build.ts` builds a picture layer with `rect` = origin, width, height of the picture (the share above the strip for a card) and the `angle`; `rasterize` in `src/app/export/png.ts` keeps the call of today for the angle 0 and, for another angle, casts the shadow, then translates to the origin, scales by `sx`, `sy`, rotates, and draws the picture at `(0, 0, rect.w, rect.h)`. Run `npx playwright test e2e/export-turned-picture.spec.ts --project=chromium` until all nine pass, then the export suites of task 1.1 (all pass). Commit alone with its `Green:` line.
- [ ] 3.3 Refactor: rewrite the comments that say a picture is never turned (`Layer` in `png.ts`, the PNG branch of `snapshotExport` in `build.ts`) to say that a picture layer is drawn turned about the origin of its shape, the shadow set before the transform (design D2, D4). Verify with `npm run lint`, `npm run typecheck` and `npx playwright test e2e/export-turned-picture.spec.ts --project=chromium` (all pass). Commit as `refactor(export)` with its `Green:` line.

## 4. Decision record and checks

- [ ] 4.1 Write `docs/decisions/NNNN-png-turned-image.md` (the next free number of `docs/decisions/README.md`, 0090 if no other change took it) with the decisions D1 to D9, the choices made without the owner (D6 no presentation PNG, D7 cards rotate, D8 x4), and a "To check by the owner" section (open the PNG of a page with an image and a card turned by 30 degrees beside the board); add its row to `docs/decisions/README.md`. Verify the link of the row resolves (`ls docs/decisions/NNNN-png-turned-image.md`). Commit as `docs(decisions)`.
- [ ] 4.2 Run the checks of the brief and verify each passes: `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core`, `npm run test:unit`, `npx playwright test e2e/export-turned-picture.spec.ts e2e/export.spec.ts e2e/export-more.spec.ts e2e/export-scope.spec.ts e2e/export-pages.spec.ts e2e/rotation.spec.ts e2e/unfix-cards.spec.ts --project=chromium`, then the full `npm run test:e2e` (run in the background and polled). The change is not touchy: `npm run test:desktop` is not required.
- [ ] 4.3 Run `bash .agents/skills/opencode-batch/scripts/tdd-check.sh` on the branch and verify that every test commit precedes its implementation and no commit mixes tests and implementation.

## Workflow follow-up

- The coordinator opens the pull request for `change/png-turned-image`, merges it once CI is green, and archives the change (`openspec archive png-turned-image`).
