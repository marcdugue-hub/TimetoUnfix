# Tasks

Working rules for this change:

- Work on branch `change/foundations` (already created). Conventional Commits, at least one commit per task group. Tell the owner whenever a branch is created or switched.
- Test first: write the failing test, run it, and see it fail before the implementation. A test that passes at once must be shown able to fail (disable the behavior temporarily) before it is accepted.
- Behavior that needs no browser gets a `cargo test` or a Vitest test first. Every spec scenario is also a Playwright test with real mouse and keyboard events, on `chromium` and `webkit`. Test titles are exactly `<Requirement> › <Scenario>` as in the specs, in `e2e/<capability>.spec.ts`.
- Never skip, weaken or delete a test to get to green. If a scenario cannot be made to pass without changing the spec, stop and report to the owner.
- After each group: `npm run lint`, `npm run lint:rust`, `npm run test:core`, `npm run test:unit`, `npm run typecheck`, and the e2e files touched. The whole suite runs at the end of groups 8, 12 and 13.
- Every group that adds or changes a user gesture re-checks its undo behavior; groups 5 to 7 name it, group 8 closes it.

## 1. Layers, key type and renames (no behavior change)

- [x] 1.1 Write the failing `cargo test` for the layering rules (`crates/board-core/tests/layering.rs`: reads each `Cargo.toml` and the sources, asserts the allowed dependencies of design D1 and that `board-model` has no `libm`) and see it fail because `board-model` does not exist
- [x] 1.2 Create `crates/board-model` and move the model into it (`ShapeId`, `Shape`, `Settings`, `Document`, `Camera` stays in core); move `members_of` and `owner_of` into `board-core` as functions on a document; keep `find` in the model; add the `ts` feature for generated types; verify `layering.rs` passes and the whole existing suite is still green (`npm run test:core`, the 57 existing e2e scenarios on both projects, parity fixtures bit-exact)
- [x] 1.3 Replace the `ShapeKind` enum by `KindId(String)` (serialized as a plain string), with a first constant table of the two existing definitions (`base`: Container, Ellipse; `crewBar`: Member, RoundedRect) that the core reads by role and primitive instead of matching on the key; verify the unit tests, the existing fixtures and the 57 scenarios are unchanged and green
- [x] 1.4 Extend `tests/determinism.rs` to the new modules and verify it passes
- [x] 1.5 Write the failing Vitest layering test (`src/layering.test.ts`: only the gateway imports values from `core-pkg`; `scene.ts`, `src/i18n` and `src/host` import types only) and see it fail
- [x] 1.6 Rename `src/app/board/controller.ts` to `gateway.ts` (class `BoardGateway`), update imports (`BoardPage`, `e2e-hook`, helpers), and verify the Vitest layering test and the e2e smoke test pass

## 2. Definitions table and drawing from it (`shape-definitions`)

- [x] 2.1 Write the failing `cargo test`s for the table: every definition has a unique key, a name key `kind.<key>`, positive default size; roles drive hit-testing (Container by outline, Member and Free by surface), footprints and carrying members; a Free shape adds nothing to any footprint; see them fail
- [x] 2.2 Write the failing Playwright tests of `Every kind has a definition` that can run now (3 scenarios: free shape hit on its surface, no footprint, moves alone; the palette scenario waits for group 5) and of `Kinds are drawn from their definition` (3 scenarios), seeding a Turf with the e2e hook, and see them fail
- [x] 2.3 Add the `turf` definition (Free, square Rect, fill `#d9d9d9`, border `#bfbfbf`, layer 4, default 393 by 112) and the full definition fields (layer, default size, style, name key); complete the Base (layer 2, default 416 by 400) and Crew bar (layer 5, `#fad45a`, default 452 by 44) rows; make the core read roles only; verify the `cargo test`s pass
- [x] 2.4 Expose `definitions()` from the binding with a generated type, load it once at start, and make `scene.ts` draw from `primitive` and `style` with no branch on the key; verify the 6 Playwright tests pass and the existing rendering scenarios (`board-core`) still pass

