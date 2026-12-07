# Tasks

Strict TDD (AGENTS.md, Workflow; `.agents/skills/opencode-batch/scripts/tdd-protocol.md`): each "Write the failing test" task is committed alone with its `Red:` line after it was seen failing for the right reason (an assertion, a panic of a `todo!()` stub, or a timeout on a missing element; never a compile error of the test itself). The server tests below drive the server through its socket, so they compile against `main` as it is and need no stub. Only the inline unit tests of a new function of `view.rs` need one: the test commit then adds that function's signature with a body `todo!()`, declared with a `Stub:` line, and an `Inline:` line for the inline tests; nothing else of `src/` goes in a test commit (no field, no parameter, no helper of the implementation). Each "Implement" task is committed alone with its `Green:` line. Test names are `<Requirement> › <Scenario>` exactly as in the delta spec; a Rust integration test is the snake-case form with the exact name in its doc comment, as in `crates/board-server/tests/facilitation.rs`.

Security-sensitive: every THEN of the server scenarios is checked on the frames the guest's socket receives (a substring search of the raw text frames for the hidden ids and texts, plus the structure of the welcome or the patch), never on a function's return only. The requirement is "A lent slide page holds only what the slide shows" (R below).

Server test command (C below): `bash scripts/cargo.sh test -p board-server --test facilitation <test fn name>`. The fixtures each scenario names (a turned Post-it, connectors, groups, images, a renamed page) are built by test helpers in `crates/board-server/tests/` (`facilitation.rs` or `common/`), added in the test commit that first uses them: test code only.

A test that passes the first time it runs is committed only with the justification the protocol asks for (`Red: n/a (regression guard: <the earlier Green that built it and why this test still pins the property on the wire>)`); the tasks below name where this is expected. A Green never builds more than its Red demands: when a later test is expected to pass at once, it is because the design makes one mechanism cover it, said in the task.

The apply runs in two parts. **Server part**: sections 0 to 5, ending at the stop point 5.3. **Page part**: sections 6 and 7, started only after the coordinator reviewed the server diff and replayed its Red commands.

# Server part

## 0. The scenario through the page, first

