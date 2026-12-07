# Tasks

Strict TDD (AGENTS.md, Workflow; `.agents/skills/opencode-batch/scripts/tdd-protocol.md`): each "Write the failing test" task is committed alone with its `Red:` line after it was seen failing for the right reason (an assertion, a panic of a `todo!()` stub, or a timeout on a missing element; never a compile error of the test itself). When Rust or the module resolution needs a symbol, the test commit adds only the empty minimum the protocol allows: a Rust body or match arm `todo!()`, or a TypeScript function that throws `new Error('not implemented')`, declared with a `Stub:` line; never a stub that returns a neutral value. Type declarations, enum variants and struct fields are not behavior and may come with the Red; Rust tests inline in `facilitation.rs` need an `Inline:` line. Each "Implement" task is committed alone with its `Green:` line. Test names are `<Requirement> › <Scenario>` exactly as in the delta specs. Test levels: design D7.

Two parts: **Part A, the server (sections 1 to 5)** ends on the stop point 5.2, a coherent commit where the server leads, shares, lends slide pages and checks every message, with every existing suite green; **Part B, the page (sections 6 to 13)** and the documentation (14) follow. The coordinator plans two apply runs, one per part. A run that reaches neither stop point by its end stops at the last Green commit and reports where it is.

A test that passes the first time it runs is committed only with the justification the protocol asks for in its body (a regression guard of behavior an earlier Green already built); the tasks below say where this is expected.

# Part A: the server

## 1. Wire types and state (first, so that every later Red fails on an assertion)

- [ ] 1.1 Add the incoming variants `Lead { on }`, `Goto { page }`, `Present { frame: Option<String> }` to `protocol::Incoming`, the fields `Room.leader`, `Room.presenting` and `Participant.slide` (types only, initialised empty), the module `facilitation.rs` with `lead`, `goto`, `present` and `left` whose bodies are `todo!()`, and the dispatch arms in `lib.rs::receive` that call them. This typing step is committed with the Red of 2.1 (`Stub:` line); no implementation commit of its own. Verify: `cargo build -p board-server` compiles.

## 2. Leading on the server

- [ ] 2.1 Write the failing tests `An owner leads the workshop › The server names the facilitator in the list of participants` and `The server checks every facilitation message › A guest cannot lead` in `crates/board-server/tests/facilitation.rs` (helpers of `tests/common`, a guest link through the helpers of `tests/links.rs`; a `lead` flag read from the `peers` entries). Run `cargo test -p board-server --test facilitation lead`; expected failure: the panic `not yet implemented` of `facilitation::lead`.
- [ ] 2.2 Implement it: `facilitation::lead` (owner only, takeover, design D2), the `lead` flag in `presence::peers_for`, `peers` to everyone when the leader changed, `is_presence` answers true for `lead`, `goto` and `present` (design D3). Run the same command; then `cargo test -p board-server` stays green.
- [ ] 2.3 Write the failing inline unit tests of `facilitation::lead` and `facilitation::left` in `crates/board-server/src/facilitation.rs` (`Inline:` line): a second owner takes over; the leader leaving clears `leader`; a reader is ignored. Run `cargo test -p board-server --lib facilitation`; expected failure: the panic of `left`.
- [ ] 2.4 Implement it: `left` for the leader, called at the end of `participate` and by every close (`revoke`, `close_owner`, `close_unshared`, `close_all`), `peers` sent when it changed.

## 3. Following and sharing on the server

