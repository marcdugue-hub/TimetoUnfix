# Proposal

## Why

Since `owner-auth` (decision 0111) the owner role needs a signed-in owner, but guests and readers still join by the address (`?role=guest&pages=…`): anyone who knows a board's name can edit it as a guest, and every guest receives the whole document, the names and content of the pages it was not given included. Issue #247 (epic #230) asks that an owner invite workshop participants with a link, without an account, and that every right of a guest or a reader be enforced by the server.

## What Changes

- **Share links, one per kind and document**: a document has at most one guest link (edit) and one reader link (read only). Each link carries a long random token (32 bytes from the OS, base64url) and the list of the pages it shares, chosen one by one. Only a signed-in owner of the document reads, creates, changes or regenerates its links, through new HTTP routes under `/board/<name>/links` protected like `/auth/name` (session, CSRF token, `Origin`; the GET checks `Origin` only when the browser sends one). Regenerating a link draws a new token: the old one stops working at once and the participants who joined with it are closed with `link-revoked`. A join's token is compared in constant time with the links of its board; no token is logged.
- **Share button** in the top bar of an owner's online board: a dialog to choose Guest (can edit) or Reader (view only), tick the pages shared, **copy the link** to the clipboard (browser API) and regenerate it. A new link shares the page the owner is on. Sharing is a setting of the server, not of the document: no undo step, nothing in the `.ttufx` file.
- **Joining by a link**: the link is `https://<host>/?board=<name>&guest=<token>` (or `&reader=<token>`); the page joins with `link=<token>`, and the server decides the role from the token alone. A guest page asks for a name first (prefilled with the name remembered in the browser), then joins; a reader joins at once. No account, no cookie. The guest's name is held in memory by the server for the time of the join (for presence, #240), never stored nor logged.
- **The end of address roles**: without `trust_address_roles` the server ignores `role` and `pages` of a join address: a join is an owner with a session, or a participant of a valid link, else `sign-in-required` (an unknown or old token gets `link-invalid`). Tests and local development keep the address roles under `trust_address_roles = true` (loopback only).
- **A participant sees only its pages**: the server sends a guest or a reader a view of the document that holds the shared pages only (names, shapes, groups, backgrounds, the slides of their frames, the assets their shapes name); it never sends the names nor the content of the other pages, in the welcome or in the patches it relays (an operation on another page is removed from the patch sent to that participant; page positions are counted among its pages). A patch that leaves a link without any of its pages closes that link's participants with `no-shared-page`.
- **Guest rights, by the server**: edit shapes and groups of the shared pages except locked ones (already enforced); never create, delete, rename, move or recolour a page, nor change the document colours, text sizes, settings, properties (already enforced); the presentation sequence: a guest's patch may only add or remove the slides of the frames it creates or deletes in the same patch, never reorder the slides (today any slides change of a guest is accepted). **No export** for guests and readers.
- **Reader rights**: see the shared pages, switch between them, no editing (the page turns read-only; the server already refuses every patch), no upload key, no export. Following the facilitator comes with the facilitation change (#241).
- **No referrer**: the server sends `Referrer-Policy: no-referrer` with the web page, so a link of a text opened from the board never carries the token away.
- **The page of a guest or a reader**: the page list shows the shared pages only and offers no create row nor row menu; Properties, document colours, text sizes (the legend size included) and the presentation panel are not offered (the legend itself stays a shape of the page, design D7); Export is disabled (as today).
- **Operator link**: `board-server link --config <path> <board> <guest|reader>` prints a link token, so that `scripts/collab-measure.ts` keeps loading the Docker image, which refuses address roles.
- New texts in English and French.
- Unchanged: the desktop app and local `.ttufx` files (no link, no online document), the patch format, the owner sign-in and the owner list.

## Capabilities

### New Capabilities

- `sharing`: the guest and reader links of a document (tokens, shared pages, regenerate), the Share dialog, joining by a link with a name, the filtered view of a guest or a reader, the server-side rules on slides and on links, and the screens of a link that does not work.

### Modified Capabilities

- `owner-auth`: guests and readers no longer join by the address; without `trust_address_roles` the role in the address is ignored.
- `sync-server`: the roles come from a session or a link; the store keeps the links (schema version 4).
- `online-client`: the join address carries the link; a reader's page is read-only.
- `pages`: the page list of a guest or a reader offers no page operation.
- `export`: a participant who joined by a link never exports.
- `i18n`: the Share dialog, the name screen and the link screens in both languages.

## Impact

- Code: `crates/board-server` (new `links.rs`: routes and token; new `view.rs`: the filtered document and patches of a participant; `rights.rs`: the slides rule; `lib.rs`: the join by link, the relay through the view; `store.rs`: schema version 4, table `links`; `main.rs`: the command `link`), `src/app/collab/` (new `links.ts`, the only module that calls `/board/<name>/links`; new `guestName.ts`; `client.ts`: the `link` and `name` of the join, the new refusals), new `src/app/share/` (Share dialog, name screen, link screens; no network call), `src/app/pages/PageControl.tsx`, `src/app/BoardPage.tsx`, `src/app/topBar.ts`, `src/i18n/` (fr, en), a new pictogram `assets/pictos/ui-share.svg` (Lucide `share-2`, ISC), `e2e/guest-links.spec.ts`, `crates/board-server/tests/links.rs`, `tests/view.rs` and `tests/binary.rs`, `scripts/collab-measure.ts`.
- Wire: join query `link=<token>` and `name=<guest name>`; join errors `link-invalid`, `bad-name`, `no-shared-page`, and `link-revoked` sent before a close; the welcome of a link participant gains `name`. Older pages ignore unknown fields.
- Dependencies: none new (`getrandom`, `base64`, `rusqlite` already in `board-server`). `layering.rs` unchanged (no new crate); `src/layering.test.ts` gains the rule for `src/app/share/` (types only).
- Deployment: none; links work on any server that signs its owners in. The documents page (#249) will reuse the Share dialog.
- Decision record: next free number (`guest-links`).
