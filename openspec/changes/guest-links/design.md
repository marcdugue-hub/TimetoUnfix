# Design

## Context

See proposal.md (Why). Current state, observed in the code after `owner-auth` (decision 0111):

- `crates/board-server/src/rights.rs`: `Role::from_query` reads `role` and `pages` from the join query; `Role::Guest(Option<Vec<String>>)` (no `pages` shares every page), `Role::Reader` has no page list. `allowed` refuses every page and document operation of a guest, and every patch of a reader, but accepts any `Slides` operation of a guest.
- `lib.rs` (`upgrade`): only the owner role is checked (session and `Origin`, unless `trust_address_roles`); a join with `role=guest` or `role=reader` is accepted from anyone. `join` sends every participant the whole document (`Room::welcome` → `wire_document`), and `receive` broadcasts every numbered patch unchanged to every participant (`Room::broadcast`).
- `store.rs` is at schema version 3 (`meta`, `owners`, `identities`, `sessions`, `document_owners`). `session.rs` gives `drawn_token`, `cookie`, `current`, `same_origin`, and the CSRF check of `POST /auth/name` (design D4 of `owner-auth`).
- The page: `src/app/collab/client.ts` (`onlineAddress` passes `role` and `pages` along; `OnlineState` holds the owner refusals that end the connection), `src/app/collab/auth.ts` (the only caller of `/auth/`, layering test), `src/app/account/` (screens without network), `BoardPage.tsx` sets `exportRefusedRef` from the welcome role. A reader's page is not read-only today (the server refuses its patches).
- The presentation sequence (`Document.presentation`, `PatchOp::Slides { ids }`) is document-wide: the core amends the step that creates or deletes a frame with one `Slides` operation holding the whole new sequence (`editor_slides.rs`, `commit_slides`).
- No documents page exists yet (#249) and no "follow the facilitator" (#241).

## Goals / Non-Goals

**Goals:**
- An owner shares a board by a guest link or a reader link, on pages chosen one by one, and can regenerate each link.
- Every right of the brief enforced by the server: a guest or a reader never receives another page, a guest never changes what it may not.
- Participants join without an account; the guest's name stays out of the database and the logs.

**Non-Goals:**
- The Share button on the documents page (#249 does not exist yet): the Share dialog is a self-contained component (`src/app/share/ShareDialog.tsx`, props: board name, CSRF token, pages, language) that #249 mounts as is.
- Following the facilitator (#241), named cursors (#240), co-owner editing (#248), expiry dates or several links per kind, a password on a link.
- The desktop app: it has no online document and no link. No `HostAdapter` function is added: the clipboard is the browser's `navigator.clipboard.writeText`, the remembered name is the browser's `localStorage`, both in the web page only.

## Decisions

### D1. Two links per document, tokens kept in clear

Table `links (document TEXT, kind TEXT CHECK (kind IN ('guest','reader')), token TEXT UNIQUE, pages TEXT /* JSON array of page ids */, PRIMARY KEY (document, kind))`, schema version 4. A token is `session::drawn_token()` (32 bytes of the OS, base64url, 43 characters). Brief: "Links are long random tokens; an owner can regenerate a link (the old one stops working)".

The token is stored in clear, not hashed like a session token: the Share dialog must copy an existing link again at any time ("copies the link to the clipboard"), so the server has to give it back. A leak of the database gives the documents themselves anyway, which is what a link opens. Rejected: hashing and showing the link only once (a regenerate at every copy would end the links already sent). Owner point (accepted by the coordinator at review, to confirm by the owner): the tokens are kept in clear so that the dialog can copy a link again.

Lookup without a secret-dependent index: `store.links(board)` reads the (at most two) rows of the board, and the token of the join is compared with each in constant time (`session::same_secret(a, b)`: a hand-written XOR fold over the bytes, false at once only on a length difference, which is public; no new dependency). The board check comes with it: a token of another board is never compared. Nothing logs a token nor the query of a join (events `link-set` and `link-new` carry the board and the kind only; the `join` line keeps board, participant and count); the answers of the link routes carry `Cache-Control: no-store`.

### D2. Routes of the links

| Route | Method | Answer |
| --- | --- | --- |
| `/board/{name}/links` | GET | `{"guest": {"token": …, "pages": [ids]} \| null, "reader": … \| null}` |
| `/board/{name}/links/{kind}` | PUT | body `{"pages": [ids]}`; creates the link (new token) or sets its pages; answers the link |
| `/board/{name}/links/{kind}/new` | POST | draws a new token, keeps the pages; answers the link |

All three need the session of an owner in the owner list of `{name}` (`store.is_owner`) and the header `X-CSRF-Token` of that session. PUT and POST also need the `Origin` of `public_url` (the check of `/auth/name`, `session::same_origin`: an absent `Origin` is refused). The GET needs an `Origin` of `public_url` only when one is sent: a browser sends no `Origin` on a same-origin GET (Fetch standard), so requiring it would refuse the page itself; the custom header already makes a cross-site read need a CORS preflight, which the server never grants, and another site does not know the CSRF token. Otherwise 403 `forbidden`; a board that is not stored is `forbidden` too (nothing tells it apart). `pages` must be a non-empty list of ids the document holds now (the room when it is loaded, else the stored document), without duplicates, else 400 `bad-pages`. `{kind}` other than `guest` or `reader` is 404.

These are not `/auth/` routes: the page calls them from a new module `src/app/collab/links.ts` only (it takes `fetch` and the CSRF token as parameters, like `auth.ts`); `src/layering.test.ts` gains "names `/links` in `src/app/collab/` only".

### D3. The join by a link and the end of address roles

The address a link copies is `<origin>/?board=<name>&guest=<token>` or `&reader=<token>`: the page needs to know before joining whether to ask for a name, and the token alone does not say it. The server never trusts that word: the page sends `link=<token>` (and `name=<name>` for a guest), and the role comes from the token's row. A reader token opened as `guest=` asks for a name and still joins as a reader (the server ignores `name` for a reader).

`upgrade` reads the query: `link` present → the link of that board whose token matches in constant time (D1); none → `link-invalid` (an unknown token, or a token of another board); guest without a valid `name` (trimmed, 1 to 80 characters, the rule of the owner's display name) → `bad-name`. `link` absent → without `trust_address_roles`, the owner path of `owner-auth` whatever the `role` (so `role=guest` gets `sign-in-required`); with it, `Role::from_query` as today. A link participant needs no `Origin` check: it carries no cookie that another site could use.

`Role` becomes `Owner | Guest(Option<Vec<String>>) | Reader(Option<Vec<String>>)` (the reader gets its pages too); `Participant` gains `link: Option<String>` (the kind, so that a regenerate or a change of pages finds its participants) and `name: Option<String>` (the guest name, memory only). The welcome of a link participant gains `name` (a guest) and nothing else; the join log line is unchanged (no name).

The scenario `› A guest still joins by the address` of `owner-auth` keeps its name and its test, with its GIVEN moved to a server under `trust_address_roles` (OpenSpec keeps every scenario of a modified requirement); the new scenario `› A role in the address is ignored without trust` covers the server without trust.

### D4. The view of a guest or a reader (new `view.rs`)

Pure functions over the folded document, unit tested:

- `view_document(doc, shared) -> Document`: the pages whose id is in `shared` (all when `None`), in document order; the shapes and groups of those pages only; `presentation` filtered to the ids of shapes those pages hold; `assets` filtered to the assets those shapes name; settings, document colours and properties kept (the page needs them to draw; they are not editable, D7). Then `unfold`.
- `view_patch(patch, shared, doc_after) -> Patch`: keeps `Put`, `Delete`, `Order`, `Group`, `Ungroup`, `PageDelete`, `PageRename`, `PageBackground` of a shared page; keeps a `PageCreate` only when its page id is in the link's list (an owner's undo of the deletion of a shared page brings it back), with its index recounted among the shared pages of `doc_after`, and drops every other `PageCreate` (a new page is never shared until the owner ticks it); `PageMove` of a shared page with its index recounted among the shared pages of `doc_after`; `Slides` filtered as above against `doc_after`; keeps the document-level operations. Visibility is the id list of the link, never a lookup in the document, so a `PageDelete` filters the same before and after it applies.

`receive` and the welcome go through the view: `Room::broadcast` becomes a per-participant send of `numbered(from, seq, view_patch(…))` for a participant with a page list and of the patch itself for the others (an owner, and an address guest without `pages`), under the room lock as today. A filtered patch keeps its sequence number even when empty, so the page's order of patches stays whole. The cost is one filter per restricted participant and patch, on the server: no rendering, in line with the frugality rule.

A refused patch answers the participant's own view (`Room::refuse` uses the view). The welcome after a change of the link's pages is a full new welcome (the client already takes a second welcome as "the board back", `client.ts`).

Every message a participant of a link receives goes through its view: the welcome, the relayed patches, the board sent back after a refusal; the error frames carry a code only. Images are served by `/media/{id}`, where the id is the SHA-256 of the image (64 hex characters, `media.rs`): a participant learns only the ids its view names, and an id cannot be guessed. Later messages (presence #240, facilitation #241) SHALL go through the view as well: a cursor or a followed page on a page not shared is not sent to that participant (a constraint for those changes, written in the decision record).

Effective pages: the link's pages that the document still holds. When a patch leaves a link with none (an owner deleted its last page), every participant of that link gets `no-shared-page` and is closed, and a later join gets `no-shared-page`; the link's row keeps its ids (no write).

### D5. A guest's slides (`rights.rs`)

`allowed` gives `Slides` of a guest the check of the spec: with `old` the guest's view of the sequence, `new` its ids, `removed = old − new` must be frames deleted by the same patch, `added = new − old` must be shapes put by the same patch on a shared page and not held before it, and `new` without `added` must equal `old` without `removed` (same order). Accepted, the operation is rewritten before it applies: the full sequence without `removed`, each `added` id inserted after the nearest id that precedes it in `new` and is in the full sequence (at the start when none). The owners receive the rewritten full sequence; the guests their views. An undo of a guest's frame deletion (the frame put back, its slide at its old place) passes the same rule.

### D6. Regenerate and change of pages

Under the room lock when the room is loaded: a regenerate sends `link-revoked` to every participant whose `link` is that kind and removes it (its queue closes, its task ends, as a dropped participant does today); a change of pages sends each participant of that kind a new welcome of its new view and replaces its `Role` pages. When the room is not loaded, only the row changes.

### D7. The page

- `src/app/collab/client.ts`: `onlineAddress(search, page, name?)` passes `link` (from `guest` or `reader`) and `name`; `OnlineState` gains the link refusals `link-invalid`, `link-revoked`, `no-shared-page`, which end the connection like the owner refusals (no reconnect). A welcome with role `reader` turns the board read-only through `gateway.setReadOnly(true)` without the banner; the reconnect path keeps it read-only for a reader.
- `src/app/collab/guestName.ts`: `rememberedName(storage)` and `rememberName(storage, name)` over a `Storage`-like parameter, key `ttufx.guestName`, every access in try/catch (a blocked storage gives an empty field). Vitest.
- `src/app/share/` (new, types only, no network, like `src/app/account/`): `ShareDialog.tsx` (kind radio group, page checkboxes, Copy link, New link with a confirmation, "Link copied" status; it receives functions `read`, `set`, `regenerate`, `copy` from `BoardPage`), `NameScreen.tsx`, `LinkScreen.tsx`. The layering test gains "keeps the share screens from the network".
- `BoardPage.tsx`: the Share button joins the top bar after Export for a joined owner whose welcome carries `account` (a signed-in owner; under `trust_address_roles` without a session there is no Share button, since the routes need a session); guest and reader pages hide Properties, the settings panel button and the presentation panel button; `PageControl` gets `pageOps: boolean` (false for a guest or a reader: no "..." button, no create row). The Present button stays: it shows only the slides of the shared pages.
- The Share dialog never sends an empty page list: for a link not made yet, unticking every page only disables Copy link; for an existing link, the checkbox of its last shared page is disabled (a link always shares at least one page; to stop a link the owner makes a new one and does not send it).
- The legend: the brief lists the legend among the document properties a guest cannot reach. The legend is a shape of its page (spec `legend`, "The legend is a free shape of automatic size"), so a guest may insert, move or delete it on a shared page like any shape; what it cannot change is the legend size of the document (a text size, refused by the server today and hidden with Properties). Owner point.
- The name screen and the link screen use the browser's language (`screenLanguage`, as the sign-in screens); the Share dialog the document's language.
- Pictogram `assets/pictos/ui-share.svg`, Lucide `share-2` (ISC), added to `assets/README.md` and `pictos/README.md`.

### D7b. The operator's link (`board-server link`)

`scripts/collab-measure.ts` loads the Docker image, which refuses `trust_address_roles` (it listens on `0.0.0.0`) and has no signed-in owner. So that it keeps working, the binary gains one operator command: `board-server link --config <path> <board> <guest|reader>`. It opens the store of the configuration's data directory (WAL, so it runs beside a running server, through `docker exec`), stores the board as an empty document when it is not stored (no owner list, so it falls to the admin like a legacy board, change `owner-auth`), sets the link of that kind to share every page of the document when it has none (an existing link keeps its token and pages), prints the token alone on stdout and exits 0; anything else (unknown kind, a configuration that does not parse) prints the usage on stderr and exits 2. It logs nothing. The command uses `board-model` and the store only (`board-server` never reaches `board-core`). `collab-measure.ts` runs it in the container for the boards `one` and `load`, then gives `board-load` the address `?link=<token>&name=load`.

### D8. Referrer

The server adds `Referrer-Policy: no-referrer` to the files of the web page, beside the content security policy (`SetResponseHeader` on the fallback service): the link of a text opened from the board (`openExternal` → a new tab) would otherwise send the page address, token included, to that site.

### D9. Undo

Sharing is a setting of the server, not of the document: none of its gestures goes through the gateway, so none is a step of the history. One e2e test (`Sharing is not an undo step › Undo after sharing undoes the gesture before`) checks undo and redo around a share. The guest's own gestures stay undoable as before (author-scoped undo, change `author-undo`).

### D10. Tests

- Server scenarios (THEN about frames, rows, logs, headers) in `cargo test`: `crates/board-server/tests/links.rs` (routes, joins, regenerate, restart), `tests/view.rs` (welcomes and relayed patches), `tests/rights.rs` (slides), reusing `tests/common` (`config_signed_in`, `sign_in` with the fake provider of `owner-auth`). `view.rs` and the slides rule also get unit tests in their modules.
- Page scenarios in Playwright, `e2e/guest-links.spec.ts`: a server of its own per worker with the fake provider (`startFake`, `startSignedIn` of `e2e/helpers/auth.ts`), the owner signed in, guests and readers in fresh browser contexts; clipboard through `e2e/helpers/clipboard.ts`. A new helper `e2e/helpers/links.ts` (open the Share dialog, copy a link, open it as a visitor).
- Tests written before a route exists call it and assert the status (404 today), so the Red is an assertion, never a compile error; a test that needs a stub (`view_document` before it exists) adds, in the test commit, a stub returning the document unchanged.

### D11. Layering

No new crate: `layering.rs` unchanged (`board-server` keeps its dependencies; no new one). `src/layering.test.ts`: `/links` only from `src/app/collab/`, and `src/app/share/` without `fetch` nor `WebSocket`.

### D12. Choices made during apply

- The view of design D4 applies to the participants of a link only (`Participant.link` set). A guest or a reader of a trusted address (`trust_address_roles`, tests and local development) keeps receiving the whole document as before, so that the address-role tests keep their meaning (`tests/rights.rs`, `› A guest's patch on a page not shared is refused`, reads the board's second page after a refusal).
- The lookup of a join's link (D1, D3) runs in `join`, under the map of rooms, not in the upgrade: a regenerate or a change of pages writes the link first and then takes that lock, so a join that read the old token is always a participant when the revoke runs.
- The slides rewrite of D5 inserts an added slide after the nearest slide before it in the guest's ids that the full sequence holds, else **before the nearest slide after it**, else at the end (the design said "at the start when none"): the undo of a guest's deletion of its first visible frame then puts the slide back at its old place, after the slides the guest does not see.
- `POST /board/{name}/links/{kind}/new` for a link not made yet answers 404 `no-link` (the dialog never sends it: New link is offered for an existing link).
- A reader's page is read-only and sends nothing (spec `online-client`), so the scenario `live-sync` › "A reader's post-it disappears", which proved the refusal of a reader's patch in the page, can no longer happen: the delta `specs/live-sync/spec.md` rewrites its THEN (the reader page never shows the post-it and sends no patch) and gives the requirement "A refused patch gives its sender the board back" a second scenario, "A guest's post-it on a page not shared disappears" (an address guest under `trust_address_roles`, whose page holds every page), so that the refusal in the page stays covered. Owner point.
- `scripts/collab-measure.ts` waited for a log text the server no longer writes (`listening`); it now waits for the `start` event, found while running it for task 6.5.

## Risks / Trade-offs

- [Tokens in clear in the database] → D1; a stolen database is already a stolen document. Owner to confirm.
- [The token and the guest name in the address bar and in a reverse proxy's access log] → the server logs no query; the deployment notes of the decision record say to keep the proxy's access log off or without query strings (Caddy logs none by default).
- [Per-participant filtering on every patch] → linear in the participants of a board (20 by default) and the operations of a patch; no rendering.
- [A guest's slides rewritten by the server] → a guest's echo differs from what it sent only in slides it cannot see; the core takes the echo as a remote patch of its view.

## Migration

Schema version 4 adds `links`; an older server ignores it. Existing boards have no link. `e2e/live-sync/board-server.toml` and `scripts/dev-online.toml` keep `trust_address_roles = true`, so the address-role tests, `npm run dev:online` and `board-load` against a loopback server keep running unchanged (`board-load` takes any URL, `?link=<token>&name=load` included).

`scripts/collab-measure.ts` joins the Docker image with `?role=guest`; the image refuses `trust_address_roles` (it listens on `0.0.0.0`), so after this change its guests would get `sign-in-required`. This change keeps it working through the operator command of D7b (coordinator decision at review).

## Open Questions

Owner points (the simplest reading of the brief was taken; the owner confirms or changes):

- Tokens kept in clear so the dialog can copy a link again (D1); accepted by the coordinator.
- The presentation sequence: the brief gives a guest "no access" to it. The core adds the slide of a frame in the step that creates it, so refusing every `Slides` operation of a guest would refuse every frame a guest draws. Chosen (D5): a guest never edits the sequence (no presentation panel, no reorder), but the slide of a frame it creates or deletes follows the frame. Alternative: the server strips the guest's `Slides` operations, and the guest's frames are not in the presentation until the owner adds them.
- The legend stays a shape a guest may insert on a shared page; only the legend size is out of its reach (D7).
- The guest name is sent only back to its guest; who sees it comes with presence (#240).
- The Share button of the documents page comes with #249, which mounts `ShareDialog` as is; following the facilitator comes with #241.
- `board-server link` (D7b) creates the boards it names for the admin: an operator tool, not offered in the page.
