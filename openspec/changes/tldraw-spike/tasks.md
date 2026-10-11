# Tasks

Working rules for this change:

- Work on branch `change/tldraw-spike`. Conventional Commits, one commit per task group at least.
- Test first: write the failing test, run it, and see it fail before the implementation. If a test passes immediately because the engine already does the behavior, prove the test can fail (disable the behavior temporarily) and record "passes without code" in the findings.
- **Stop rule**: if a scenario cannot be made to pass, or needs a workaround that changes the spec, stop. Report the failing risk with evidence and wait for the owner. Do not work around it silently and do not weaken a test.
- Test titles are exactly `<Requirement> › <Scenario>`, as in the specs, and every test runs on the `chromium` and `webkit` projects.

## 1. Harness (R4 enabler)

- [x] 1.1 Write the failing smoke test `Harness › Editor page mounts` in `e2e/harness.spec.ts` and run it to see it fail (no app yet)
- [x] 1.2 Initialize the package at the repository root (React, TypeScript `strict`, Vite, tldraw pinned exactly, Vitest, Playwright, Biome) and verify `npm install` and `npm run typecheck` succeed
- [x] 1.3 Configure Biome and verify `npm run lint` passes on the empty app
- [x] 1.4 Mount an empty editor page in `src/app/` (kept after the spike) with the e2e flag exposing a read and seed hook, and verify the smoke test passes
- [x] 1.5 Configure Playwright with `chromium` and `webkit` projects, install both browsers, and verify the smoke test passes on both
- [x] 1.6 Write gesture helpers in `e2e/helpers` (drag, handle resize, platform shortcuts for undo and redo, text editing) and a state reader, and verify a helper self-test passes on both projects
- [x] 1.7 Record the build, lint, unit and e2e commands in `AGENTS.md` and verify each command listed runs

## 2. Pure geometry (Vitest first)

- [x] 2.1 Write failing Vitest tests: footprint includes overhanging members; overlap detection for ellipse, rectangle and rotated rectangle; clamp of a translation returns exact contact; clamp of a scale; one result for a set of shapes; unconstrained transform returned in full; a pair already overlapping at the start does not constrain; and see them fail
- [x] 2.2 Implement footprint, overlap and bisection clamp as pure functions and verify the Vitest tests pass

## 3. Containment and layers (R1)

- [x] 3.1 Write the failing tests of `Membership by drop` (4 scenarios) and see them fail
- [x] 3.2 Implement the Base shape (non-clipping, receives children) and re-parenting on drop at the pointer position, and verify the 4 tests pass
- [x] 3.3 Write the failing test of `Members follow Base resize` (1 scenario) and see it fail
- [x] 3.4 Implement relative-position carrying on Base resize and verify the test passes
- [x] 3.5 Write the failing tests of `Members are not clipped by their Base` (2 scenarios) and see them fail
- [x] 3.6 Make overhanging members visible and selectable and verify the 2 tests pass
- [x] 3.7 Write the failing tests of `Default layering by shape type` (3 scenarios) and see them fail
- [x] 3.8 Implement rank-based placement at creation and re-parenting using the placeholder Forum, Turf and Crew bar shapes, and verify the 3 tests pass
- [x] 3.9 Write the failing tests of `Manual layer override` (2 scenarios) and see them fail
- [x] 3.10 Verify arrange commands work and are not undone by later events, and verify the 2 tests pass
- [x] 3.11 Write the failing tests of `Bases do not overlap by default` (7 scenarios), reading the setting from the document record with a default of enabled, and see them fail
- [ ] 3.12 Apply the clamp at gesture level for move of one Base and of a rigid selection, and verify `Move stops at contact`, `Footprint includes overhanging members`, `Selection stops as one rigid body` and `Free area stays unconstrained` pass
- [ ] 3.13 Apply the clamp to Base resize and member resize and verify `Resize stops at contact` and `Growing a member stops at contact` pass
- [ ] 3.14 Apply the rule to paste, duplicate and creation and verify `Paste never produces overlapping Bases` passes
- [ ] 3.15 Checkpoint R1: if gesture-level clamping was not feasible, switch to atomic revert, record the visible cost, and stop for the owner before going on; otherwise note "gesture level works" in the findings draft
  - Status: 3.12 to 3.14 behaviors pass on both projects, but through operation-level interpolation in a store side effect, not the gesture level the task names. Left unticked until the owner validates the mechanism, see `findings-draft.md`.