## 3. History that creates and removes; document additions (cargo first)

- [x] 3.1 Write the failing `cargo test`s for history operations: `Create`, `Delete` and `Modify` entries; undo in reverse order and redo in order; several deletions restore at their former indexes; a created shape returns with its id and index on redo; an empty entry is not recorded; selection filtering after undo; see them fail
- [x] 3.2 Rework `Entry` and `History` to hold operations (design D4), keep `Entry::between` producing `Modify`, and verify the new tests and the existing history tests pass
- [x] 3.3 Write the failing `cargo test`s for ids: `next_id` default zero, `"{kind}-{n}"`, skipping used ids, never decremented, same inputs give the same ids, old documents without `nextId` still read; see them fail
- [x] 3.4 Add `next_id`, `assets` (`AssetRef`) and `meta` to `Document` with serde defaults (meta not serialized in `document.json`), implement id issuing in the core, and verify the tests and the existing replay fixtures still pass bit for bit
- [x] 3.5 Write the failing `cargo test`s for the delta: `removed` lists ids no longer present, a shape deleted and restored in one delta is not removed, `order` is reported after structural changes, `tool` is reported; implement them and verify they pass

## 4. Interface language infrastructure (`i18n`, groundwork)

- [x] 4.1 Write the failing Vitest tests: `fr` has exactly the keys of `en`, no value is empty, every definition name key exists in both, locale detection (`fr`, `fr-CA` give French; `de-DE`, `en-US`, empty give English), fallback to English for a missing key; see them fail
- [x] 4.2 Add `src/i18n/` (`en.ts`, `fr.ts`, `t()`, locale detection) with the existing strings (non-overlap switch) and the new toolbar strings; verify the Vitest tests pass and `tsc` rejects a missing key in `fr`
- [x] 4.3 Add the toolbar skeleton (Open, Save, palette, non-overlap switch, language `<select>` whose options are language names in their own language) driven by the language state, and verify the existing non-overlap switch scenarios still pass (labels come from the dictionary)

## 5. Creation tool and palette (`shape-lifecycle`, `shape-definitions`)

- [x] 5.1 Write the failing `cargo test`s for the tool: `SetTool` arms and disarms, unknown kind ignored, Escape disarms, a press with a tool armed does not change the selection, a drag past the threshold creates nothing and keeps the tool, a click creates one shape centered on the press point, tool disarmed and shape selected afterwards; see them fail
- [x] 5.2 Write the failing `cargo test`s for paint position (insertion after the last shape of rank less than or equal) and membership (last containing Base for a Member; none for Container and Free); see them fail
- [x] 5.3 Write the failing Playwright tests of `Creating a shape with an armed tool` (9 scenarios), `Created shapes take their place in the paint order` (3), `Membership of a created shape` (4), the palette scenario of `Every kind has a definition` (1) and `Created shapes have the default size of their kind` (3), and see them fail
- [x] 5.4 Add `Input::SetTool`, the creation gesture, Escape handling, layer-aware insertion, membership and default sizes in the core; record each creation as one `Create` entry; verify the `cargo test`s pass
- [x] 5.5 Add the palette to the toolbar (one `aria-pressed` button per definition in layer order, labels from the dictionaries), relay `SetTool` through the gateway, mark the pressed button from `delta.tool`, and verify the 20 Playwright tests of 5.3 pass on both projects
- [x] 5.6 Undo/redo impact of the creation gesture: add a Playwright check in `undo-redo` that one creation is exactly one step and that arming adds none (the scenarios themselves are written in group 8)

## 6. Deletion and ids (`shape-lifecycle`)

