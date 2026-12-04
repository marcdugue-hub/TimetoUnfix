# Tasks

Strict TDD (AGENTS.md, Workflow; `.agents/skills/opencode-batch/scripts/tdd-protocol.md`): each "Write the failing test" task is committed alone with its `Red:` line after it was seen failing for the right reason (an assertion: a status, a role, a field, a missing element; never a compile error of the test itself: when Rust or the module resolution needs a symbol, the test commit adds a stub that returns a neutral value, as the protocol allows, so the failure is an assertion); each "Implement" task is committed alone with its `Green:` line. Test names are `<Requirement> › <Scenario>` exactly as in the delta specs. Security-sensitive change: every Red command is replayed by the coordinator.

Test level (design D10): a scenario whose THEN is about the server (a status, a frame, a row, a log line, a header) is tested by `cargo test -p board-server`; a scenario whose THEN is about the page by Playwright (`e2e/guest-links.spec.ts`, a signed-in owner through the fake provider of `owner-auth`). Behavior without a browser gets a Vitest test first.

Two parts: **Part A, the server (sections 1 to 8)** ends on the stop point 8.3, a coherent commit where the server enforces links and views and every existing suite is green; **Part B, the page (sections 9 to 14)** and the documentation (15) follow.

# Part A: the server

## 1. The links of a document (routes and store)

- [x] 1.1 Write the failing tests `A document has one guest link and one reader link › An owner creates a guest link`, `› Changing the pages keeps the token`, `› The guest link and the reader link have different tokens`, `› The owner's page reads the links without an Origin header` in `crates/board-server/tests/links.rs` (an owner signed in through `tests/common::sign_in`, the board created by its join, the routes called with the session cookie, `X-CSRF-Token` and the `Origin` of `public_url`; helpers `set_link`, `read_links` in `tests/common`). Run `cargo test -p board-server --test links`; expected failure: `PUT /board/a/links/guest` answers 404 (the test asserts 200).
- [x] 1.2 Implement it: schema version 4 with the table `links` (design D1), `store.links`, `store.set_link`, `store.is_owner`; `links.rs` with the GET and PUT routes of design D2 (session, CSRF, `Origin` required on PUT and checked on GET only when sent, owner list, `Cache-Control: no-store`), the token from `session::drawn_token`, the log event `link-set` (board, kind).
- [x] 1.3 Write the failing tests `› Another owner cannot read the links`, `› A visitor without a session cannot set a link`, `› A link change without the CSRF token is refused`, `› A link shares pages of its document only`. Run `cargo test -p board-server --test links`; expected failure: `bad-pages` cases answer 200 (no page check yet); commit as guards those 1.2 already satisfies (the 403 cases) and say which.
- [x] 1.4 Implement it: the page check of design D2 (non-empty, no duplicate, every id held by the document in the room or in the store), 400 `bad-pages`.
- [x] 1.5 Refactor: `links.rs` and `session.rs` share one `owner_request(hub, headers, board)` check, if the two routes repeat it.

## 2. Joining by a link

- [x] 2.1 Write the failing tests `A link opens its role on its pages › A guest link opens the guest role`, `› A reader link opens the reader role`, `› An unknown token is refused`, `› The token of another board is refused`, `› A guest join without a name is refused` in `crates/board-server/tests/links.rs` (server without trust, the link set through the route of section 1, joins with `?link=<token>&name=Ada`), and the unit test of `session::same_secret` (equal tokens true; one differing byte, another length false), the test commit adding `same_secret` as a stub that returns `false`. Run `cargo test -p board-server --test links` and `cargo test -p board-server --lib same_secret`; expected failure: the joins get `sign-in-required` instead of the welcome role guest or reader, `link-invalid` or `bad-name`; `same_secret` of two equal tokens is `false`.
- [x] 2.2 Implement it: `session::same_secret` (constant time, design D1); `upgrade` reads `link` and `name` (design D3), the links of the board compared with `same_secret`, `Role::Reader(Option<Vec<String>>)`, `Participant.link` and `Participant.name`, the welcome field `name` of a guest, the errors `link-invalid` and `bad-name` before any document is loaded or stored.
- [x] 2.3 Write the failing test `A document has one guest link and one reader link › A link survives a restart of the server` (stop the in-process server, start it on the same data directory). Run `cargo test -p board-server --test links`; expected: passes at once after 2.2 (commit as a guard and say so) or fails on the role.
- [x] 2.4 Implement it only if 2.3 failed.

## 3. The end of address roles

- [x] 3.1 Write the failing test `An owner join needs a signed-in owner › A role in the address is ignored without trust` in `crates/board-server/tests/owner.rs`, and move the GIVEN of `› A guest still joins by the address` to a server with `trust_address_roles = true` (its modified scenario, design D3; it keeps passing). Run `cargo test -p board-server --test owner`; expected failure: the clients with `role=guest` and `role=reader` get the welcome roles guest and reader instead of `sign-in-required`.
- [x] 3.2 Implement it: without `trust_address_roles` and without `link`, the owner path whatever `role` says; `Role::from_query` used only under trust.

