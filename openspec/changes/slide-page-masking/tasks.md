# Tasks

Strict TDD (AGENTS.md, Workflow; `.agents/skills/opencode-batch/scripts/tdd-protocol.md`): each "Write the failing test" task is committed alone with its `Red:` line after it was seen failing for the right reason (an assertion, a panic of a `todo!()` stub, or a timeout on a missing element; never a compile error of the test itself). When Rust needs a symbol, the test commit adds only the empty minimum the protocol allows (a body `todo!()`, declared with a `Stub:` line); struct fields and parameters are not behavior and may come with the Red. Inline unit tests in `crates/board-server/src/*.rs` need an `Inline:` line. Each "Implement" task is committed alone with its `Green:` line. Test names are `<Requirement> › <Scenario>` exactly as in the delta spec; a Rust integration test is the snake-case form with the exact name in its doc comment, as in `crates/board-server/tests/facilitation.rs`.

Security-sensitive: every THEN of the server scenarios is checked on the frames the guest's socket receives (a substring search of the raw text frames for the hidden ids and texts, plus the structure of the welcome or the patch), never on a function's return only. The requirement is "A lent slide page holds only what the slide shows" (R below).

Server test command (C below): `bash scripts/cargo.sh test -p board-server --test facilitation <test fn name>`. The fixtures of `tests/facilitation.rs` (`workshop`) gain the shapes each scenario names, through an owner patch or the seeded document, in the test commit.

A test that passes the first time it runs is committed only with the justification the protocol asks for (a regression guard of behavior an earlier Green already built); the tasks below say where this is expected.

## 0. The scenario through the page, first