- [x] 6.1 Write the failing `cargo test`s for deletion: Delete and Backspace in idle with a selection; Base takes its members, a member alone leaves its Base; a member is not deleted twice when its Base is also selected; empty selection and drag in progress do nothing and record nothing; selection cleared; descending-index operations; see them fail
- [x] 6.2 Write the failing Playwright tests of `Deleting shapes` (7 scenarios) and `Shape ids are issued by the document` (5), and see them fail
- [x] 6.3 Implement deletion in the core and the removal of drawn shapes from `delta.removed` in the scene; verify the `cargo test`s and the 12 Playwright tests pass, including `Ids are repeatable` through the event log replayed in a fresh page
- [x] 6.4 Undo/redo impact of the deletion gesture: add the Playwright check that one deletion is exactly one step (scenarios in group 8)

## 7. Base placement on creation (`base-non-overlap`)

- [ ] 7.1 Write the failing `cargo test`s for the gap function between convex polygons (separated, touching, overlapping) and for placement: free click is kept; blocked click is pushed along the ray from the footprint center; right when the vector is zero; overhanging members count; two Bases in the way; the fallback after 16 rounds; rule off keeps the click; non-Bases are never moved; see them fail
- [ ] 7.2 Write the failing Playwright tests of `A created Base is placed beside the Bases it would overlap` (9 scenarios) and see them fail
- [ ] 7.3 Implement the gap function and the placement search of design D6 in the core, applied to a Container created with the rule on, and verify the `cargo test`s and the 9 Playwright tests pass, including that a drag still stops at exact contact
- [ ] 7.4 Undo/redo impact: verify by a Playwright check that undoing and redoing a placed Base restores the placed position (scenario in group 8)

## 8. Undo and redo (`undo-redo`)

- [ ] 8.1 Write the failing Playwright tests of `Creating and deleting shapes are undo steps` (7 scenarios) and of the two new scenarios of `Selection, camera and settings are not undo steps` (arming a tool; switching the language, written once the language select exists), and see them fail or prove the passing ones can fail
- [ ] 8.2 Wire undo and redo to the new operations in the editor (removed ids and paint order in the delta, selection filtered, nothing selected by undo or redo) and verify the 7 tests and the 5 scenarios of the modified requirement pass; mutation check: recording a tool change as a step makes them fail
- [ ] 8.3 Undo/redo impact of the whole change: re-run all undo scenarios against creation, deletion and placement, and list any gesture that is not exactly one step; run the whole Playwright suite on both projects

## 9. The `.ttufx` codec (`document-file`, cargo first)

- [ ] 9.1 Prove the dependency before building on it: a throwaway `cargo test` and a `wasm32-unknown-unknown` build that write and read a ZIP with `zip` (default features off, pure Rust deflate) and hash with `sha2`; verify they build and round-trip natively and in the WASM package, and record the size growth; if not, apply the fallback of design Risks (small ZIP subset) and tell the owner
- [ ] 9.2 Create `crates/board-file` with pinned `zip`, `sha2` and `serde_json` (`float_roundtrip`), and write the failing `cargo test`s: layout and order of entries, manifest fields, `createdAt` kept and `modifiedAt` set, `author` and `title` carried and never invented, README generated and ignored on read, assets stored once under `assets/<sha256>.<ext>` and verified on read, bytes identical for the same document and time, bit-exact floats, every refusal of design D8 returns the right error and nothing partial; see them fail
- [ ] 9.3 Implement `encode` and `decode` and verify the `cargo test`s pass; add the codec to the determinism guard for its own source (no clock, no random source, no hash iteration)
- [ ] 9.4 Write the failing `cargo test`s for the editor: `add_asset` stores once and declares sorted, `seed` and a successful open replace the store, a refused open leaves document, history, selection and camera untouched, a successful open resets history, selection, tool and camera; implement them and verify they pass
- [ ] 9.5 Expose `save`, `open` (returning the delta or an error code), `add_asset` and `asset` from the binding with generated types, and verify the TypeScript compiles and `npm run build:core` reports the WASM size

## 10. HostAdapter, Open and Save (`document-file`)