- [x] 0.1 Write the failing test `A lent slide page holds only what the slide shows › A follower receives nothing of the slide page outside the slide` in `e2e/facilitation.spec.ts` (frames received recorded as in "A led guest never sees the names of the other pages"; the Post-its' texts typed with the helpers of the existing specs). Command: `TTUFX_PORT=5191 TTUFX_SERVER_PORT=7181 TTUFX_SERVED_PORT=7183 npx playwright test e2e/facilitation.spec.ts --project=chromium -g "outside the slide"`. Expected failure: the assertion that no received frame holds "Secret plan" or "Outside note" (the slide "B" and "Inside note" are drawn already). It is run again, green, at 6.1.

## 1. The masked welcome

- [x] 1.1 Write the failing test `R › The server sends the lent page without its name` (C). Fixture: "p2" renamed "Secret plan". Expected failure: the welcome's page "p2" is named "Secret plan" (assertion), and the raw frames hold "Secret plan".
- [x] 1.2 Implement it: `view_document` takes the lent page and frame (`Room::welcome` passes them for a participant whose `slide` is not one of its link's pages, design D5) and empties the lent page's name. Verify: C green, then `bash scripts/cargo.sh test -p board-server` green.
- [x] 1.3 Write the failing test `R › The server sends only the shapes that reach the frame` (C), with the five Post-its of the scenario ("turned" carries an `angle`; the Post-it is a rotatable kind), and, in the same test commit (`Stub:` `fn mask(...) -> Page { todo!() }` in `view.rs`, `Inline:`), the inline unit tests of the box rule: touching edge outside, zero-height line inside, turned box of a rotatable kind, angle ignored on a kind that is not rotatable (a frame), frame always kept, absent frame keeps no shape. Expected failure: the integration test on the welcome holding "out" and "edge" (assertion); the inline tests on the `todo!()` panic.
- [x] 1.4 Implement it: `mask` of design D1 (boxes, turned boxes from the `rotatable` flag of `board_model::definitions`, the frame always kept, an absent frame keeps no shape), applied by `view_document` to the lent page, the sequence and the assets filtered after the mask. No `board-core` (design D7). Verify: C green, `bash scripts/cargo.sh test -p board-server` green (the earlier facilitation tests included: the `workshop` Post-it "s2" lies inside "f2").
- [x] 1.5 Write the failing test `R › A connector to a hidden shape reaches the follower with a free end` (C). Expected failure: "c1"'s end still names "out" (the raw frames hold the id "out").
- [x] 1.6 Implement it: a sent shape's connector ends attached to an unsent shape lose `shape` and `anchor`, and a `parent` naming an unsent shape is removed (design D1); an inline unit test of the `parent` case is written and seen failing first in its own `test` commit (`Inline:`) if 1.5 does not cover it. Verify: C green.
- [x] 1.7 Write the failing test `R › A group is sent only with a sent member` (C). Expected failure: the welcome holds the group "g2" (assertion).
- [x] 1.8 Implement it: the masked page keeps the groups of sent shapes and their ancestors only (design D1). Verify: C green.
- [x] 1.9 Write the test `R › The image of a hidden shape is never named to the follower` (C), images seeded with assets "a-in" and "a-out" as in `tests/media.rs`. Expected: passes at once, because 1.4 filters the assets after the mask (design D1): regression guard, justified so. If it fails, it fails on "a-out" named in the welcome's assets and 1.10 applies.
- [x] 1.10 Implement it, only if 1.9 failed: the assets filtered from the masked view (design D1). Verify: C green. Not needed: 1.9 passed at once (online images are named by their shape's `asset`; the welcome's list of assets is pinned by the inline test `view_document_masks_the_lent_page_and_its_assets`).
- [x] 1.11 Write the test `R › A follower who joins during the presentation receives the masked page` (C). Expected: passes at once, because the join sends `Room::welcome` (1.2, 1.4): regression guard, justified so; if it fails, implement the join path in its own Green.
- [x] 1.12 Write the test `R › A participant who shares the slide page receives it whole` (C), the guest link sharing "p1" and "p2". Expected: passes at once if design D5 was followed (regression guard, justified so); it is committed before section 2 so that the patch path is guarded too.

## 2. Patches on a lent page

- [x] 2.1 Write the failing test `R › The edit of a hidden shape reaches no follower` (C): one owner patch that moves "out" outside "f2", writes the text "Hidden" in it and renames "p2" "Secret plan"; read the guest's numbered patch of the same `seq`. Expected failure: its operations name "out" and hold "Hidden" and "Secret plan" (assertion on the raw frame).
- [x] 2.2 Implement it, the minimum: in `Room::broadcast`, for a participant with a lent page, the operations on that page are kept only when they name a shape (or a group) of `mask(page after, frame)`, and a `PageRename` of it is dropped. Verify: C green, `bash scripts/cargo.sh test -p board-server` green.
- [x] 2.3 Write the failing test `R › A shape moved out of the slide leaves the follower's board` (C). Expected failure: the guest's patch holds no `delete` of "in" (the filter of 2.2 drops the `put` of "in" now outside; assertion).
- [x] 2.4 Implement it: `Participant.masked: Option<Page>` set wherever a welcome is sent (design D2: join, `refuse`, `set_link_pages`, `send_slide`) and the operations on the lent page replaced by `diff(masked, mask(page after, frame))` (design D2: `delete`, `put` at its index among the sent shapes), then `masked` updated. Verify: C green, `bash scripts/cargo.sh test -p board-server` green (every existing view and facilitation test).
- [x] 2.5 Write the test `R › A shape moved into the slide reaches the follower` (C). Expected: passes at once, because the diff of 2.4 puts every shape of the new mask absent from the old one: regression guard, justified so.
- [x] 2.6 Write the test `R › Moving the presented frame cuts the page again` (C). Expected: passes at once for the same reason (the diff compares whole masks, not the shapes the patch names): regression guard, justified so. If either 2.5 or 2.6 fails, its Green follows it at once.
- [x] 2.7 Write the failing inline unit tests of `diff` in `view.rs` (`Inline:`) for what 2.4 did not build: `order` (indices among the sent shapes), `group` / `ungroup`, `pageBackground`, and a kept shape whose masked form changed (a connector end attached again when its shape enters the slide, a `parent` given back). Expected failure: the missing operations (assertions). Then 2.8.
- [x] 2.8 Implement them: the rest of the diff of design D2. Verify: `bash scripts/cargo.sh test -p board-server view::` and C green.
- [x] 2.9 Write the failing test `R › Undoing the deletion of the lent page sends it masked` (C). Expected failure: the `pageCreate` of "p2" the guest receives holds "Secret plan" and "out" (assertion on the raw frame).
- [x] 2.10 Implement it: a `PageCreate` of the lent page is replaced by the `PageCreate` of its mask, a `PageDelete` of it sets the empty mask (design D2). Verify: C green.
- [x] 2.11 Write the failing test `R › A change of the sequence names no hidden frame to a follower` (C), the frame "f3" added to "p2" outside "f2" by the fixture. Expected failure: the guest's `slides` operation names "f3" (assertion).
- [x] 2.12 Implement it: for a follower with a lent page, the `Slides` operation is filtered against its shared pages' shapes and the new mask (design D2). Verify: C green, `bash scripts/cargo.sh test -p board-server` green.

## 3. A change of slide on the same page

- [ ] 3.1 Write the failing test `R › The next slide on the same page cuts the page again` (C). Expected failure: the guest receives the message `slide` "f3" with no new welcome before it (assertion, after the wait for messages of the test helpers).
- [ ] 3.2 Implement it: `facilitation::lend` counts a participant whose lent page stays while the frame changes as changed, so `send_slide` sends it a masked welcome first and resets its `masked` (design D3). Verify: C green, then the whole `bash scripts/cargo.sh test -p board-server` green.

## 4. The list of participants

- [ ] 4.1 Write the failing test `R › The list of participants names no hidden shape to a follower` (C). Expected failure: the guest's `peers` entry of the owner holds "in" and "out" (assertion; the owner's list is checked to hold both).
- [ ] 4.2 Implement it: `presence::peers_for` filters the holds on the seer's lent page to its `masked` shapes (design D4). Verify: C green, `bash scripts/cargo.sh test -p board-server --test presence` green.

## 5. Server gate and stop point

- [ ] 5.1 Run `npm run lint:rust`, `npm run test:core` (the layering test `crates/board-core/tests/layering.rs` included: `board-server` still depends on no `board-core`): all green.
- [ ] 5.2 Write the decision record `docs/decisions/NNNN-slide-page-masking.md` (next free number) with the rule of design D1, the diff of D2 (with `PageCreate` and `Slides`) and the accepted risk of D6 (images never named, `/media/{id}` unchanged, keyless reads accepted on 2026-12-03 in `online-images`), and its row in `docs/decisions/README.md` (the archived `facilitation` design is not edited). Verify: `npm run lint` passes.
- [ ] 5.3 STOP POINT, end of the server part: stop the apply here and report (commit table: hash, Red command, how it failed, Green hash). The coordinator reviews the server diff closely, replays every Red command (`red-check.sh`) and checks the history (`tdd-check.sh`) before the page part starts. The e2e test of 0.1 may already pass at this point; it is not run as the gate of this part.

# Page part

## 6. Through the page (e2e), green

- [ ] 6.1 Run the e2e test of 0.1 (same command): green. The follower's page accepts a page with an empty name and draws the slide "B" with "Inside note"; if it fails on the empty name, a Red/Green pair in `src/` fixes it, with a Vitest test first (and the page's network stays in `src/app/collab/`, `src/layering.test.ts`).
- [ ] 6.2 No new user gesture, so no undo task; run the whole `e2e/facilitation.spec.ts` and `e2e/presentation.spec.ts` with the ports of 0.1 (the existing undo scenarios included), then the full `npm run test:e2e` before the apply ends: all green.

## 7. Gate

- [ ] 7.1 Run `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core`, `npm run test:unit`: all green.