## 4. The view of a guest or a reader

- [x] 4.1 Write the failing unit tests of `view_document` and `view_patch` in `crates/board-server/src/view.rs` (design D4: pages kept and dropped, presentation and assets filtered, `PageCreate` dropped unless its id is a shared page, then with its index recounted, `PageMove` recounted, `Slides` filtered, `None` keeps all; the test commit adds the module with stubs that return the document and the patch unchanged). Run `cargo test -p board-server --lib view`; expected failure: the assertions on the dropped pages and operations.
- [x] 4.2 Implement it: `view.rs`.
- [x] 4.3 Write the failing tests `A participant of a link receives only its pages › The welcome holds the shared pages only`, `› A reader receives the shared pages only`, `› A change on another page is not relayed`, `› A move of a shared page counts the shared pages only` in `crates/board-server/tests/view.rs`. Run `cargo test -p board-server --test view`; expected failure: the welcome holds three pages and the text "Today", the guest receives the Post-it "secret plan".
- [x] 4.4 Implement it: the welcome, `Room::refuse` and the relay through the view, one numbered message per participant with a page list (design D4), the empty patch keeping its number.
- [x] 4.5 Write the failing tests `› A shared page deleted then restored comes back to the guest` (passes at once through 4.2, whose unit tests carry the Red of the kept `PageCreate`: commit it as a guard and say so), `› A page shared later comes to the joined guest`, `› A page no longer shared leaves the joined guest`, `› A link left without a page closes its participants`. Run `cargo test -p board-server --test view`; expected failure: the guest receives no new welcome after the PUT, and no `no-shared-page` after the page deletion.
- [x] 4.6 Implement it: the change of pages under the room lock (design D6), the effective pages and `no-shared-page` at join and after an owner's patch (design D4).

## 5. A guest's slides

- [x] 5.1 Write the failing unit tests of the slides rule and its rewrite in `crates/board-server/src/rights.rs` (added, removed, reordered, a slide of an unseen page kept, an undo of a deletion at its old place), and the server tests `A guest changes the slides of its own frames only › A guest's frame brings its slide`, `› A guest's deleted frame takes its slide away`, `› A guest's reorder of the slides is refused` in `crates/board-server/tests/rights.rs`. Run `cargo test -p board-server rights`; expected failure: the reorder is accepted (`Slides` of a guest is always allowed today), and the new frame's slide replaces the whole sequence (the frame of "Today" lost).
- [x] 5.2 Implement it: the slides check and rewrite of design D5 in `rights.rs`, applied in `receive` before `accept`.

## 6. Regenerating a link

- [x] 6.1 Write the failing tests `An owner regenerates a link › The old token stops working`, `› A guest of the old link is closed` in `crates/board-server/tests/links.rs`. Run `cargo test -p board-server --test links`; expected failure: `POST /board/a/links/guest/new` answers 404.
- [x] 6.2 Implement it: the route of design D2, the new token, the pages kept, `link-revoked` and the removal of the participants of that kind (design D6), the log event `link-new`.
- [x] 6.3 Write the failing tests `An operator makes a link from the command line › The operator's link opens the guest role` and `› An unknown kind of link is refused` in `crates/board-server/tests/binary.rs` (the built binary run with a configuration in a temporary directory, then started on it). Run `cargo test -p board-server --test binary`; expected failure: `board-server link …` exits with status 2 and the usage (the test asserts status 0 and a token of 43 characters); the second scenario passes at once (commit it as a guard and say so).
- [x] 6.4 Implement it: the command `link` of `main.rs` (design D7b) over the store (`store.save` of an empty `board_model::Document` when the board is not stored, `store.set_link` with every page when the kind has no link), nothing logged.
- [x] 6.5 Update `scripts/collab-measure.ts` (design D7b): after the server listens, `docker exec <container> board-server link --config /data/board-server.toml one guest` (and `load`), and `board-load` joins `?link=<token>&name=load`. A manual tool outside the gate, covered by 6.3; run `npm run lint`, and the measure itself when Docker is available (say whether it ran).

## 7. Personal data and the referrer

- [x] 7.1 Write the failing tests `A link opens its role on its pages › The guest name is neither stored nor logged` (every file of the data directory, the captured log lines) `› No log line holds a token` (the captured log lines), and `The page of a link leaks no token through the referrer › The page is served with no referrer` (a `web_root` holding an `index.html`). Run `cargo test -p board-server --test links`; expected failure: the answer carries no `Referrer-Policy` header; the name and token tests pass at once if 2.2 and 6.2 log neither (commit them as guards and say so).
- [x] 7.2 Implement it: `Referrer-Policy: no-referrer` on the files of the page (design D8); fix any leak of the name found by 7.1.