- [ ] 10.1 Add `fflate` as a dev dependency, build the e2e helpers (`openFile`, `saveFile` download capture, `.ttufx` builder and reader, test hook `seedAsset` and `readAssets`), and verify a helper self-test round-trips a file on both projects
- [ ] 10.2 Write the failing Playwright tests of `Saving a document` (3), `Content of the file` (6), `Saving is repeatable` (the same-time scenario; the language scenario waits for group 11), `Opening a document` (6), `Files that are refused` (7) and `Assets travel inside the file` (3), using `page.clock` for time, and see them fail
- [ ] 10.3 Define the `HostAdapter` interface and its web implementation (`src/host/`), add the Open and Save commands and the refusal alert (`role="alert"`, removed on the next successful open) to the gateway and toolbar, with the file name kept in the gateway and the suggested name `untitled.ttufx`; verify the Playwright tests of 10.2 pass on both projects
- [ ] 10.4 Verify the real chain once by hand with `npm run dev`: create shapes, save, reload the page, open the file, and confirm the board is identical; note anything the Playwright WebKit does not show
- [ ] 10.5 Undo/redo impact: confirm that Open starts an empty history, that a refused open keeps the history, and that Save adds no step (scenarios in 10.2)

## 11. Interface language scenarios (`i18n`)

- [ ] 11.1 Write the failing Playwright tests of `The interface speaks French or English` (5), `unFIX terms are not translated` (2), `The document holds no interface text` (1) and the language scenario of `Saving is repeatable`, using Playwright's `locale` option, and see them fail
- [ ] 11.2 Complete the dictionaries (every label, palette name, alert message) and the language switch, and verify the 9 tests pass on both projects
- [ ] 11.3 Verify the language scenario of `Selection, camera and settings are not undo steps` (written in 8.1) now passes

## 12. Replay and parity (`board-core`: Deterministic gesture replay)

- [ ] 12.1 Write the failing Playwright test `Deterministic gesture replay › Replay covers creation and deletion` and the matching `cargo test` that reads a new fixture, and see them fail
- [ ] 12.2 Record the fixture with `UPDATE_FIXTURES=1 npx playwright test e2e/replay-fixtures.spec.ts --project=chromium` (arm a tool, create a Base, a Crew bar and a Turf, one Base placed beside another, delete a Base with members, undo, redo), commit `crates/board-core/tests/fixtures/` with the new file only, and verify the existing fixtures were not modified
- [ ] 12.3 Verify the scenario passes natively, in Chromium and in WebKit with exact `f64` equality and identical ids, and that the original replay scenarios still pass

## 13. Cross-cutting checks and CI

- [ ] 13.1 Re-run `Interaction stays fluid at baseline size` (3 scenarios) and record the figures against decision 0011; if a threshold is missed, apply one held lever at a time under the stop rule
- [ ] 13.2 Record the WASM size, gzip size and cold build time after the codec; compare to the 284 KB baseline of decision 0011 and report the growth
- [ ] 13.3 Update CI for the two new crates and the `fflate` dev dependency (decision 0009; the path filters of the `ci`, `e2e` and `guard` workflows must include `crates/board-model` and `crates/board-file`), and verify the pull request checks go green
- [ ] 13.4 Run the whole suite on `chromium` and `webkit`, list every scenario that needed an engine-specific accommodation, and verify `npm run lint`, `npm run lint:rust`, `npm run typecheck` and `npm run build` pass

## 14. Documents and exit

- [ ] 14.1 Write `docs/decisions/0012` (file format and layering: ZIP versus JSON with base64 versus binary, content addressing, repeatable saves, refusal policy, the five crates and their rules, measured sizes), and add it to the `docs/decisions/README.md` index
- [ ] 14.2 Update `AGENTS.md` (layout of the crates and `src/host`, `src/i18n`, the gateway name, the `.ttufx` extension, any new command), `docs/open-questions.md` (answered: images embedded in one file; placement and padding; new questions from the design Open Questions), and `docs/prd.md` (sequencing: foundations done, contents next)
- [ ] 14.3 Present the result to the owner, in French, with what was verified, what needed a workaround, and the open questions; wait for their go before opening the pull request
