# Tasks

Strict TDD (AGENTS.md, Workflow; `.agents/skills/opencode-batch/scripts/tdd-protocol.md`): each "Write the failing test" task is committed alone with its `Red:` line after it was seen failing for the right reason (an assertion, a panic of a `todo!()` stub, or a timeout on a missing element; never a compile error of the test itself). When Rust or the module resolution needs a symbol, the test commit adds only the empty minimum the protocol allows: a Rust body or match arm `todo!()`, or a TypeScript function that throws `new Error('not implemented')`, declared with a `Stub:` line; never a stub that returns a neutral value. Type declarations, enum variants and struct fields are not behavior and may come with the Red; Rust tests inline in `facilitation.rs` need an `Inline:` line. Each "Implement" task is committed alone with its `Green:` line. Test names are `<Requirement> › <Scenario>` exactly as in the delta specs. Test levels: design D7.

Three parts: **Part A, the server (sections 1 to 5)** ends on the stop point 5.2, a coherent commit where the server leads, shares, lends slide pages and checks every message, with every existing suite green; **Part B1, leading and following in the page (sections 6 to 9)** ends on the stop point 9.9; **Part B2, the followed presentation, reconnection, undo, languages (sections 10 to 13)** and the documentation (14) follow. The coordinator plans one apply run per part (Part A is about eight Red/Green cycles, B1 about five, B2 about nine). A run that reaches neither stop point by its end stops at the last Green commit and reports where it is.

A test that passes the first time it runs is committed only with the justification the protocol asks for in its body (a regression guard of behavior an earlier Green already built); the tasks below say where this is expected.

# Part A: the server

## 1. Wire types and state (first, so that every later Red fails on an assertion)

- [x] 1.1 Add the incoming variants `Lead { on }`, `Goto { page }`, `Present { frame: Option<String> }` to `protocol::Incoming`, the fields `Room.leader`, `Room.presenting` and `Participant.slide` (types only, initialised empty), the module `facilitation.rs` with `lead`, `goto`, `present` and `left` whose bodies are `todo!()`, and the dispatch arms in `lib.rs::receive` that call them. This typing step is committed with the Red of 2.1 (`Stub:` line); no implementation commit of its own. Verify: `cargo build -p board-server` compiles.

## 2. Leading on the server

Each Green below is the minimum its Red demands (protocol, rule 4): the checks of a message (role, leader, page, frame, presentation running, silent rate refusal) are not written with the positive path; each comes with the Red that fails without it.