## 8. The page's calls of the links, and the stop point of Part A

- [x] 8.1 Write the failing Vitest tests of `readLinks`, `setLink` and `newLink` in `src/app/collab/links.test.ts` (a fake `fetch`: the method, the address `/board/<name>/links…`, the `X-CSRF-Token` header, `credentials: 'same-origin'`, the answer read; a refused answer gives `null`), with the test commit adding `links.ts` whose functions return `null` without calling `fetch`. Run `npm run test:unit -- src/app/collab/links.test.ts`; expected failure: the fake `fetch` is never called. In the same commit, the two rules of `src/layering.test.ts` (design D11: "names `/links` in `src/app/collab/` only", "keeps the share screens from the network"); they pass at once on the current tree (say so in the Red line: guards).
- [x] 8.2 Implement it: `src/app/collab/links.ts` (design D2, D7).
- [x] 8.3 Stop point of Part A (no code): run `npm run lint:rust`, `npm run test:core`, `npm run test:unit`, and `npx playwright test e2e/live-sync.spec.ts e2e/online-client.spec.ts e2e/online-images.spec.ts e2e/owner-auth.spec.ts --project=chromium`; all green. Tick sections 1 to 8 in this file (`docs:` commit) and report the stop.

# Part B: the page

## 9. The client: link, name and refusals

