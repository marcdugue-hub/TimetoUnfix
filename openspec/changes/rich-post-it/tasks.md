# Tasks

Working rules for this change:

- Work on branch `change/rich-post-it` (already created from `main`). Conventional Commits, at least one commit per task group. Tell the owner whenever a branch is created or switched.
- Test first: write the failing test, run it, and see it fail before the implementation. A test that passes at once must be shown able to fail (disable the behavior temporarily) before it is accepted.
- Behavior that needs no browser gets a `cargo test` or a Vitest test first. Every spec scenario is also a Playwright test with real mouse and keyboard events, on `chromium` and `webkit`. Test titles are exactly `<Requirement> › <Scenario>` as in the specs, in `e2e/<capability>.spec.ts` (`post-it`, `rich-text`, `shape-resize`; the others extend the existing files).
- The existing palette scenario of `shape-definitions` (three buttons) changes with the spec to four; updating that test is a spec change and not a weakened test. No other existing test may change.
- Never skip, weaken or delete a test to get to green. If a scenario cannot be made to pass without changing the spec, stop and report to the owner.
- After each group: `npm run lint`, `npm run lint:rust`, `npm run test:core`, `npm run test:unit`, `npm run typecheck`, and the e2e files touched. The whole suite (`npm run test:e2e`, both projects) runs at the end of groups 5, 8, 10 and 11.
- Every group that adds or changes a user gesture re-checks its undo behavior; groups 5, 6 and 8 name it, group 10 closes it.
- Typing in e2e tests uses `page.keyboard.type` with no delay unless a scenario says otherwise (the pitfalls of decision 0008 are scenarios here).

## 1. Probe the risky parts first (no behavior yet)

- [x] 1.1 Add the TipTap packages of design D10 with exact versions, run `npm install`, and verify `npm run typecheck` and `npm run build` pass; record the bundle size before and after in a scratch note for decision 0013
- [x] 1.2 Write a throw-away Playwright probe (`e2e/probe-text.spec.ts`, deleted at the end of the group, result kept for 0013) that draws a `foreignObject` with HTML text inside a scaled and translated SVG group at zooms 5 %, 100 %, 400 % and 800 %, and compares its text box with an absolutely positioned `div` using `transform: scale(zoom)`; verify the result on `chromium` and `webkit` and record it. If WebKit differs by more than one pixel, stop and report to the owner before group 7 (fallback of the design risk list)
- [x] 1.3 Extend the same probe to type into a TipTap instance mounted in that `div` at once after mounting (no pause) and to send 40 characters and 16 arrow keys with no pause; verify no character is lost on both engines, and record it

## 2. Model and definitions (`shape-definitions`)

- [x] 2.1 Write the failing `cargo test`s: `Shape.text` defaults to none and old documents read; a shape without text writes no field; `text` round-trips through `serde_json` with `float_roundtrip`; `ShapeDef` has `text` and `resize` parts; the table lists `base`, `turf`, `crewBar`, `postIt` in layer order (2, 4, 5, 6); the Post-it is Free with default size 200 by 200, fill `#fff3a0`, border `#d9c24a`, text spec 8 to 72 with padding 12 and line height 1.3, resize minimum 60 by 60; no other kind has `text` or `resize`; see them fail
- [x] 2.2 Add `Shape.text`, `TextSpec`, `ResizeSpec` and the Post-it row to `board-model`, and update the layering test if a dependency changed; verify the `cargo test`s of 2.1 pass and the existing suites and fixtures are unchanged
- [x] 2.3 Write the failing Playwright tests for the new or changed scenarios of `shape-definitions` (`The palette lists the defined kinds` with four buttons, `Only the kinds that carry text open for editing` written now and expected to stay failing until group 6, `A post-it is a pale yellow square`, `A post-it is created at its default size`), and see them fail
- [x] 2.4 Make the page load the Post-it from the table (palette button, drawn from `primitive` and `style`, translated name key `kind.postIt` in both dictionaries); verify the palette, drawing and default-size tests pass on both projects, and that the scenario about editing still fails for the expected reason

## 3. The text format in the core (`rich-text`, grammar)