## 4. Document settings

- [ ] 4.1 Write the failing tests of `Document settings menu` (1), `Base non-overlap switch` (5) and `Setting changes are not undoable` (1) and see them fail
- [ ] 4.2 Store the setting in the document record, written with history ignored, and persist it with the engine's local persistence as a stand-in for the file, and verify `Setting is kept when the document is reopened` passes
- [ ] 4.3 Build the in-app settings menu with stable test ids and verify `Open the settings menu` and `Enabled by default` pass
- [ ] 4.4 Verify `Disabled allows overlap`, `Re-enabling moves nothing` and `Re-enabled rule applies to later gestures` pass
- [ ] 4.5 Verify `Undo does not revert the setting` passes

## 5. Post-it (R2)

- [ ] 5.1 Write the failing tests of `Post-it text editing` (3 scenarios) and see them fail
- [ ] 5.2 Implement the post-it shape with rich text, bold and italic, and verify the 3 tests pass
- [ ] 5.3 Write the failing tests of `Post-it resize` (2 scenarios) and see them fail
- [ ] 5.4 Implement handle resize keeping text and formatting and verify the 2 tests pass
- [ ] 5.5 Write the failing tests of `Text fits the post-it` (4 scenarios), asserting invariants and not exact sizes, and see them fail
- [ ] 5.6 Implement derived auto-fit by bisection and verify the 4 tests pass on both projects
- [ ] 5.7 Tune the minimum and maximum font sizes, check a long text for cost and flicker, and record the constants and the behavior below the minimum in the findings draft
- [ ] 5.8 Checkpoint R2: if rich text or auto-fit cannot satisfy the scenarios, stop for the owner with the evidence

## 6. Undo and redo (R3)

- [ ] 6.1 Write the failing tests of `One gesture is one undo step` (9 scenarios) and see them fail, or prove the passing ones can fail
- [ ] 6.2 Fix history grouping where the side effects of tasks 3 and 5 split a gesture and verify the 9 tests pass
- [ ] 6.3 Write the failing tests of `Redo` (3 scenarios) and see them fail, or prove the passing ones can fail
- [ ] 6.4 Verify redo shortcuts per platform and verify the 3 tests pass
- [ ] 6.5 Write the failing tests of `Text editing and canvas undo do not interfere` (3 scenarios) and see them fail
- [ ] 6.6 Route undo and redo inside edit mode to the text editor and make an edit session one canvas step, and verify the 3 tests pass
- [ ] 6.7 Checkpoint R3: if an undo scenario needs a workaround that changes its wording, stop for the owner with the evidence

## 7. Cross-engine run and baseline measure (R4)

- [ ] 7.1 Run the whole suite on `chromium` and `webkit` and list every scenario that differs or needed an engine-specific accommodation
- [ ] 7.2 Measure frame time while dragging a Base with its members among 10 Bases and about 200 shapes, with the clamp active and inactive, and record the figures as information

## 8. Findings and exit

- [ ] 8.1 Write `docs/decisions/0008` with a verdict per risk (go, go with workaround, no-go), evidence, workaround and cost, the pinned engine version, the tuned constants, WebKit differences and the baseline measure, and add it to the `docs/decisions/README.md` index
- [ ] 8.2 Update `docs/open-questions.md` with the answers and the new questions found, including the resize assumption, contact tolerance and the already-overlapping case
- [ ] 8.3 Ask the owner whether the spike scenario tests are kept (skipped until real shapes exist) or removed with the spike code
- [ ] 8.4 Remove `src/spike/` shapes (and the tests if the owner chose so), then verify the build, the lint and the harness smoke test still pass on both projects
- [ ] 8.5 Present the findings to the owner and wait for their go before any further change