- [x] 9.1 Write the failing Vitest tests of `onlineAddress` (`guest=<t>` and `reader=<t>` become `link=<t>`, the name passed as `name`, `role` and `pages` still passed for the tests under trust) and of the client (the errors `link-invalid`, `link-revoked`, `no-shared-page` end the connection with no retry; a welcome with role `reader` calls `setReadOnly(true)` and a reconnection keeps it) in `src/app/collab/client.test.ts`, and of `rememberedName` / `rememberName` (a throwing storage gives `''`) in `src/app/collab/guestName.test.ts` (the test commit adds `guestName.ts` with stubs returning `''` and doing nothing). Run `npm run test:unit -- src/app/collab`; expected failure: the address holds no `link`, the client schedules a retry, `setReadOnly` is not called, the remembered name is `''`.
- [x] 9.2 Implement it: `client.ts` (`onlineAddress`, `OnlineState` with the link refusals, the reader's read-only state, design D7), `guestName.ts`.

## 10. The name screen, the link screen and the reader

- [x] 10.1 Write the failing e2e tests `A guest gives a name before joining › A guest types its name and joins`, `› The guest name is remembered`, `› A blank name does not join`, `› A reader joins without a name` in `e2e/guest-links.spec.ts` (new helpers `e2e/helpers/links.ts`: create a link through the owner's page routes, open it in a fresh context). Run `npx playwright test e2e/guest-links.spec.ts --project=chromium`; expected failure: no element named "Your name" (the page joins at once and the server refuses `bad-name`).
- [x] 10.2 Implement it: `src/app/share/NameScreen.tsx`, the flow of `BoardPage.tsx` (the screen before the client starts for a `guest=` address, the remembered name).
- [x] 10.3 Write the failing e2e test `A link that does not work is explained › An unknown link is explained`. Run the same file; expected failure: the text "This link no longer works…" is not shown.
- [x] 10.4 Implement it: `src/app/share/LinkScreen.tsx` for the three link refusals.
- [x] 10.5 Write the failing e2e tests `A reader's board is read-only › A reader's gesture changes nothing` and `› A reader still follows the changes of the owner` (spec `online-client`). Run the same file; expected failure: the reader page holds two Post-its (the local gesture applied before the server refused it).
- [x] 10.6 Implement it: wire the reader's read-only state of 9.2 without the banner.

## 11. The Share dialog

- [x] 11.1 Write the failing e2e tests `The Share button opens the Share dialog › The owner opens the Share dialog`, `› A guest sees no Share button`, `› A local document has no Share button`. Run the same file; expected failure: no button named "Share" (`› A guest sees no Share button` and `› A local document has no Share button` pass at once: guards, say so).
- [x] 11.2 Implement it: `assets/pictos/ui-share.svg` (Lucide `share-2`, ISC, listed in `assets/README.md` and `assets/pictos/README.md`), the Share button in the top bar for a signed-in owner (`topBar.ts`, `BoardPage.tsx`), `src/app/share/ShareDialog.tsx` (no import of `links.ts`: `BoardPage` passes it `read`, `set`, `regenerate` built on `src/app/collab/links.ts` and `copy` built on `navigator.clipboard`, design D7), the current page ticked for a link not yet made.
- [x] 11.3 Write the failing e2e tests `Copy link puts the link on the clipboard › Copy link puts the guest link on the clipboard`, `› The reader link is another address`, `› Copy link is disabled without a page`, `› The last page of a link cannot be unticked`, `› Ticking a page shares it with the joined guest` (`watchClipboard` of `e2e/helpers/clipboard.ts`). Run the same file; expected failure: the clipboard stays empty after Copy link, Copy link stays enabled, the last checkbox stays enabled.
- [x] 11.4 Implement it: Copy link (create when needed, `navigator.clipboard.writeText`, "Link copied"), the checkboxes setting the pages at once, Copy link disabled without a page, the last checkbox of an existing link disabled (design D7).
- [x] 11.5 Write the failing e2e test `New link stops the old one › A new link ends the board of the old link's guests`. Run the same file; expected failure: no button "New link" acts (the clipboard keeps the old token).
- [x] 11.6 Implement it: New link with its confirmation, the new address on the clipboard.

## 12. Undo, rights in the page, export

- [x] 12.1 Write the failing e2e test `Sharing is not an undo step › Undo after sharing undoes the gesture before` (Cmd/Ctrl+Z then Cmd/Ctrl+Shift+Z, the links read back through the page routes). Run the same file; expected: passes at once if the dialog never reaches the gateway (commit it with the Red as a guard and say so), else fails on the Post-it count.
- [x] 12.2 Implement it only if 12.1 failed: keep the Share dialog's gestures out of the gateway and its keyboard shortcuts.
- [x] 12.3 Write the failing e2e tests `The page list of a guest or a reader offers no page operation › A guest's page list holds the shared pages only`, `› A guest switches between its shared pages`, and `A guest or a reader has no access to the document settings › A guest sees no document settings`. Run the same file; expected failure: the guest's page list shows the "..." buttons and the row "Create a new page", and the Properties button is shown (`› A guest switches between its shared pages` may pass at once since the guest's document holds the shared pages only: a guard, say so).
- [x] 12.4 Implement it: `PageControl` without page operations for a guest or a reader, Properties, the settings panel button and the presentation panel button hidden (design D7).
- [x] 12.5 Write the e2e tests `A participant who joined by a link never exports › A guest of a link cannot export` and `› A reader of a link cannot export`. Run the same file; expected: pass at once through the existing rule of `online-client` (commit as guards and say so) or fail on the Export button enabled.
- [x] 12.6 Implement it only if 12.5 failed.

## 13. Languages

- [x] 13.1 Write the failing Vitest test `The screens of a link are named in both languages › The sharing words are in both dictionaries` (the keys `share.*`) in `src/i18n/i18n.test.ts`, and the e2e tests `The Share dialog is named in both languages › The Share dialog is written in English`, `› The Share dialog is written in French`, `› The confirmation of a new link is written in both languages`, `The screens of a link are named in both languages › The name screen is written in both languages`, `› The screen of a link that no longer works is written in both languages`. Run `npm run test:unit -- src/i18n` and the e2e file; expected failure: the French dictionary lacks the `share.*` keys, and the French screens show the English texts.
- [x] 13.2 Implement it: the `share.*` keys in `src/i18n/` (fr, en) with the texts of the spec; the name and link screens through `screenLanguage`, the dialog through the document's language.

## 14. Whole suite

- [x] 14.1 Run `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core`, `npm run test:unit` and the full `npm run test:e2e`; fix what fails without weakening any test.

## 15. Documentation

- [x] 15.1 Write the decision record `docs/decisions/NNNN-guest-links.md` (next free number, D1 to D11 of design.md, the owner points of its Open Questions, the deployment note on access logs and query strings, the rule that presence and facilitation messages go through the view, the command `board-server link`), and its row in `docs/decisions/README.md`.
- [x] 15.2 Update `AGENTS.md` (Layers: `src/app/share/`, `/links` only from `src/app/collab/`; Commands: a link in `npm run dev:online` is `&guest=<token>` once an owner made one, the address roles stay under trust; `board-server link --config <path> <board> <guest|reader>` for `scripts/collab-measure.ts`) and the `README.md` section of the online mode if it names `role=guest`.

## 16. A guest's ids (review fix)

- [ ] 16.1 Write the failing server test `A guest changes the slides of its own frames only › A guest cannot reuse the id of a shape of another page` in `crates/board-server/tests/rights.rs` (the put of the id of the frame of "Today" on "Target" with its slide, then the delete of that id with its slide removed), and the unit test of the slides rewrite in `rights.rs` (a frame id held by an unshared page and a shared page: the guest's delete on the shared page keeps its slide). Run `cargo test -p board-server rights`; expected failure: the put is numbered instead of `forbidden`, the presentation loses the frame of "Today", the rewrite drops the slide.
- [ ] 16.2 Implement it: `allowed` refuses a guest's put whose id a page other than its target page holds; `guest_slides` removes a slide only when no page outside the shared ones holds its frame.