- [ ] 3.1 Write the failing `cargo test`s in `crates/board-core/tests/richtext.rs` for the reader: every marker of design D2, the alignment marker first on the line, `::left::` read, an unknown `::word::` read as text, unmatched delimiters read as text, escapes, HTML and `![i](a.png)` read as characters, a link with `javascript:` keeps its text and drops the link, `https`, `http` and `mailto` accepted, nothing ever fails; see them fail
- [ ] 3.2 Write the failing `cargo test`s for the writer and the round trip: canonical order link, underline, bold, italic; `***x***`; `::left::` never written; merged adjacent runs; escapes at line start; an empty paragraph kept; `read(write(m)) == m` and `write(read(s)) == s` over a fixed pseudo-random generator of structures and canonical strings (no clock, no random source, per the determinism guard); see them fail
- [ ] 3.3 Implement `board-core/src/richtext.rs` (structure, total reader, canonical writer, normalization) and generate its TypeScript types with `tsify`; verify the tests of 3.1 and 3.2 pass and `tests/determinism.rs` covers the new module
- [ ] 3.4 Export `read_text` and `write_text` from `board-wasm` and verify with a Node-side test of the package that a string round-trips through the binding

## 4. Resize in the core (`shape-resize`, gesture)

- [ ] 4.1 Write the failing `cargo test`s for the resize gesture: a press on each of the eight handles starts a resize after 4 pixels and not before; corners win over edges; no handles for a non-resizable kind, for two shapes, or while editing; the opposite corner or edge is the anchor; Shift keeps the ratio on a corner and does nothing on an edge; Alt resizes about the center; modifiers are read at every move; minimum 60 by 60 with no flip; exact at zoom 0.5 and 2; Escape restores and adds no step; the release records one entry or none; `TextMeasured` raises the minimum height of a resize in progress and keeps the opposite edge; see them fail
- [ ] 4.2 Add `Gesture::Resizing`, the handle hit test, the resize math, `Input::TextMeasured`, and the history entry in `board-core`; verify the tests of 4.1 pass and the existing gesture tests and fixtures are unchanged
- [ ] 4.3 Write the failing Playwright tests of `shape-resize`: all 23 scenarios, seeding a post-it with the e2e hook and driving the mouse with `helpers/gestures`; see them fail (the handles are not drawn yet)
- [ ] 4.4 Draw the handles and the resize cursors in the scene from the selection outline and the definitions (8 screen pixels at every zoom, hidden when not applicable); verify the 23 Playwright tests pass on both projects. The two scenarios that need text (`The height stops at the text`, `Narrowing makes the post-it taller` of `post-it`) wait for group 7
- [ ] 4.5 Undo/redo impact of the resize gesture: add the Playwright scenarios `A resize is one step`, and the canceled-resize scenario of `shape-resize`, to `e2e/undo-redo.spec.ts`; verify they pass

## 5. Edit mode in the core (`post-it`, entering and leaving)

- [ ] 5.1 Write the failing `cargo test`s: a double click (two presses on the same shape within 450 ms and 4 screen pixels, by event timestamps) opens a text-capable shape; two slow clicks do not; Enter opens when exactly one text-capable shape is selected and does nothing for none, two, or a kind without text; the end of a creation of a text-capable kind opens it; while editing the core ignores pointer and key inputs but keeps `Wheel`; `CommitText` normalizes the text, stores none for an empty text, grows the height to `min_height` and never shrinks it, records one `Modify` entry only if something changed, and leaves the redo stack alone when nothing changed; undo and redo give back text and height together; `Delta.editing` reports the shape; see them fail
- [ ] 5.2 Implement `Editor.editing`, the double click detection, Enter, the creation hook, `Input::CommitText`, and `Delta.editing`; regenerate the TypeScript types; verify the tests of 5.1 pass and the existing suite and fixtures are unchanged
- [ ] 5.3 Write the failing Playwright tests that need only the edit mode state, not the editor: `Entering the edit mode` scenarios `Enter does nothing with two shapes selected`, `Two slow clicks are not a double click`, `A double click on a Turf does nothing` (reading the edit state from the e2e hook), and the `shape-definitions` scenario `Only the kinds that carry text open for editing`; see them fail, then pass with group 5.2 wired to the hook (no page change)
- [ ] 5.4 Undo/redo impact of the edit mode: add the scenarios `An edit session that changes nothing is not a step`, `An edit session that changes nothing keeps the redo stack`, `Creating and typing are two steps` (the last waits for group 8) to `e2e/undo-redo.spec.ts`; verify the two first pass

