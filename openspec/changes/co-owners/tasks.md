# Tasks

Strict TDD (AGENTS.md, Workflow; `.agents/skills/opencode-batch/scripts/tdd-protocol.md`): each "Write the failing test" task is committed alone with its `Red:` line after it was seen failing for the right reason (an assertion on a status, a code, a row, a frame or an element; never a compile error: a test that needs a symbol not written yet comes with a stub returning a neutral value in the test commit); each "Implement" task is committed alone with its `Green:` line. A test that passes at once is committed as a guard and the Red line says so. Test names are `<Requirement> › <Scenario>` exactly as in the delta specs. Every right is checked by the server (design D3): the page tests come after the server tests that prove the refusal.

Test level (design D7): a scenario whose THEN is about the server is tested by `cargo test -p board-server --test owners` (new `crates/board-server/tests/owners.rs`); a scenario whose THEN is about the page by Playwright (`e2e/co-owners.spec.ts`). Test addresses use `example.test` only.

# Part A: the server

## 1. Reading and adding owners

- [x] 1.1 Write the failing tests `An owner adds a co-owner by e-mail › An owner adds a whitelisted address`, `› An address outside the whitelist is refused`, `› Adding an owner twice keeps one entry`, `› Only an owner of the board changes its owners` and `› The address of a co-owner is neither stored nor logged` in `crates/board-server/tests/owners.rs` (helpers `add_owner`, `read_owners`, `remove_owner` on the signed-in `Owner` of `tests/common/links.rs`, sending the session cookie, `X-CSRF-Token` and the `Origin` of `public_url`, plus variants without the token or with another `Origin`; the owner list read through `GET` and checked against `document_owners` with `count`; files with `data_files`/`holds`; the log lines of a `Process`). Run `cargo test -p board-server --test owners`; expected failure: `POST /board/a/owners` answers 405 or 404 (the tests assert 200, 400 `not-whitelisted`, 403 `forbidden`), and no `owner-added` event is logged.
- [x] 1.2 Implement it: `store.owners(document)`, `store.add_owner(document, caller, email_hash, admin)` (design D1: the caller re-checked in the transaction, the account found or created with an empty name, appended at `MAX(rank) + 1` unless listed); new `crates/board-server/src/owners.rs` with `GET` and `POST /board/{name}/owners` (design D3: `owner_request`, `whitelist.holds`, 400 `not-whitelisted`, 400 `bad-request`, 403 `forbidden`, `Cache-Control: no-store`, the list with `id`, `name` or `null`, `creator`, `you`), the log event `owner-added` (board only); the routes in `lib.rs`.
- [x] 1.3 Refactor: move `owner_request` and `answer` from `links.rs` to `session.rs` and use them from both modules (run `cargo test -p board-server`, all green).
- [x] 1.4 Write the failing test `› A board made before sign-in keeps the admin` (a data directory seeded by a server without owner accounts, as the test `A board has a list of owners › The admin owns the boards made before sign-in` of `tests/owner.rs` does). Run `cargo test -p board-server --test owners`; expected failure: the list holds B alone and A's join gets `not-owner`.
- [x] 1.5 Implement it: in `add_owner`, a document without a list first gets the admin entry's account at rank 0 (created from `whitelist.admin()` with an empty name when it never signed in), design D1.

## 2. The name of an added owner

- [x] 2.1 Write the failing test `A board has a list of owners › An owner added before its first sign-in takes the provider's name` in `crates/board-server/tests/owners.rs` (A adds B before B signs in; B signs in through the fake provider as "Bea Example"; `session_of` for B's cookie and A's `read_owners`). Run `cargo test -p board-server --test owners`; expected failure: the session's name and the list's name stay empty (`""` or `null`), not "Bea Example".
- [x] 2.2 Implement it: `owner_signed_in` sets the name of an account whose name is empty.

## 3. Removing owners