- [ ] 0.1 Write the failing test `A lent slide page holds only what the slide shows › A follower receives nothing of the slide page outside the slide` in `e2e/facilitation.spec.ts` (frames received recorded as in "A led guest never sees the names of the other pages"; the Post-its' texts typed with the helpers of the existing specs). Command: `TTUFX_PORT=5191 TTUFX_SERVER_PORT=7181 TTUFX_SERVED_PORT=7183 npx playwright test e2e/facilitation.spec.ts --project=chromium -g "outside the slide"`. Expected failure: the assertion that no received frame holds "Secret plan" or "Outside note" (the slide "B" and "Inside note" are drawn already). It turns green at 5.1.

## 1. The masked welcome

- [ ] 1.1 Write the failing test `R › The server sends the lent page without its name` (C). Fixture: "p2" renamed "Secret plan". Expected failure: the welcome's page "p2" is named "Secret plan" (assertion), and the raw frames hold "Secret plan".
- [ ] 1.2 Implement it: `view_document` takes the lent page and frame (`Room::welcome` passes them for a participant whose `slide` is not one of its link's pages, design D5) and empties the lent page's name. Verify: C green, then `bash scripts/cargo.sh test -p board-server` green.
- [ ] 1.3 Write the failing test `R › The server sends only the shapes that reach the frame` (C), with the five Post-its of the scenario ("turned" carries an `angle`), and the inline unit tests of the box rule in `view.rs` (`Inline:`): touching edge outside, zero-height line inside, turned box. Expected failure: the welcome holds "out" and "edge" (assertion).
- [ ] 1.4 Implement it: `mask` of design D1 (boxes, turned boxes, the frame always kept, an absent frame keeps no shape), applied by `view_document` to the lent page. Verify: C green, `bash scripts/cargo.sh test -p board-server` green.
- [ ] 1.5 Write the failing test `R › A connector to a hidden shape reaches the follower with a free end` (C). Expected failure: "c1"'s end still names "out" (the raw frames hold the id "out").
- [ ] 1.6 Implement it: a sent shape's connector ends attached to an unsent shape lose `shape` and `anchor`, and a `parent` naming an unsent shape is removed (design D1). Verify: C green.
- [ ] 1.7 Write the failing test `R › A group is sent only with a sent member` (C). Expected failure: the welcome holds the group "g2" (assertion).
- [ ] 1.8 Implement it: the masked page keeps the groups of sent shapes and their ancestors only (design D1). Verify: C green.
- [ ] 1.9 Write the test `R › The image of a hidden shape is never named to the follower` (C), images seeded with assets "a-in" and "a-out" as in `tests/media.rs`. Expected: it may pass at once, since the assets are filtered after the mask (1.4); if so, commit it as a regression guard with that justification; else it fails on "a-out" named in the welcome's assets, and 1.10 applies.
- [ ] 1.10 Implement it, only if 1.9 failed: the assets filtered from the masked view (design D1). Verify: C green.
- [ ] 1.11 Write the test `R › A follower who joins during the presentation receives the masked page` (C). Expected: passes at once through `Room::welcome` (1.2, 1.4): commit as a regression guard with that justification; if it fails, implement the join path in its own Green.
- [ ] 1.12 Write the test `R › A participant who shares the slide page receives it whole` (C), the guest link sharing "p1" and "p2". Expected: passes at once if design D5 was followed (regression guard, justified); it must be run and committed before section 2 so that the patch path is guarded too.

## 2. Patches on a lent page

- [ ] 2.1 Add the field `Participant.masked: Option<Page>` (set by `Room::welcome` from the mask, cleared when no page is lent) with the Red of 2.2 (a field, not behavior). Verify: `bash scripts/cargo.sh build -p board-server`.
- [ ] 2.2 Write the failing test `R › The edit of a hidden shape reaches no follower` (C): one owner patch that moves "out" outside "f2", writes the text "Hidden" in it and renames "p2" "Secret plan"; read the guest's numbered patch of the same `seq`. Expected failure: its operations name "out" and hold "Hidden" and "Secret plan" (assertion on the raw frame).
- [ ] 2.3 Implement it: in `Room::broadcast`, for a participant with a lent page, the operations on that page are replaced by `diff(masked, mask(page after, frame))` (design D2), and `masked` is updated; the other pages go through `view_patch` as before. Verify: C green, `bash scripts/cargo.sh test -p board-server` green (every existing view and facilitation test).
- [ ] 2.4 Write the test `R › A shape moved into the slide reaches the follower` (C). Expected: passes at once if 2.3 built the whole diff of design D2 (justify as a regression guard); else it fails on no `put` of "out", and 2.5 adds the missing `put`.
- [ ] 2.5 Implement it, only if 2.4 failed. Verify: C green.
- [ ] 2.6 Write the failing test `R › A shape moved out of the slide leaves the follower's board` (C). Expected failure: the guest gets a `put` of "in" at (1000, 1000) or nothing, not a `delete` (assertion), unless 2.3 already built it (then justify as a regression guard).
- [ ] 2.7 Implement it, only if 2.6 failed: the `delete` of the diff. Verify: C green.
- [ ] 2.8 Write the test `R › Moving the presented frame cuts the page again` (C). Expected: fails on the missing `put` of "out" (a shape the patch does not name) unless 2.3 built the full diff; same rule as 2.4.
- [ ] 2.9 Implement it, only if 2.8 failed. Verify: C green.
- [ ] 2.10 Add inline unit tests of `diff` in `view.rs` for `order` (indices among sent shapes), `group`/`ungroup` and `pageBackground` (`Inline:`), each Red before its Green if the behavior is missing. Verify: `bash scripts/cargo.sh test -p board-server view::`.

## 3. A change of slide on the same page

- [ ] 3.1 Write the failing test `R › The next slide on the same page cuts the page again` (C). Expected failure: the guest receives the message `slide` "f3" with no new welcome before it (timeout on the welcome, assertion).
- [ ] 3.2 Implement it: `facilitation::lend` counts a participant whose lent page stays while the frame changes as changed, so `send_slide` sends it a masked welcome first (design D3). Verify: C green, then the whole `bash scripts/cargo.sh test -p board-server` green.

## 4. The list of participants

- [ ] 4.1 Write the failing test `R › The list of participants names no hidden shape to a follower` (C). Expected failure: the guest's `peers` entry of the owner holds "in" and "out" (assertion; the owner's list is checked to hold both).
- [ ] 4.2 Implement it: `presence::peers_for` filters the holds on the seer's lent page to its `masked` shapes (design D4). Verify: C green, `bash scripts/cargo.sh test -p board-server --test presence` green.

## 5. Through the page (e2e), green

- [ ] 5.1 After section 4, run the e2e test of 0.1 (same command): green. The follower's page accepts a page with an empty name and draws the slide "B" with "Inside note"; if it fails on the empty name, a Red/Green pair in `src/` fixes it, with a Vitest test first.
- [ ] 5.2 No new user gesture, so no undo task; run the whole `e2e/facilitation.spec.ts` and `e2e/presentation.spec.ts` with the ports of 0.1 (the existing undo scenarios included), then the full `npm run test:e2e` before the apply ends: all green.

## 6. Gate and documentation

- [ ] 6.1 Run `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core`, `npm run test:unit`: all green.
- [ ] 6.2 Write the decision record `docs/decisions/NNNN-slide-page-masking.md` (next free number) with the rule of design D1, the diff of D2 and the reading of D6 (images never named, `/media/{id}` unchanged), and its row in `docs/decisions/README.md` (the archived `facilitation` design is not edited). Verify: `npm run lint` and the guard check pass.