## 6. Drawing text and fitting it (`post-it`, display)

- [ ] 6.1 Write the failing Vitest tests of the fit (`src/app/text/fit.test.ts`, with a fake measuring function): the largest whole size from 8 to 72 that fits, 72 for no text, 8 when nothing fits, the needed height at 8, monotonic in the box size, the cache key; see them fail
- [ ] 6.2 Implement the fit with a measuring element of the page (design D5) behind a small interface, with the structure-to-HTML function shared by the display and the editor; verify the Vitest tests pass
- [ ] 6.3 Write the failing Playwright tests of `post-it` for fitting and display that do not need typing: `An empty post-it uses the largest size`, `The font size does not depend on the zoom`, `The font size is not in the document`, `A long word breaks at the edge`, `A larger box gives a larger font` (seeded text, resize by handle), `Formatting is kept after leaving the edit mode` and `A press on the text selects the post-it` (seeded formatted text), `The text is drawn where the document says` and `Text is drawn after an open` of `board-core`; see them fail
- [ ] 6.4 Draw the text in a `foreignObject` in the scene from the structure returned by `read_text`, set `data-fontsize`, and wire `TextMeasured` to the gateway for a resize of a text shape (two calls in the same task); verify the tests of 6.3 and the two text scenarios deferred in group 4 (`The height stops at the text`, `Narrowing makes the post-it taller`, `The smallest empty post-it`) pass on both projects
- [ ] 6.5 Measure the fluidity of a resize of a text shape with the existing fluidity test pattern and verify the p95 per move stays within the 8 ms limit; record the numbers for 0013

## 7. The editor (`post-it`, `rich-text`: editing)

- [ ] 7.1 Write the failing Vitest tests of the converter (`src/app/text/convert.test.ts`): structure to ProseMirror JSON and back is the identity for every block, mark and alignment, nested lists are refused by the schema, a link keeps its address; see them fail, then implement `convert.ts` and verify they pass
- [ ] 7.2 Write the failing Playwright tests of the edit mode with typing: all of `A created post-it opens for editing` (3), `Entering the edit mode` (the other 4), `Leaving the edit mode` (4), `While editing, the keyboard and the pointer belong to the text` (4), `The text is fitted to the post-it` (the three scenarios that type), `A post-it grows in height when its text does not fit` (4) and `Line breaks do not move when leaving the edit mode`; see them fail
- [ ] 7.3 Implement the editor overlay (design D6): TipTap with the reduced extension set, the `div` placed from the camera with `transform: scale(zoom)`, focus given in the task that mounts it, caret at the end, commit on Escape and on a press outside (capture listener), `CommitText` with the normalized text and the measured `min_height`, and the keyboard routing of D7 in the gateway; verify the tests of 7.2 pass on both projects, running each of the typing scenarios 5 times to check for the flakiness recorded in 0008
- [ ] 7.4 Show the growth live while a session is open (drawn height `max(stored h, needed)`) and store it at commit; verify `The growth is shown while typing` and `Undo gives back the text and the height` pass
- [ ] 7.5 Add the manual IME check to the notes of 0013 (composition and dead keys in the overlay on macOS), since Playwright cannot drive an IME; record the result when the owner tries it

## 8. Formatting, toolbar and links (`rich-text`)