- [x] 3.1 Write the failing tests `An owner removes an owner › A co-owner removes the creator`, `› The last owner cannot be removed`, `› An account outside the list cannot be removed`, `› Only an owner of the board removes its owners` (three whitelisted owners) and `› Two owners who remove each other at once leave one owner` (both `DELETE` sent together with `tokio::join!`) in `crates/board-server/tests/owners.rs`. Run `cargo test -p board-server --test owners`; expected failure: `DELETE /board/a/owners/<id>` answers 404 or 405 without the code (the tests assert 200 with B alone, 400 `last-owner`, 404 `no-owner`, 403 `forbidden`, exactly one 200), and A still joins as owner.
- [x] 3.2 Implement it: `store.remove_owner(document, caller, id)` (design D2: caller re-checked, `no-owner`, `last-owner` and the delete in one transaction, no renumbering), `DELETE /board/{name}/owners/{id}` in `owners.rs`, the log event `owner-removed` (board only).
- [x] 3.3 Write the failing test `› A removed owner is closed` (B's upload key taken from its welcome and used on `POST /board/a/media` after the removal). Run `cargo test -p board-server --test owners`; expected failure: B receives no `not-owner` frame and stays connected (a patch of A still reaches it), and the upload is accepted.
- [x] 3.4 Implement it: `Participant.owner` (the account id of a signed-in owner) set at the join; after a removal is committed, under `hub.boards` then the room lock (the order of `join`), the participants of that id receive `not-owner` and are removed, which drops their upload keys (design D2, as `link-revoked` does).

## 4. Equal rights and the creator's quota

- [x] 4.1 Write the tests `Every owner has the same rights › A co-owner manages the links` and `› A co-owner's image counts against the creator` in `crates/board-server/tests/owners.rs` (per-entry `quota_bytes` in the whitelist of the configuration; uploads through the helpers of `tests/media.rs`, moved to `tests/common` in this commit if needed). Run `cargo test -p board-server --test owners`; expected: they pass at once, because `is_owner` already follows the list and `put_media` already counts against rank 0 (code of `owner-auth` and `guest-links`, design D4): commit them as guards and say so in the Red line; if one fails, it fails on the status or on `quota-exceeded`, and is fixed test-first.
- [x] 4.2 Write the failing test `› A removed creator still carries the board's images` (a configuration whose admin entry is C, neither A nor B, and a `snapshot_seconds` long enough that no snapshot happens during the test). Run `cargo test -p board-server --test owners`; expected failure: B's upload is accepted (it counts against the admin C, because `documents.owner` is still empty) instead of `quota-exceeded`.
- [x] 4.3 Implement it: `remove_owner` records the rank-0 account in `documents.owner` before deleting it (design D4: `UPDATE … WHERE owner = ''`, or the empty document stored at seq 0 with that owner when not stored yet).

## 5. The page's calls, and the stop point of Part A

- [x] 5.1 Write the failing Vitest tests of `readOwners`, `addOwner`, `removeOwner` in `src/app/collab/owners.test.ts` (a fake `fetch`: method, address `/board/<name>/owners…`, `X-CSRF-Token`, `credentials: 'same-origin'`, JSON body `{email}`; the answer read; a refused answer gives its code), the test commit adding `owners.ts` whose functions return `null` without calling `fetch`. In the same commit, the rule "names `/owners` in `src/app/collab/` only" of `src/layering.test.ts` (design D8; it passes at once on the current tree: say so in the Red line). Run `npm run test:unit -- src/app/collab/owners.test.ts`; expected failure: the fake `fetch` is never called.
- [x] 5.2 Implement it: `src/app/collab/owners.ts`.
- [x] 5.3 Stop point of Part A (no code): run `npm run lint:rust`, `npm run test:core`, `npm run test:unit`, and `npx playwright test e2e/owner-auth.spec.ts e2e/guest-links.spec.ts --project=chromium`; all green. Tick sections 1 to 5 (`docs:` commit).

# Part B: the page

## 6. The owners section of the Share dialog

- [x] 6.1 Write the failing e2e tests `The Share dialog lists the owners › The owner sees the owners of its board` and `› An owner adds a co-owner from the Share dialog` in `e2e/co-owners.spec.ts` (a server of its own with the fake provider and two whitelisted addresses, `startSignedIn`; A and B in separate browser contexts; helpers `e2e/helpers/owners.ts`: `ownersSection`, `addOwner`, `removeOwner`). Run `npx playwright test e2e/co-owners.spec.ts --project=chromium`; expected failure: no group named "Owners" in the Share dialog.
- [x] 6.2 Implement it: the owners section of `ShareDialog.tsx` (design D5: list, "(you)", "Not signed in yet", the field and Add, disabled while blank), the props `readOwners`, `addOwner`, `removeOwner` given by `BoardPage.tsx` from `src/app/collab/owners.ts`, the English and French keys.
- [x] 6.3 Write the failing e2e test `› An address outside the whitelist is explained`. Run the same file; expected failure: the text "This address is not on the list of owners of this server." is not shown.
- [x] 6.4 Implement it: the refusal message of design D5, the field kept.
- [x] 6.5 Write the failing e2e tests `› An owner removes a co-owner from the Share dialog` and `› An owner who removes itself leaves the board`. Run the same file; expected failure: no button "Remove" on B's row (or no confirmation "Remove this owner from the board?").
- [x] 6.6 Implement it: Remove with its confirmation, disabled for the only owner; the dialog closes when the page shows the screen of a board of another owner.

## 7. Undo

- [x] 7.1 Write the failing e2e test `Managing owners is not an undo step › Undo after adding an owner undoes the gesture before` in `e2e/co-owners.spec.ts` (Post-it placed, B added, dialog closed, Cmd/Ctrl+Z then Cmd/Ctrl+Shift+Z; the list read through the page's route with `readOwners` of the helpers). Run the same file; expected: passes at once (no gesture of the section reaches the gateway, design D6): commit as a guard and say so; a failure would be the Post-it not removed by the undo.
- [x] 7.2 Implement it only if 7.1 failed.

## 8. Both languages

- [x] 8.1 Write the failing tests `The owners section of the Share dialog is named in both languages › The owners section is written in English`, `› The owners section is written in French`, `› The confirmation of a removal and an owner not signed in yet are written in both languages` in `e2e/co-owners.spec.ts` (the document language set as `e2e/guest-links.spec.ts` does for the Share dialog), and `› The owner words are in both dictionaries` in `src/i18n/i18n.test.ts` (the `owners.*` keys listed). Run `npx playwright test e2e/co-owners.spec.ts --project=chromium -g "both languages"` and `npm run test:unit -- src/i18n`; expected failure: the French texts are missing (6.2 may have written only English placeholders in `fr.ts`); if 6.2 already wrote both, commit as guards and say so.
- [x] 8.2 Implement it: the French texts of `src/i18n/fr.ts`.

## 9. Documentation and gate

- [x] 9.1 Write the decision record `docs/decisions/0113-co-owners.md` (design D1 to D6, the constraint for #249: "Shared with me" is rank > 0 and deleting checks `is_owner`; the owner points) and its row in `docs/decisions/README.md`.
- [ ] 9.2 Run `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core`, `npm run test:unit`, and the full `npm run test:e2e`; all green. Tick every task (`docs:` commit).
