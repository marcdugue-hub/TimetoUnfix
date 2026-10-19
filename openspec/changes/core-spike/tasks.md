# Tasks

Working rules for this change:

- Work on branch `change/core-spike`. Conventional Commits, one commit per task group at least. Tell the owner whenever a branch is created or switched.
- Test first: write the failing test, run it, and see it fail before the implementation. If a test passes immediately, prove it can fail (disable the behavior temporarily) and record "passes without code" in the findings.
- Behavior that needs no browser gets a `cargo test` first (named like the scenario); every spec scenario is also a Playwright test with real mouse and keyboard events.
- **Stop rule**: if a scenario cannot be made to pass, or needs a workaround that changes the spec, stop. Report the failing risk with evidence and wait for the owner. Do not work around it silently and do not weaken a test. Fallback to option A (core in TypeScript) is a joint decision.
- Test titles are exactly `<Requirement> › <Scenario>`, as in the specs, in `e2e/<capability>.spec.ts`; every e2e test runs on the `chromium` and `webkit` projects.
- Apply the held boundary levers (design D2) one at a time, and only after a measured threshold miss.

## 1. Toolchain and workspace

- [x] 1.1 Check what the machine has (`cargo`, `rustc`, WASM target, `wasm-bindgen` CLI), then ask the owner before installing anything; verify by listing the versions of each tool once approved. Stop if the owner declines
- [x] 1.2 Create the Cargo workspace (`crates/board-core`, `crates/board-wasm`), pin the Rust toolchain and the crate and CLI versions, and verify `cargo test`, `cargo fmt --check` and `cargo clippy -- -D warnings` pass on the empty crates
- [x] 1.3 Add a build script for the WASM package (generated folder git-ignored) and verify it produces a loadable package and that the page can call a trivial exported function in `chromium` and `webkit`
- [x] 1.4 Choose the TypeScript type generation tool (`tsify`, else `ts-rs`) by exporting one struct and verify the generated type compiles under `npm run typecheck` with nothing written by hand; record the tool and the friction in the findings draft

## 2. Harness: hook contract and helpers

- [x] 2.1 Write the failing smoke test `Harness › Board page mounts` (`e2e/harness.spec.ts`: the page shows an SVG board and `window.__e2e.ready` becomes true) and see it fail
- [x] 2.2 Replace the tldraw page by the thin board shell, define the `window.__e2e` contract (`ready`, `seed`, `readDocument`, `readHistory`, `toScreen`, `eventLog`, `clearLog`, `replay`, `perf`), remove `tldraw` from `package.json`, and verify the smoke test passes on both projects
- [x] 2.3 Rebuild `openEditor`, `seed`, `readShapes` and `toScreen` in `e2e/helpers` on the new contract, delete the tldraw-specific helpers and their self-tests, keep `drag`, undo and redo, and verify the helper self-test passes on both projects
- [x] 2.4 Update `AGENTS.md` (commands: cargo and WASM build, the e2e fixture flag; "Built on tldraw" wording) and verify each listed command runs

## 3. Core: model, geometry, history (cargo first)

- [x] 3.1 Write the failing `cargo test`s for the document model and the determinism rules: ordered records, seed replaces the document and resets history, no clock or random source, transcendental functions through `libm`; see them fail
- [x] 3.2 Implement the model and verify the tests pass
- [x] 3.3 Write the failing `cargo test`s for pure geometry ported from the first spike (`f4af3ae`): footprint includes overhanging members; overlap of ellipse and rectangle; clamp of a translation returns exact contact; one result for a set of shapes; unconstrained move returned in full; a pair already overlapping at the start does not constrain; swept-bounds prefilter does not change results; see them fail
- [x] 3.4 Implement footprint, overlap and the bisection clamp, and verify the tests pass
- [x] 3.5 Write the failing `cargo test`s for history: one entry per gesture with before and after per record, undo and redo apply recorded states without the rule, a new entry clears redo, a canceled gesture records nothing, selection, camera and settings are outside the records; see them fail
- [x] 3.6 Implement history and verify the tests pass

## 4. Boundary and rendering (`board-core`: The page draws what the document holds)

- [x] 4.1 Write the failing tests of `The page draws what the document holds` (4 scenarios: positions as given, drawing follows the pointer during a drag, overhanging member fully visible, drawing and document equal after drag, undo and redo) and see them fail
- [x] 4.2 Define the delta and the raw event types in the core, expose them through the binding with generated types, and write the page's input forwarding (pointer capture, non-passive wheel) and keyed SVG patcher; verify `Shapes are drawn where the document says` and `Overhanging member is fully visible` pass
- [x] 4.3 Verify `The drawing follows the pointer during a drag` and `Drawing and document stay equal after any gesture` pass once tasks 5 and 7 provide the gestures and the history (come back and check; these two are closed there)

## 5. Interaction (`board-interaction`)

- [x] 5.1 Write the failing `cargo test`s for hit testing (outline within 3 px, member surface including the overhanging part, empty interior not hit) and for the gesture state machine transitions (pointing, translating, canceled); see them fail
- [x] 5.2 Write the failing Playwright tests of `Selecting shapes` (7 scenarios) and see them fail
- [x] 5.3 Implement hit testing, selection and the selection outline overlay, and verify the 7 tests pass
- [x] 5.4 Write the failing Playwright tests of `Pointing before dragging` (4 scenarios, including zoom 200 %) and see them fail
- [x] 5.5 Implement the 4 px threshold in screen pixels and the full displacement after it, and verify the 4 tests pass
- [x] 5.6 Write the failing Playwright tests of `Moving a Base with its members` (3 scenarios) and see them fail
- [x] 5.7 Implement translating for Base with members, a member alone and a selection, and verify the 3 tests pass
- [x] 5.8 Write the failing Playwright tests of `Canceling a gesture` (2 scenarios) and see them fail
- [x] 5.9 Implement Escape restoring the snapshot and the canceled state, and verify the 2 tests pass
- [x] 5.10 Write the failing Playwright tests of `Camera` (3 scenarios) and see them fail
- [x] 5.11 Implement wheel pan, Ctrl plus wheel zoom around the pointer and the 5 % to 800 % bounds, and verify the 3 tests pass