- [x] 2.1 Write the failing test `An owner leads the workshop › The server names the facilitator in the list of participants` in `crates/board-server/tests/facilitation.rs` (helpers of `tests/common`, a guest link through the helpers of `tests/links.rs`; a `lead` flag read from the `peers` entries) and the inline unit test of `facilitation::lead` "a second owner takes over" in `crates/board-server/src/facilitation.rs` (`Inline:` line). Run `cargo test -p board-server facilitation`; expected failure: the inline test panics on the `todo!()` of `facilitation::lead`, and the integration test fails on its assertion (no entry marked `lead` within its timeout: the dispatch reaches the `todo!()`, whose panic ends the owner's connection task).
- [x] 2.2 Implement it: `facilitation::lead` sets or clears `leader` (takeover), the `lead` flag in `presence::peers_for`, `peers` to everyone when the leader changed. No role check yet (2.3). Run the same command; then `cargo test -p board-server` stays green.
- [x] 2.3 Write the failing test `The server checks every facilitation message › A guest cannot lead` in `tests/facilitation.rs`, and the inline unit tests "a reader is ignored" of `lead` and "the leader leaving clears `leader`" of `facilitation::left` (`Inline:` line). Run `cargo test -p board-server facilitation`; expected failure: the guest's `lead` marks it as the facilitator, the reader's `lead` sets `leader`, and the panic of `left`.
- [x] 2.4 Implement it: `lead` ignored for a guest or a reader; `left` for the leader, called at the end of `participate` and by every close (`revoke`, `close_owner`, `close_unshared`, `close_all`), `peers` sent when it changed.

## 3. Following and sharing on the server

- [x] 3.1 Write the failing tests `The facilitator's page becomes shared with the participants present › The server adds the page to the links of the connected participants only` and `› The reader link gains the page when a reader is connected` and `› Following never unshares a page` in `tests/facilitation.rs` (the stored links read through the store; the order welcome-then-`goto` checked on the guest's frames). Run `cargo test -p board-server --test facilitation shares`; expected failure: an assertion on the stored links or on the missing `goto` (the dispatch reaches the `todo!()` of `facilitation::goto`).
- [x] 3.2 Implement it, the leader's `goto` to a page of the document only: `facilitation::goto` gives the link kinds to widen, the page added to the stored link outside the room lock by `store.add_link_page` (one transaction, in `spawn_blocking`; design D2), `Room::set_link_pages`, then `goto` to every other participant; never a page removed. No check of the sender, of the page nor of a running presentation yet (3.4, 4.4).
- [x] 3.3 Write the failing tests `The server checks every facilitation message › A goto of a participant who does not lead is dropped`, `› A goto to an unknown page is dropped` and `› Facilitation messages take a token of the rate` (a server whose `max_messages_per_second` is 5). Run `cargo test -p board-server --test facilitation goto`; expected failure: the non-leader's `goto` is relayed and widens the link, the unknown page is relayed, and the owner over the rate receives the error `rate-limited`.
- [x] 3.4 Implement it: the leader and page checks of `goto`; `presence::is_presence` answers true for `lead`, `goto` and `present`, so that a bucket refusal of them is silent (design D3).

## 4. The followed presentation on the server

- [x] 4.1 Write the failing test `The slides of a presentation do not share their pages › The server lends the slide page for the presentation only` in `tests/facilitation.rs` (the guest's frames: a welcome holding "p2" whose `slide` field names "f2", the message `slide` with `n` and `total`, then `slide` null and a welcome without "p2"; the stored link). Run `cargo test -p board-server --test facilitation lends`; expected failure: an assertion on the missing welcome holding "p2" (the dispatch reaches the `todo!()` of `facilitation::present`).
- [x] 4.2 Implement it, an owner's `present` of a slide and the presenter's `null` only: `facilitation::present` (design D2) without the role, presenter or second-presenter checks (4.6), `Participant::view()` with the lent page, the welcome's `slide` field (design D1), the new welcomes then `slide` to everyone but the presenter. (If computing `n` from `doc.presentation` already drops an unknown frame, 4.5 says so for that scenario.)
- [x] 4.3 Write the failing tests `The slides of a presentation do not share their pages › A guest cannot write on a lent slide page` and `› A goto during a presentation shares nothing`. Run `cargo test -p board-server --test facilitation slide_page`; expected failure: the `goto` during the presentation adds "p2" to the link (the patch scenario passes at once when `rights::allowed` reads the role's pages only: commit it as a guard of the lent page and say so in the body).
- [x] 4.4 Implement it: `goto` ignored while a presentation runs; `rights::allowed` kept on the role's pages, not the view.
- [x] 4.5 Write the failing tests `The presentation of an owner is followed by every participant › A second owner cannot start another presentation`, `The server checks every facilitation message › A guest cannot present` and `› A present of an unknown frame is dropped`. Run `cargo test -p board-server --test facilitation present`; expected failure: the second owner's and the guest's `slide` are relayed (the unknown frame passes at once if 4.2 dropped it: a guard, say so).
- [x] 4.6 Implement it: the role, presenter and frame checks of `present`.
- [x] 4.7 Write the failing inline unit test of `facilitation::left` for the presenter (the presentation ends, the lent pages are cleared, the ids to welcome are given; `Inline:` line) and the integration test `The presentation of an owner is followed by every participant › A participant who joins during the presentation follows it` in `tests/facilitation.rs` (server level of the same scenario: the joiner's welcome holds the slide page and the `slide` field "f2" with `n` and `total`). Run `cargo test -p board-server facilitation`; expected failure: the presentation still runs after the presenter left, the joiner's welcome has no `slide`.
- [x] 4.8 Implement it: `left` ends the presentation, the join sets the joiner's lent page before its welcome.

## 5. Refactor and the stop point of Part A

- [x] 5.1 Refactor: if `lib.rs::receive` grew past one screen, move the facilitation branch to a function of `facilitation.rs` that returns what to send and what links to write; the tests above stay green.
- [x] 5.2 Stop point of Part A (no code): run `npm run lint:rust`, `npm run test:core`, `npm run test:unit`, and `npx playwright test e2e/live-sync.spec.ts e2e/online-client.spec.ts e2e/guest-links.spec.ts e2e/presence.spec.ts e2e/owner-auth.spec.ts --project=chromium`; all green (an old page ignores `goto`, `slide` and the `lead` flag). Tick sections 1 to 5 in this file (`docs:` commit) and report the stop.

# Part B1: leading and following in the page

## 6. Wire types of the page

- [x] 6.1 Add to `src/app/collab/protocol.ts` the messages `lead`, `goto`, `present` (page → server), `goto`, `slide` and the welcome's `slide` field (server → page), and `lead?: boolean` to `Peer` (types only). Committed with the Red of 7.1 (no `Stub:` needed for types).

## 7. The page model

- [x] 7.1 Write the failing Vitest tests of `src/app/collab/facilitation.ts` in `src/app/collab/facilitation.test.ts`: `leaderOf` (the other's entry with `lead`, named by `displayName`; none when self leads or nobody does), `selfLeads`, `slideOf` (a `slide` message and a welcome's field; null), `shouldGoto` (leading and not presenting and a page change only). The test commit adds the module with functions that throw `new Error('not implemented')` (`Stub:` line). Run `npm run test:unit -- src/app/collab/facilitation.test.ts`; expected failure: the thrown 'not implemented'.
- [x] 7.2 Implement it.

## 8. The client

- [x] 8.1 Write the failing Vitest tests in `src/app/collab/client.test.ts` (its fake socket and gateway): `lead(true)` sends `lead` then `goto` of the current page; a page change while leading sends one `goto`, none while presenting nor when not leading; a received `goto` switches the gateway to a page it holds and ignores one it does not; a guest's `lead` and `present` send nothing; `onFacilitation` gives the leader from `peers` and the slide from `slide` and from a welcome; a welcome without `slide` clears a followed slide. The test commit adds `lead`, `present` and `onFacilitation` throwing `new Error('not implemented')` (`Stub:` line). Run `npm run test:unit -- src/app/collab/client.test.ts`; expected failure: the thrown 'not implemented' and missing frames.
- [x] 8.2 Implement it (design D4).

## 9. Leading and following in the page

- [x] 9.1 Write the failing Playwright tests `An owner leads the workshop › An owner turns leading on`, `› A guest has no Lead button`, `› A second owner takes the lead over` and `› The leading ends when the facilitator leaves` in `e2e/facilitation.spec.ts` (signed-in server of `e2e/helpers/auth.ts`, owners named through the account menu, guests by link). The test commit adds no component (a component that renders nothing would be a neutral stub): the tests look the button up by its role and name. Run `npx playwright test e2e/facilitation.spec.ts --project=chromium -g "leads the workshop"`; expected failure: a timeout on the missing button "Lead the workshop".
- [x] 9.2 Implement it: `LeadButton`, `FollowStatus` (design D6), wired in `BoardPage.tsx` from `client.onFacilitation`, their i18n keys in `src/i18n/` (en and fr).
- [x] 9.3 Write the failing Playwright tests `Every participant follows the facilitator's page › The participants are taken to the facilitator's page`, `› Starting to lead takes the participants along`, `› Another owner follows too` and `› A participant who is not led stays on its page`. Run `npx playwright test e2e/facilitation.spec.ts --project=chromium -g "follows the facilitator"`; expected failure: Bob's page control still shows "Today" (the last one passes at once: commit it as a guard and say so; the others pass at once too when 8.2 and the wiring of 9.2 already follow end to end: commit them as guards of 8.2, whose Vitest Red covered the behavior, and say so).
- [x] 9.4 Implement it: the client's `goto` wired to the gateway's page changes in `BoardPage.tsx` if 8.2 did not already cover it end to end.
- [x] 9.5 Write the failing Playwright tests `The facilitator's page becomes shared with the participants present › A guest is led to a page that was not shared`, `› The shared page stays shared after the workshop`, `A page the facilitator leads to joins the page list of a guest › The led page takes its place in the guest's page list` and `› Page Down reaches the led page`. Run `npx playwright test e2e/facilitation.spec.ts --project=chromium -g "shared|page list"`; expected failure: Bob's page control does not show "Target" (if 9.4 already makes them pass, commit them as guards and say so).
- [x] 9.6 Implement what 9.5 left failing.
- [x] 9.7 Write the failing Playwright tests `A guest moves freely between its shared pages outside a presentation › A led guest goes back to an earlier page` and `› A led guest never sees the names of the other pages` (the frames received by Bob's WebSocket searched for the text). Run `npx playwright test e2e/facilitation.spec.ts --project=chromium -g "moves freely"`; expected: they pass at once once 9.4 is in (guards of the view filtering of `guest-links`: say so in the body); a failure is fixed in 9.8.
- [x] 9.8 Implement it only if 9.7 failed.

- [x] 9.9 Stop point of Part B1 (no code): run `npm run lint`, `npm run typecheck`, `npm run test:unit`, and `npx playwright test e2e/facilitation.spec.ts e2e/presence.spec.ts e2e/guest-links.spec.ts --project=chromium`; all green. Tick sections 6 to 9 (`docs:` commit) and report the stop.

# Part B2: the presentation, reconnection, undo and languages

## 10. The followed presentation in the page

- [x] 10.1 Write the failing Playwright tests `Online, only an owner starts the presentation › A guest cannot present` (named "A guest's Present button is disabled" before the review), `› A reader's shortcut starts nothing` and `› An owner presents online` in `e2e/facilitation.spec.ts`. Run `npx playwright test e2e/facilitation.spec.ts --project=chromium -g "only an owner"`; expected failure: the guest's shortcut starts a presentation (the owner's scenario passes at once: a guard).
- [x] 10.2 Implement it: the shortcut and `present()` checking `client.role()` (design D5); the Presentation button stays hidden from a guest or a reader (archived spec `sharing`), so no disabled Present button nor tooltip is built.
- [x] 10.3 Write the failing Playwright tests `The presentation of an owner is followed by every participant › A guest follows the presenter's slides` and `› A follower cannot change the slide` in `e2e/facilitation.spec.ts`. Run `npx playwright test e2e/facilitation.spec.ts --project=chromium -g "slides|cannot change"`; expected failure: a timeout on Bob's missing presentation region. No stub: the e2e test reaches nothing new by name.
- [x] 10.4 Implement it: the follower mode of `PresentationMode` (`follow`, keys, click and Escape inert; design D5), the presenter's `onSlide` wired to `client.present`, `BoardPage` driving `follow` from `onFacilitation`.
- [x] 10.4a Write the failing Playwright tests `The presentation of an owner is followed by every participant › The presentation ends for everyone`, `› The presentation ends when the presenter leaves` and `› A participant who joins during the presentation follows it`. Run `npx playwright test e2e/facilitation.spec.ts --project=chromium -g "ends|joins during"`; expected failure: Bob's page still shows the presentation after the end (the join scenario may pass at once once 10.4 follows the welcome's slide: a guard, say so).
- [x] 10.4b Implement it: `stopFollowing` (the existing `end`, the page shown before the presentation given back) driven by `slide` null.
- [x] 10.5 Write the failing Playwright test `The slides of a presentation do not share their pages › A guest sees a slide of a page it does not share`. Run `npx playwright test e2e/facilitation.spec.ts --project=chromium -g "does not share"`; expected failure: Bob's slide "B" shows no Post-it, or "Target" stays in his page list after the end.
- [x] 10.6 Implement it: the page list hides a lent page during the presentation and the page leaves the board at the end (the new welcome), if 10.4 and 10.4b did not already make it pass.

## 11. Reconnection

- [x] 11.1 Write the failing Playwright tests `A follower who reconnects comes back to the facilitation › A follower comes back to the current slide`, `› A follower comes back after the end of the presentation` and `› The follow status comes back after a reconnection` in `e2e/facilitation.spec.ts` (the connection cut as in `e2e/online-client.spec.ts`). Run `npx playwright test e2e/facilitation.spec.ts --project=chromium -g "reconnects"`; expected failure: Bob's page stays on "A", or keeps the presentation after the end.
- [x] 11.2 Implement it: the welcome's `slide` field drives `follow` or `stopFollowing` after a reconnection (design D4).

## 12. Undo, languages and layering

- [x] 12.1 Write the failing Playwright tests `Facilitation is not an undo step › Undo after being led undoes the gesture before` and `› Undo after leading undoes the gesture before` (undo and redo, checked on both pages). Run `npx playwright test e2e/facilitation.spec.ts --project=chromium -g "undo step"`; expected: they pass at once if no facilitation path records a step (guards: say so in the body); a failure is fixed in 12.2.
- [x] 12.2 Implement it only if 12.1 failed.
- [x] 12.3 Write the failing tests `The facilitation is named in both languages › The facilitation words are in both dictionaries` (Vitest, `src/i18n/`) and `› The facilitation is written in English`, `› The facilitation is written in French` (Playwright, `locale`). Run `npm run test:unit -- src/i18n` and `npx playwright test e2e/facilitation.spec.ts --project=chromium -g "both languages"`; expected failure: a missing French key, or the English text shown in French.
- [x] 12.4 Implement it: the missing keys and translations.
- [x] 12.5 Write the failing Vitest test "keeps the facilitation views from the network" in `src/layering.test.ts` (no `fetch`, `WebSocket` nor value import from `src/app/collab/` in `src/app/facilitation/`). Run `npm run test:unit -- src/layering.test.ts`; expected: passes at once if the views import types only (a guard: say so); a failure is fixed in 12.6.
- [x] 12.6 Implement it only if 12.5 failed: move the offending import behind `BoardPage.tsx`.

## 13. Refactor

- [x] 13.1 Refactor: if `BoardPage.tsx` grew by more than one screen for the facilitation, move the wiring to a hook `useFacilitation` in `src/app/facilitation/` (types only from `src/app/collab/`); the tests above stay green.

## 14. Documentation and gate

- [x] 14.1 Write the decision record `docs/decisions/0117-facilitation.md` (the choices of design D8 for the owner's review) and its row in `docs/decisions/README.md`; mention in `AGENTS.md`, Layers, that `src/app/facilitation/` makes no network call. Verify: `npm run lint` passes and the guard test of the docs stays green.
- [x] 14.2 Gate: run `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core`, `npm run test:unit`, and the full `npm run test:e2e`; all green. Tick every task of this file (`docs:` commit).

## 15. Fixes of the review

- [x] 15.1 `The slides of a presentation do not share their pages › The end of a presentation releases a follower's hold on the lent page` (`crates/board-server/tests/facilitation.rs`): taking a lent page back releases the follower's hold and pointer page on it, and the end of a presentation sends the list of participants.
- [x] 15.2 `› A lent slide page grants no hold`: a selection on a lent page is ignored (the claim checks the link's own pages).
- [x] 15.3 `lead_to` rechecks under the lock of the room, after the store write, that the sender still leads and no presentation runs before it relays the `goto`.
- [x] 15.4 The `presentation` and `i18n` deltas describe the built behaviour: no Presentation button for a guest or a reader, no tooltip.

## Workflow follow-up

- The coordinator reviews, replays the Red commands (`red-check.sh`), checks the history (`tdd-check.sh`), opens the pull request and merges once the local gate is green.
- Archive the change after the merge.
