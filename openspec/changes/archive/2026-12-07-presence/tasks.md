# Tasks

Strict TDD (AGENTS.md, Workflow; `.agents/skills/opencode-batch/scripts/tdd-protocol.md`): each "Write the failing test" task is committed alone with its `Red:` line after it was seen failing for the right reason (an assertion, a panic or a timeout on a missing element; never a compile error of the test itself: when Rust or the module resolution needs a symbol, the test commit adds only the empty minimum the protocol allows, a Rust body or match arm `todo!()` or a TypeScript function that throws 'not implemented', declared with a `Stub:` line; type declarations, enum variants and struct fields are not behavior and may come with the Red; Rust tests inline in `presence.rs` need an `Inline:` line); each "Implement" task is committed alone with its `Green:` line. Test names are `<Requirement> › <Scenario>` exactly as in the delta specs. Test levels: design D9.

Two parts: **Part A, the server (sections 1 to 5)** ends on the stop point 5.2, a coherent commit where the server relays and enforces presence and every existing suite is green; **Part B, the core and the page (sections 6 to 12)** and the documentation (13) follow.

Size: the whole change does not fit one apply run of about two hours. The coordinator plans **two runs**: run 1 is Part A and stops at 5.2; run 2 is Part B. A run that reaches neither stop point by its end stops at the last Green commit and reports where it is.

A test that passes the first time it runs is committed only with the justification the protocol asks for in its body (a regression guard of behavior an earlier Green already built); the tasks below say where this is expected, and arrange the other Reds so that they fail.

# Part A: the server

## 1. Configuration and wire types (first, so that every later Red fails on an assertion)

- [x] 1.1 Write the failing test `The presence limits come from the configuration file › The presence limits take their defaults` in `crates/board-server/tests/config.rs` (the parsed defaults, and the `cursorMs` of a welcome on an in-process server), the test commit declaring the two `Config` fields with their `serde(default = …)` functions as `todo!()` (`Stub:` line). Run `cargo test -p board-server --test config presence`; expected failure: the panic `not yet implemented` of the default functions (then, once they return, the welcome has no `cursorMs`).
- [x] 1.2 Implement it: defaults 50 and 120 in `config.rs`, both fields documented in `crates/board-server/board-server.example.toml`, `cursorMs` and `color` in `protocol::welcome` (design D1, D3), `Participant.color` from `presence::color` (new module `presence.rs`, design D4). Run the same command and `cargo test -p board-server --test config` (the example file test stays green).
- [x] 1.3 Add the incoming variants `Cursor` and `Select` to `protocol::Incoming` (types only), their arms in `receive` and the `peers` and `cursor` builders as `todo!()`. This is a typing step for the Reds of sections 2 to 4, committed with the Red of 2.1 (`Stub:` line); no implementation commit of its own.

## 2. Named cursors on the server

- [x] 2.1 Write the failing tests `Pointer positions are throttled and never stored › The server relays one position per interval` and `› A position is relayed only to the participants who see its page` in `crates/board-server/tests/presence.rs` (helpers `send_cursor`, `frames_of` in `tests/common`; the second with a guest link through the helpers of `tests/links.rs`). Run `cargo test -p board-server --test presence`; expected failure: the second participant, and the guest, receive no position (0 instead of 1).
- [x] 2.2 Implement it: `receive` dispatches `cursor` (design D2: the frame took its bucket token; a bucket refusal of a presence frame is silent), the per-participant throttle, `Participant.page`, the relay through the receivers' views; no log line.
- [x] 2.3 Write the failing test `Pointer positions are throttled and never stored › Presence is never stored` (sequence number of a later welcome, the stored document read through the store, the captured log lines searched for the guest name and a position). Run `cargo test -p board-server --test presence`; expected: passes at once if 2.2 touches neither `seq` nor `dirty` (commit as a guard and say so), else fails on the sequence number.
- [x] 2.4 Implement it only if 2.3 failed.

## 3. The list of participants