- [ ] 3.1 Write the failing tests `The facilitator's page becomes shared with the participants present › The server adds the page to the links of the connected participants only` and `› The reader link gains the page when a reader is connected` and `› Following never unshares a page` in `tests/facilitation.rs` (the stored links read through the store; the order welcome-then-`goto` checked on the guest's frames). Run `cargo test -p board-server --test facilitation shares`; expected failure: the panic of `facilitation::goto`.
- [ ] 3.2 Implement it: `facilitation::goto` (design D2), the link write outside the lock with the page added (`store.links`, `store.set_link` in `spawn_blocking`), `Room::set_link_pages`, then `goto` to every other participant; never a page removed.
- [ ] 3.3 Write the failing tests `The server checks every facilitation message › A goto of a participant who does not lead is dropped`, `› A goto to an unknown page is dropped` and `› Facilitation messages take a token of the rate` (a server whose `max_messages_per_second` is 5). Run `cargo test -p board-server --test facilitation goto`; expected failure: the `goto` of a non-leader or to an unknown page is relayed and shares the page (if 3.2 already checks the leader and the page, these pass at once: commit them as guards and say so in the body; the rate test fails if a bucket refusal of `goto` answers `rate-limited` with the board).
- [ ] 3.4 Implement what 3.3 left failing: the leader and page checks of `goto`, the silent bucket refusal (design D3).

## 4. The followed presentation on the server

- [ ] 4.1 Write the failing test `The slides of a presentation do not share their pages › The server lends the slide page for the presentation only` in `tests/facilitation.rs` (the guest's frames: a welcome holding "p2" whose `slide` field names "f2", the message `slide` with `n` and `total`, then `slide` null and a welcome without "p2"; the stored link). Run `cargo test -p board-server --test facilitation lends`; expected failure: the panic of `facilitation::present`.
- [ ] 4.2 Implement it: `facilitation::present` (design D2), `Participant::view()` with the lent page, the welcome's `slide` field (design D1), the new welcomes then `slide` to everyone but the presenter.
- [ ] 4.3 Write the failing tests `The slides of a presentation do not share their pages › A guest cannot write on a lent slide page` and `› A goto during a presentation shares nothing`. Run `cargo test -p board-server --test facilitation slide_page`; expected failure: the guest's patch on "p2" is numbered (if `rights::allowed` already reads the role's pages only, it passes at once: commit it as a guard and say so), and the `goto` during the presentation adds "p2" to the link.
- [ ] 4.4 Implement it: `goto` ignored while a presentation runs; `rights::allowed` kept on the role's pages, not the view.
- [ ] 4.5 Write the failing tests `The presentation of an owner is followed by every participant › A second owner cannot start another presentation`, `The server checks every facilitation message › A guest cannot present` and `› A present of an unknown frame is dropped`. Run `cargo test -p board-server --test facilitation present`; expected failure: the second owner's, the guest's or the unknown frame's `slide` is relayed.
- [ ] 4.6 Implement it: the role, presenter and frame checks of `present`.
- [ ] 4.7 Write the failing inline unit tests of `facilitation::left` for the presenter (the presentation ends, the lent pages are cleared, the ids to welcome are given) and an integration test in `tests/facilitation.rs` where a guest joins during a presentation (its welcome holds the slide page and the `slide` field). Run `cargo test -p board-server facilitation`; expected failure: the presentation still runs after the presenter left, the joiner's welcome has no `slide`.
- [ ] 4.8 Implement it: `left` ends the presentation, the join sets the joiner's lent page before its welcome.

## 5. Refactor and the stop point of Part A

- [ ] 5.1 Refactor: if `lib.rs::receive` grew past one screen, move the facilitation branch to a function of `facilitation.rs` that returns what to send and what links to write; the tests above stay green.
- [ ] 5.2 Stop point of Part A (no code): run `npm run lint:rust`, `npm run test:core`, `npm run test:unit`, and `npx playwright test e2e/live-sync.spec.ts e2e/online-client.spec.ts e2e/guest-links.spec.ts e2e/presence.spec.ts e2e/owner-auth.spec.ts --project=chromium`; all green (an old page ignores `goto`, `slide` and the `lead` flag). Tick sections 1 to 5 in this file (`docs:` commit) and report the stop.

# Part B: the page

## 6. Wire types of the page

- [ ] 6.1 Add to `src/app/collab/protocol.ts` the messages `lead`, `goto`, `present` (page → server), `goto`, `slide` and the welcome's `slide` field (server → page), and `lead?: boolean` to `Peer` (types only). Committed with the Red of 7.1 (no `Stub:` needed for types).

## 7. The page model

- [ ] 7.1 Write the failing Vitest tests of `src/app/collab/facilitation.ts` in `src/app/collab/facilitation.test.ts`: `leaderOf` (the other's entry with `lead`, named by `displayName`; none when self leads or nobody does), `selfLeads`, `slideOf` (a `slide` message and a welcome's field; null), `shouldGoto` (leading and not presenting and a page change only). The test commit adds the module with functions that throw `new Error('not implemented')` (`Stub:` line). Run `npm run test:unit -- src/app/collab/facilitation.test.ts`; expected failure: the thrown 'not implemented'.
- [ ] 7.2 Implement it.

## 8. The client

- [ ] 8.1 Write the failing Vitest tests in `src/app/collab/client.test.ts` (its fake socket and gateway): `lead(true)` sends `lead` then `goto` of the current page; a page change while leading sends one `goto`, none while presenting nor when not leading; a received `goto` switches the gateway to a page it holds and ignores one it does not; a guest's `lead` and `present` send nothing; `onFacilitation` gives the leader from `peers` and the slide from `slide` and from a welcome; a welcome without `slide` clears a followed slide. The test commit adds `lead`, `present` and `onFacilitation` throwing `new Error('not implemented')` (`Stub:` line). Run `npm run test:unit -- src/app/collab/client.test.ts`; expected failure: the thrown 'not implemented' and missing frames.
- [ ] 8.2 Implement it (design D4).

## 9. Leading and following in the page

- [ ] 9.1 Write the failing Playwright tests `An owner leads the workshop › An owner turns leading on`, `› A guest has no Lead button`, `› A second owner takes the lead over` and `› The leading ends when the facilitator leaves` in `e2e/facilitation.spec.ts` (signed-in server of `e2e/helpers/auth.ts`, owners named through the account menu, guests by link). The test commit adds no component (a component that renders nothing would be a neutral stub): the tests look the button up by its role and name. Run `npx playwright test e2e/facilitation.spec.ts --project=chromium -g "leads the workshop"`; expected failure: a timeout on the missing button "Lead the workshop".
- [ ] 9.2 Implement it: `LeadButton`, `FollowStatus` (design D6), wired in `BoardPage.tsx` from `client.onFacilitation`, their i18n keys in `src/i18n/` (en and fr).
- [ ] 9.3 Write the failing Playwright tests `Every participant follows the facilitator's page › The participants are taken to the facilitator's page`, `› Starting to lead takes the participants along`, `› Another owner follows too` and `› A participant who is not led stays on its page`. Run `npx playwright test e2e/facilitation.spec.ts --project=chromium -g "follows the facilitator"`; expected failure: Bob's page control still shows "Today" (the last one passes at once: commit it as a guard and say so).
- [ ] 9.4 Implement it: the client's `goto` wired to the gateway's page changes in `BoardPage.tsx` if 8.2 did not already cover it end to end.
- [ ] 9.5 Write the failing Playwright tests `The facilitator's page becomes shared with the participants present › A guest is led to a page that was not shared`, `› The shared page stays shared after the workshop`, `A page the facilitator leads to joins the page list of a guest › The led page takes its place in the guest's page list` and `› Page Down reaches the led page`. Run `npx playwright test e2e/facilitation.spec.ts --project=chromium -g "shared|page list"`; expected failure: Bob's page control does not show "Target" (if 9.4 already makes them pass, commit them as guards and say so).
- [ ] 9.6 Implement what 9.5 left failing.
- [ ] 9.7 Write the failing Playwright tests `A guest moves freely between its shared pages outside a presentation › A led guest goes back to an earlier page` and `› A led guest never sees the names of the other pages` (the frames received by Bob's WebSocket searched for the text). Run `npx playwright test e2e/facilitation.spec.ts --project=chromium -g "moves freely"`; expected: they pass at once once 9.4 is in (guards of the view filtering of `guest-links`: say so in the body); a failure is fixed in 9.8.
- [ ] 9.8 Implement it only if 9.7 failed.

## 10. The followed presentation in the page

- [ ] 10.1 Write the failing Playwright tests `Online, only an owner starts the presentation › A guest's Present button is disabled`, `› A reader's shortcut starts nothing` and `› An owner presents online` in `e2e/facilitation.spec.ts`. Run `npx playwright test e2e/facilitation.spec.ts --project=chromium -g "only an owner"`; expected failure: the guest's Present button is enabled and its press starts a presentation (the owner's scenario passes at once: a guard).
- [ ] 10.2 Implement it: `PresentButton` disabled with its tooltip for a guest or a reader, the shortcut and `present()` checking `client.role()` (design D5), the tooltip key in `src/i18n/`.
- [ ] 10.3 Write the failing Playwright tests `The presentation of an owner is followed by every participant › A guest follows the presenter's slides`, `› A follower cannot change the slide`, `› The presentation ends for everyone`, `› The presentation ends when the presenter leaves` and `› A participant who joins during the presentation follows it`. Run `npx playwright test e2e/facilitation.spec.ts --project=chromium -g "followed by every"`; expected failure: a timeout on Bob's missing presentation region. The test commit adds `PresentationMode.follow` and `stopFollowing` throwing `new Error('not implemented')` if the wiring needs them to exist (`Stub:` line).
- [ ] 10.4 Implement it: the follower mode of `PresentationMode` (design D5), the presenter's `onSlide` wired to `client.present`, `BoardPage` driving `follow` and `stopFollowing` from `onFacilitation`.
- [ ] 10.5 Write the failing Playwright test `The slides of a presentation do not share their pages › A guest sees a slide of a page it does not share`. Run `npx playwright test e2e/facilitation.spec.ts --project=chromium -g "does not share"`; expected failure: Bob's slide "B" shows no Post-it, or "Target" stays in his page list after the end.
- [ ] 10.6 Implement it: the page list hides a lent page during the presentation and the page leaves the board at the end (the new welcome), if 10.4 did not already make it pass.

## 11. Reconnection

- [ ] 11.1 Write the failing Playwright tests `A follower who reconnects comes back to the facilitation › A follower comes back to the current slide`, `› A follower comes back after the end of the presentation` and `› The follow status comes back after a reconnection` in `e2e/facilitation.spec.ts` (the connection cut as in `e2e/online-client.spec.ts`). Run `npx playwright test e2e/facilitation.spec.ts --project=chromium -g "reconnects"`; expected failure: Bob's page stays on "A", or keeps the presentation after the end.
- [ ] 11.2 Implement it: the welcome's `slide` field drives `follow` or `stopFollowing` after a reconnection (design D4).

## 12. Undo, languages and layering

- [ ] 12.1 Write the failing Playwright tests `Facilitation is not an undo step › Undo after being led undoes the gesture before` and `› Undo after leading undoes the gesture before` (undo and redo, checked on both pages). Run `npx playwright test e2e/facilitation.spec.ts --project=chromium -g "undo step"`; expected: they pass at once if no facilitation path records a step (guards: say so in the body); a failure is fixed in 12.2.
- [ ] 12.2 Implement it only if 12.1 failed.
- [ ] 12.3 Write the failing tests `The facilitation is named in both languages › The facilitation words are in both dictionaries` (Vitest, `src/i18n/`) and `› The facilitation is written in English`, `› The facilitation is written in French` (Playwright, `locale`). Run `npm run test:unit -- src/i18n` and `npx playwright test e2e/facilitation.spec.ts --project=chromium -g "both languages"`; expected failure: a missing French key, or the English text shown in French.
- [ ] 12.4 Implement it: the missing keys and translations.
- [ ] 12.5 Write the failing Vitest test "keeps the facilitation views from the network" in `src/layering.test.ts` (no `fetch`, `WebSocket` nor value import from `src/app/collab/` in `src/app/facilitation/`). Run `npm run test:unit -- src/layering.test.ts`; expected: passes at once if the views import types only (a guard: say so); a failure is fixed in 12.6.
- [ ] 12.6 Implement it only if 12.5 failed: move the offending import behind `BoardPage.tsx`.

## 13. Refactor

- [ ] 13.1 Refactor: if `BoardPage.tsx` grew by more than one screen for the facilitation, move the wiring to a hook `useFacilitation` in `src/app/facilitation/` (types only from `src/app/collab/`); the tests above stay green.

## 14. Documentation and gate

- [ ] 14.1 Write the decision record `docs/decisions/0117-facilitation.md` (the choices of design D8 for the owner's review) and its row in `docs/decisions/README.md`; mention in `AGENTS.md`, Layers, that `src/app/facilitation/` makes no network call. Verify: `npm run lint` passes and the guard test of the docs stays green.
- [ ] 14.2 Gate: run `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core`, `npm run test:unit`, and the full `npm run test:e2e`; all green. Tick every task of this file (`docs:` commit).

## Workflow follow-up

- The coordinator reviews, replays the Red commands (`red-check.sh`), checks the history (`tdd-check.sh`), opens the pull request and merges once the local gate is green.
- Archive the change after the merge.