- [ ] 8.1 Write the failing Playwright tests of `Text is stored as one string` (the 7 scenarios that type or seed through the UI) and of `Formatting commands and their shortcuts` (13); see them fail
- [ ] 8.2 Configure the extensions: bold, italic, underline, headings 1 to 3, flat bullet list, text align that follows Enter, the accelerator shortcuts of the spec, block input rules only, Shift+Enter as Enter; verify the tests of 8.1 pass on both projects
- [ ] 8.3 Write the failing Playwright tests of `A formatting toolbar while editing` (11); see them fail
- [ ] 8.4 Implement the toolbar (React, shown while a post-it is open, anchored above or below the post-it in screen pixels, clamped to the board, following the camera, pressing a button keeps focus and selection, stored marks and paragraph blocks with a collapsed caret, link disabled without a selection, pressed state from the selection or caret), with labels from the dictionaries; verify the tests of 8.3 pass on both projects
- [ ] 8.5 Add `openExternal(url)` to `HostAdapter` and its web implementation (`window.open` with `noopener,noreferrer`); write the failing Playwright tests of `Links` (9: the opening is read from the popup event of the page) and the Vitest test of the adapter; see them fail
- [ ] 8.6 Implement the link field of the toolbar (scheme check, `https://` completion, empty removes, Escape closes only the field), the accelerator-press opening and the link color; verify the 9 tests pass on both projects
- [ ] 8.7 Undo/redo impact of editing: add the remaining scenarios of `Editing text and resizing are undo steps` (the nine not yet written) to `e2e/undo-redo.spec.ts`; verify they pass, in particular that the editor's undo does not reach the document history

## 9. Language (`i18n`)

- [ ] 9.1 Write the failing Vitest and Playwright tests: `fr` has exactly the keys of `en` for the new strings (toolbar buttons, tooltips, link field, `kind.postIt`), the 5 scenarios of `The text controls are translated`; see them fail
- [ ] 9.2 Add the strings to `src/i18n/en.ts` and `fr.ts`, and make the toolbar and the link field read them; verify the tests pass and that switching the language with a post-it open keeps the edit

## 10. File and replay (`document-file`, `board-core`)

- [ ] 10.1 Write the failing `cargo test`s in `board-file` and `board-wasm` (a shape with text round-trips, exact bytes of two saves are equal, no `text` field for none, no font size anywhere, a document without text opens) and the 6 Playwright scenarios of `The text of a shape travels in the file`, using `e2e/helpers/files.ts`; see them fail where the behavior is missing
- [ ] 10.2 Fix whatever the tests of 10.1 show missing in the codec or the glue; verify they pass, including `Saving a text is repeatable`
- [ ] 10.3 Record the fixture `post-it-text` (create, `CommitText`, resize with `TextMeasured`, undo, redo) with `UPDATE_FIXTURES=1 npx playwright test e2e/replay-fixtures.spec.ts --project=chromium -g "post-it"`, commit it, and write the 2 scenarios of `Text edits and resizes replay identically`; verify the fixture replays bit for bit with `cargo test` (no browser, no fonts) and in both browsers
- [ ] 10.4 Run the whole suite on both projects (`npm run test:e2e`, `npm run test:core`, `npm run test:unit`, `npm run lint`, `npm run lint:rust`, `npm run typecheck`) and verify all pass with the fixtures of `foundations` unchanged

## 11. Records and closing

- [ ] 11.1 Write `docs/decisions/0013-rich-text-and-edit-mode.md`: the format with its README (grammar, escapes, canonical form, totality), edit mode in the core, measure as data, the fit in the view, the editor overlay, resize, the probe results of group 1, the measures (bundle, WASM, fluidity), the manual IME check, and the choices to confirm (`++`, `*`, the order of marks, flat bullets, clamp instead of flip, toolbar on selection only); mark it Proposed until the owner gives the go
- [ ] 11.2 Update `docs/prd.md` (sequencing), `docs/open-questions.md` (answered: post-it below the minimum size, start-up select-all; new: shrinking back, resize of the other kinds, rotation, colors), `docs/research/tldraw-ergonomics.md` (mark §4 and §6 entries as specified, with the decisions of ours), `docs/decisions/README.md` (index) and `AGENTS.md` if the layout changed; verify by reading them that no statement contradicts the specs
- [ ] 11.3 Ask the owner to try the app (`npm run dev`) on the points of decision 0013, record the answers, and only then open the pull request (`gh pr create`, CI green, documentation-only rules of decision 0009 do not apply here); verify CI passes before merging