- [x] 3.1 Write the failing unit tests of `presence::color` (first free index, `joined % 8` when all eight are held) and `presence::peers_for` (names, roles, colours, `page` and `held` filtered through a guest's view) inline in `crates/board-server/src/presence.rs` (`Inline:` line), the test commit adding `peers_for` as `todo!()` (`color` exists since 1.2; its all-held case fails on the value if 1.2 only took the first free index). Run `cargo test -p board-server --lib presence`; expected failure: the panic of `peers_for`, a wrong colour when all eight are held.
- [x] 3.2 Implement it, and send `peers` after each welcome and to the others on a join, a leave and every close (`revoke`, `close_owner`, `close_unshared`, `close_all`), and on a change of page of a cursor (design D4). Cover the join and leave with an integration test in `tests/presence.rs` written first in the same Red commit as 3.1 (a second participant joins then leaves: the first receives two `peers` messages, of two then one entries).

## 4. The selection lock on the server

- [x] 4.1 Write the failing test `A selected element is held by its selector › The first selection wins` in `crates/board-server/tests/presence.rs`. Run `cargo test -p board-server --test presence first_selection`; expected failure: the `held` of the first participant is empty (the `select` arm panics or ignores it).
- [x] 4.2 Implement it: `presence::claim` (first wins, ids of that page only, `select_n`), `select` dispatched (design D2), `peers` to everyone on a change. No role or view restriction yet (4.5 drives it).
- [x] 4.3 Write the failing test `A selected element is held by its selector › The server refuses a change of a held element`. Run `cargo test -p board-server --test presence refuses_a_change`; expected failure: the patch is numbered instead of the error `held`.
- [x] 4.4 Implement it: the held check in `receive` after `rights::allowed` and before `validate` (Put, Delete, Order, Group and Ungroup members), `refuse(from, "held")`; the holder's own delete drops the id from its holds.
- [x] 4.5 Write the failing tests `A selected element is held by its selector › A reader holds nothing`, `The server checks every presence message › A guest cannot hold an element of a page it cannot see` and `› A guest sees no hold on a page it cannot see`. Run `cargo test -p board-server --test presence holds`; expected failure: the reader and the guest hold the shape and the owner's patch gets `held`; the guest's list gives the owner the held "s2" (if 3.2 already filters `held` through the view, the third passes at once: commit it as a guard and say so).
- [x] 4.6 Implement it: `claim` ignores a reader, and `select` validation (design D4: page in the document and in the sender's view, growing `n`).
- [x] 4.7 Write the failing tests `The server checks every presence message › A participant cannot speak for another` and `› Presence floods are dropped`. Run `cargo test -p board-server --test presence checks`; expected failure: `› Presence floods are dropped` gets `rate-limited` errors for the cursor frames refused by the bucket; `› A participant cannot speak for another` passes at once when 2.2 already took `from` from the connection (a guard: say so in the body).
- [x] 4.8 Implement it: a bucket refusal of a `cursor` or `select` is silent; `cursor` validation (page in the document and in the sender's view, finite position within ±1e9).
- [x] 4.9 Write the failing test `A selected element is held by its selector › A held element is released after the timeout` (a server with `selection_hold_seconds = 1`). Run `cargo test -p board-server --test presence timeout`; expected failure: the participant still holds "s1" after two seconds and the other's patch gets `held`.
- [x] 4.10 Implement it: `presence::expire`, `last_seen` updated by every message, the one-second tick in `participate` (design D4).

## 5. Refactor and the stop point of Part A

- [x] 5.1 Refactor: if `receive` grew past one screen, move the presence branch to `presence::receive(room, from, message, now)` returning what to send, unit tested by the tests above.
- [x] 5.2 Stop point of Part A (no code): run `npm run lint:rust`, `npm run test:core`, `npm run test:unit`, and `npx playwright test e2e/live-sync.spec.ts e2e/online-client.spec.ts e2e/guest-links.spec.ts e2e/owner-auth.spec.ts --project=chromium`; all green (an old page ignores `peers` and `cursor`). Tick sections 1 to 5 in this file (`docs:` commit) and report the stop.

# Part B: the core and the page

## 6. The held elements in the core

- [x] 6.1 Write the failing core tests in `crates/board-core/src/editor_tests.rs` (or a new `editor_held_tests` module): after `SetHeld { ids: [a] }`, a press on `a` selects nothing; a marquee over `a` and `b` and Select all select `b` only; a drag of `b` while `a` and `b` were both selected before `SetHeld` moves `b` only (the held id left the selection); a delete of a step touching `a` records nothing; an undo whose entry moves `a` changes nothing and the undo count stays; after `SetHeld { ids: [] }` the same undo moves `a`. The test commit adds the variant `Input::SetHeld` with a `todo!()` arm (`Stub:` line); the input carries no instant of its own beyond the usual `t`: the core has no clock and the timeout lives on the server. Run `cargo test -p board-core held`; expected failure: the panic of the arm.
- [x] 6.2 Implement it: `editor_held.rs` (design D5), the guard of `lock.rs` extended, the undo/redo copy path; the binding exposes the input through the generated types (`npm run build:core`).
- [x] 6.3 Write the failing Vitest test of the gateway's `setHeld` only if the gateway holds logic beyond sending the input (else none; say so).

## 7. The page model

- [x] 7.1 Write the failing Vitest tests of `src/app/collab/presence.ts` in `src/app/collab/presence.test.ts`: `initials` ("Ada Lovelace" → "AL", "Bob" → "BO", "  " → role initial), `displayName` (fallbacks by role through a fake `t`), `ordered` (self first, then join order), `visible` (eight shown as eight, nine as seven and "+2"), `heldByOthers`, `keptSelection` (the first-wins race, the timeout, a stale `n` keeps the selection), the trailing `Throttle` with an injected clock (ten calls in one interval send the first and the last). The test commit adds the module with functions that throw 'not implemented' (`Stub:` line). Run `npm run test:unit -- src/app/collab/presence.test.ts`; expected failure: the thrown 'not implemented'.
- [x] 7.2 Implement it.
- [x] 7.3 Write the failing Vitest tests of the client in `src/app/collab/client.test.ts` (fake socket and gateway): a selection change sends one `select` with a growing `n` and none for a reader; a `peers` message calls `setHeld` with the ids others hold on the current page and trims the selection by `keptSelection`; a `cursor` message reaches `onPresence`; `cursor()` calls are throttled at the welcome's `cursorMs`. Add the protocol types (`peers`, `cursor`, welcome `color` and `cursorMs`) to `src/app/collab/protocol.ts` in the test commit. Run `npm run test:unit -- src/app/collab/client.test.ts`; expected failure: the fake socket receives no `select`, `setHeld` is never called.
- [x] 7.4 Implement it in `src/app/collab/client.ts` (design D6, except the reconnection path, driven by 11.2) and `setHeld` in `OnlineGateway` and `BoardGateway`.
- [x] 7.5 Write the layering rule "keeps the presence views from the network" in `src/layering.test.ts` (design D7); it passes at once while `src/app/presence/` does not exist (a guard: `Red: n/a (layering guard of a folder created in 8.2)`).

## 8. The list of participants on the page

- [x] 8.1 Write the failing e2e tests `A participant sees who is present › The top bar lists the present participants`, `› A participant who leaves leaves the list`, `› A reader is listed under its role`, `› A local document shows no list` in `e2e/presence.spec.ts` (a signed-in server of its own, `ownerOn`, the owner's display name set to "Ada Lovelace" through the account menu, a guest "Bob" by link; helper `participants(page)` reading the list's items and names). Run `npx playwright test e2e/presence.spec.ts --project=chromium`; expected failure: no list named "Participants" (`› A local document shows no list` passes at once: a guard of the local mode, justified in the body).
- [x] 8.2 Implement it: `src/app/presence/PresenceList.tsx`, `src/app/presence/colors.ts`, wiring in `BoardPage.tsx`, the `presence.*` keys in both dictionaries (`src/i18n/`).
- [x] 8.3 Write the failing e2e test `A participant sees who is present › Beyond eight participants the list counts the others` (eight guest contexts). Run the same file; expected failure: nine avatars and no "+2".
- [x] 8.4 Implement it: the "+N" avatar through `visible`.

## 9. Named cursors on the page

- [x] 9.1 Write the failing e2e tests `Each participant's pointer is shown with their name and colour › A participant sees the pointer of another`, `› A pointer on another page is not shown`, `› A pointer that leaves the board disappears`, `› A participant who leaves takes its pointer away`, `› Two participants have two colours` (the pointer's board position read through the e2e hook and compared with the Post-it's centre within 2 board units). Run `npx playwright test e2e/presence.spec.ts --project=chromium`; expected failure: no pointer named "Ada" (every scenario first waits for a pointer, in its THEN or its GIVEN).
- [x] 9.2 Implement it: pointer events of the board area send `client.cursor(page, x, y)` and `null` on leave and on a page switch; `src/app/presence/CursorLayer.tsx` placed with the camera.

## 10. The selection lock on the page

- [x] 10.1 Write the failing e2e tests `A selected element is held by its selector › Another participant's selection shows a lock with their name`, `› Another participant cannot move a held element`, `› Another participant cannot delete a held element`, `› Undo does not change a held element`, `› Deselecting releases the element` and `› A participant who leaves releases its elements`. Run `npx playwright test e2e/presence.spec.ts --project=chromium -g "A selected element is held"`; expected failure: no element named "Selected by Ada" (every scenario waits for the lock in its THEN or its GIVEN), and, without the held ids in the gateway, the Post-it moves on Bob's page and Bob's undo moves it back.
- [x] 10.2 Implement it: `src/app/presence/HoldBadge.tsx` in the overlay, the held ids given to the gateway (6.2, 7.4).

## 11. Undo, reconnection

- [x] 11.1 Write the e2e test `Presence is not an undo step › Undo after selecting undoes the gesture before` (Cmd/Ctrl+Z then Cmd/Ctrl+Shift+Z). Run `npx playwright test e2e/presence.spec.ts --project=chromium -g "Presence is not an undo step"`; expected: passes at once since no `select` reaches the history (a regression guard of the selection never recorded; justify it in the body). There is no other new user gesture: presence changes no document, so no other undo/redo e2e test is due.
- [x] 11.2 Write the failing Vitest test of the client (a lost connection calls `setHeld([])` and clears the cursors, keeps the list; after the next welcome the gateway selection is dropped) in `src/app/collab/client.test.ts`, and the e2e tests `The presence comes back after a reconnection › The participants come back after a reconnection`, `› A lost connection hides the pointers of the others` and `› A lost connection releases the holds of its page` in `e2e/presence.spec.ts` (the connection cut as in `e2e/online-client.spec.ts`). Run `npm run test:unit -- src/app/collab/client.test.ts` and `npx playwright test e2e/presence.spec.ts --project=chromium -g "reconnection|lost connection"`; expected failure: `setHeld` is not called on a lost connection, the pointer labelled "Ada" stays on Bob's page; the first and third e2e scenarios may pass at once through the server's leave path and `peers` after the welcome (say so in the body).
- [x] 11.3 Implement it: the reconnection path of the client (design D6).

## 12. Languages

- [x] 12.1 Write the failing Vitest test `The presence is named in both languages › The presence words are in both dictionaries` (the keys `presence.*`) in `src/i18n/i18n.test.ts`, and the e2e tests `› The presence is written in English` and `› The presence is written in French` in `e2e/presence.spec.ts`. Run `npm run test:unit -- src/i18n` and the e2e file; expected failure: the French dictionary lacks keys, the French page shows "(you)" and "Selected by Ada".
- [x] 12.2 Implement it: the French texts of the spec in `src/i18n/`.
- [x] 12.3 Run `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core`, `npm run test:unit` and the full `npm run test:e2e`; fix what fails without weakening any test.

## 13. Documentation

- [x] 13.1 Write the decision record `docs/decisions/0116-presence.md` (D1 to D10 of design.md, the choices of D10 for the owner to confirm, the traffic estimate of the risks) and its row in `docs/decisions/README.md`.
- [x] 13.2 Check the local mode: `npx playwright test e2e/presence.spec.ts --project=chromium -g "A local document shows no list"` green and no WebSocket opened by a page without `?board=` (the live-sync scenario `The board stays local without an online address` still green).
- [x] 13.3 Update `AGENTS.md` (Layers: `src/app/presence/` views without network, the presence messages through `src/app/collab/client.ts`; `crates/board-server` relays presence without storing it) and `crates/board-server/board-server.example.toml` if 1.2 left a gap.