## 6. Non-overlap (`base-non-overlap`)

- [x] 6.1 Write the failing Playwright tests of `Bases do not overlap by default` (9 scenarios, with the rule read from the document, default enabled) and see them fail
- [x] 6.2 Apply the clamp in the translating state for one Base, a rigid selection and a member alone, with the obstacle and start-overlap rules of design D5, and verify `Move stops at contact`, `Footprint includes overhanging members`, `A member dragged alone stops at contact`, `Selection stops as one rigid body`, `No sliding along the edge`, `Shape follows the pointer again after retreating`, `Free area stays unconstrained` and `Overlapping pair can be separated` pass
- [x] 6.3 Verify `Contact is the same at every zoom level` passes at 50 % and 400 %
- [x] 6.4 Write the failing Playwright tests of `The non-overlap rule is a document setting` (4 scenarios) and see them fail
- [x] 6.5 Store the setting in the document record, add the in-page switch (a `button` with `role="switch"` and stable test id), and verify the 4 tests pass

## 7. Undo and redo (`undo-redo`)

- [x] 7.1 Write the failing Playwright tests of `One gesture is one undo step` (5 scenarios) and `Canceled gestures leave no step` (2) and see them fail, or prove the passing ones can fail
- [x] 7.2 Wire undo and redo of the core history to the keyboard and verify the 7 tests pass, including that redo restores the exact stopped position without applying the rule
- [x] 7.3 Write the failing Playwright tests of `Redo and its shortcuts` (4 scenarios) and see them fail, or prove the passing ones can fail
- [x] 7.4 Bind Cmd/Ctrl+Z, Cmd/Ctrl+Shift+Z and Ctrl+Y per platform and verify the 4 tests pass
- [x] 7.5 Write the failing Playwright tests of `Selection, camera and settings are not undo steps` (3 scenarios) and see them fail, or prove the passing ones can fail
- [x] 7.6 Verify the 3 tests pass and run a mutation check: recording a selection change as a step makes the tests fail
- [x] 7.7 Undo/redo impact of the whole change: re-run the undo scenarios against each gesture of task 5 and 6, and list any gesture that is not exactly one step
- [x] 7.8 Close the two scenarios left open in 4.3 and verify they pass

## 8. Replay and parity (`board-core`: Deterministic gesture replay)

- [x] 8.1 Write the failing tests of `Deterministic gesture replay` (4 scenarios): the Playwright tests in a fresh page, and the `cargo test` `Replay runs without a browser` reading the committed fixture; see them fail
- [x] 8.2 Implement the event recorder, `replay(log)` and the fixture generator (`UPDATE_FIXTURES=1`) that writes the starting document, the log and the expected final state; commit the fixtures
- [x] 8.3 Verify the 4 scenarios pass, including bit-exact equality between native, WASM in `chromium` and WASM in `webkit`, and record any float difference found (C2)

## 9. Fluidity and measures (`board-core`: Interaction stays fluid at baseline size)

- [x] 9.1 Write the failing Playwright tests of `Interaction stays fluid at baseline size` (3 scenarios) on a document of 10 Bases and 200 shapes, recording the p95 handling time and the frame interval versus an idle page, and see them fail or record the first figures
- [x] 9.2 If a threshold is missed, apply one held lever (design D2) at a time, re-measure after each, and keep the numbers; verify the 3 scenarios pass or stop under the stop rule
- [x] 9.3 Measure the host callback cost (design D10, C6) with the test-only export: empty callback, string in and two numbers out, DOM measurement; record per-call and per-fit cost on both engines
- [x] 9.4 Measure WASM size with and without `wasm-opt`, cold build time, and edit-to-page loop time (C3); record the figures

## 10. Cross-engine run and CI

- [x] 10.1 Run the whole suite (`cargo test` and Playwright) on `chromium` and `webkit` and list every scenario that differs or needed an engine-specific accommodation (C5)
- [ ] 10.2 Add the Rust toolchain, the WASM target, the `wasm-bindgen` CLI at the pinned version, `cargo fmt --check`, `cargo clippy` and `cargo test` to the CI workflow (decision 0009), and verify the pull request checks go green

## 11. Findings and exit

- [x] 11.1 Write `docs/decisions/0011` with a verdict per risk (C1 boundary and fluidity, C2 determinism and parity, C3 two-language ergonomics and type generation, C4 gesture and undo semantics, C5 WebKit; C6 informational), the pinned versions, the figures against the first spike's baseline, workarounds and their cost, and the risks carried to the scaffold (rich text, Safari pinch); add it to the `docs/decisions/README.md` index
- [x] 11.2 Update decision 0010 (status, result of the validation), `docs/open-questions.md` (answers and new questions, including the hit rule for a Base, contact tolerance and the already-overlapping case), and `docs/prd.md` if the verdict changes section 6 or 9
- [ ] 11.3 Ask the owner whether the spike core and board code are kept as the seed of the scaffold or removed (design D11)
- [ ] 11.4 Apply that choice, then verify the build, `npm run lint`, `cargo clippy`, the unit tests and the harness smoke test still pass on both projects
- [ ] 11.5 Present the findings to the owner and wait for their go before any further change
