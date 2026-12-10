# Tasks

Order: strict TDD (`tdd-protocol.md`). The behavior is the arithmetic of `usedOf`, which needs no browser: its Red is a Vitest test. The end-to-end tests that already fail on the runner are the end-to-end check, replayed with `npm run test:e2e:linux`. Work on the branch `change/text-measure-line-box`.

## 1. The used height is the height of the line boxes (design D1)

- [x] 1.1 Write the failing Vitest test in `src/app/text/measure.test.ts`: lines whose rectangles start below the top of the block (a half-leading of 1 above the first line, as DejaVu Sans gives) have a used height equal to the block's (one line: 18.2; three lines: 54.6), and the width and left are unchanged; run `npx vitest run src/app/text/measure.test.ts` and see it fail on the height (17.2 received, 18.2 expected); commit it alone with its `Red:` line.
- [x] 1.2 In `usedOf`, take the height from the top of the block and update its comment; run the same command until it passes, then `npm run test:e2e:linux -- e2e/connector-label.spec.ts e2e/export.spec.ts:1305 e2e/text-box.spec.ts:406 e2e/text-box.spec.ts:1533` and check the eight tests of the measure pass in Linux Chromium; commit alone with its `Green:` line.

## 2. The centring tests read the line box (design D2)

- [x] 2.1 In `e2e/shape-style.spec.ts` ("A shape with no fill keeps its label") and `e2e/text-box.spec.ts` ("The shape style bar resets the text box of a free shape"), check the vertical centre of the drawn paragraph's box instead of the letters' (a helper in `e2e/helpers/editor.ts` if both need it); verify both pass with `npm run test:e2e:linux -- <file>:<line>` (they failed before with 349.09 for 350) and on the Mac; commit as a `test(...)` commit that says why the glyph rectangle is not the line.

## 3. The letters helper skips spaces (design D3)

- [ ] 3.1 In `e2e/helpers/editor.ts`, `letterBox` unions the rectangles of the runs of non-space characters; verify `npm run test:e2e:linux -- e2e/connector-label.spec.ts:363` passes (it failed with 431 for at most 430.5) and that every spec that uses `lettersOf`, `letterBox` or `textPoint` passes on the Mac (`grep -l` them, run them with `--project=chromium`); commit as a `test(...)` commit.

## 4. Full checks

- [ ] 4.1 Run `npm run lint`, `npm run typecheck`, `npm run test:unit`, `npm run test:core` and `npx playwright test e2e/replay-fixtures.spec.ts --project=chromium`; verify all pass.
- [ ] 4.2 Run the eleven tests with `npm run test:e2e:linux` and the full Chromium suite on the Mac (`npm run test:e2e`); verify all pass.
- [ ] 4.3 Push, open the pull request and verify that every CI job passes on it, the eleven tests included.

## Workflow follow-up

- Merge once the CI is green, then archive the change.
- Then resume the deployment: tag `server-v1.0.0` on `main` to publish the image (memory: deploiement-web-etat).
