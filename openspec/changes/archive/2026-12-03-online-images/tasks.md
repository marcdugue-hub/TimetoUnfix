# Tasks

Strict TDD (AGENTS.md, Workflow): each "Write the failing test" task is committed alone with its `Red:` line after it was seen failing for the right reason (an assertion or a missing route/field, not a compile error of the test itself: add the minimal stub signature in the test commit only when Rust needs it to compile, as `tdd-protocol.md` allows); each "Implement" task is committed alone with its `Green:` line. Test names are `<Requirement> › <Scenario>` exactly as in the delta specs.

## 1. The pipeline is idempotent (board-file)

- [x] 1.1 Write the failing test `The server checks every uploaded image by its content › A prepared image uploaded again keeps its id` at the codec level in `crates/board-file/tests/idempotent.rs`: `prepare(prepare(x).bytes) == prepare(x)` for a PNG with text chunks, a JPEG with Exif, and an SVG with a script, a gradient reference and escaped text. Run `cargo test -p board-file --test idempotent`; expected: passes or fails on an assertion naming the file whose bytes changed. If it passes at once, commit it as a guard and say so in the commit.
- [x] 1.2 Implement it: make the sanitizer's output stable on its own output (only if 1.1 failed).

## 2. Configuration (board-server)

- [x] 2.1 Write the failing test `Every limit comes from the configuration file › The image limits take their defaults` in `crates/board-server/tests/config.rs` (and an unknown-field check of `admin_quota_byte` misspelt). Run `cargo test -p board-server --test config`; expected failure: the fields do not exist (an assertion on `Config::parse` of a file that sets them, which is refused as unknown).
- [x] 2.2 Implement it: fields `admin_quota_bytes`, `owner_quota_bytes`, `media_gc_seconds`, `media_grace_seconds` with their defaults in `config.rs`, documented in `board-server.example.toml` and `board-server.docker.toml` if it lists fields.

## 3. Upload key and authorisation

- [x] 3.1 Write the failing tests `Only a joined owner or guest uploads an image › An owner uploads a PNG`, `› A guest uploads an image` and `› A reader's welcome carries no upload key` in a new `crates/board-server/tests/media.rs` (HTTP helper in `tests/common`). Run `cargo test -p board-server --test media`; expected failure: the welcome has no `upload` field / the route answers 404.
- [x] 3.2 Implement it: `getrandom` dependency (and its row in `crates/board-core/tests/layering.rs`), key drawn per owner or guest join, kept in `Participant`, sent as `upload` in the welcome; route `POST /board/{name}/media` with the body limit of D3; preparation by `board_file::image::prepare`; `media` and `document_media` tables (schema version 2 migration); 201 / 200 answers.
- [x] 3.3 Write the failing tests `› An upload without a key is refused`, `› The key of another board is refused` and `› The key of a participant who left is refused`. Run `cargo test -p board-server --test media`; expected failure: status 201 instead of 403 (if 3.2 already refuses, commit as guards and say so).
- [x] 3.4 Implement it: the lookup of the key among the participants of the room named by the path, 403 `forbidden` otherwise.

## 4. Content checks on the server

- [x] 4.1 Write the failing tests `The server checks every uploaded image by its content › The text chunks of an uploaded PNG are stripped`, `› A text declared as a PNG is refused`, `› A GIF is refused`, `› An upload over 20 MiB is refused`. Run `cargo test -p board-server --test media`; expected failure: the media GET route answers 404 / the refusal status or code differs.
- [x] 4.2 Implement it: error mapping of `ImageError` (413/415/422 with JSON codes), the oversize body answered `too-large`; a minimal `GET /media/{id}` returning the stored bytes.
- [x] 4.3 Write the failing tests `› An uploaded SVG is sanitized by the allow-list`, `› An SVG whose style loads an outside resource is refused`, `› An SVG that declares an entity is refused`, `› The same bytes are stored once`, `› A prepared image uploaded again keeps its id` (server level). Run `cargo test -p board-server --test media`; expected failure: assertions on the served bytes or the row count (commit as guards if the pipeline of 4.2 already gives them, and say so).
- [x] 4.4 Implement what 4.3 needs (dedupe by id with an added link, no second row).

## 5. Serving

- [x] 5.1 Write the failing tests `Images are served with their checked type and a long cache › A stored JPEG is served as a JPEG with a long cache`, `› A stored SVG is served under a restrictive policy`, `› An unknown image is not found`, `› A page of another origin reads an image`. Run `cargo test -p board-server --test media`; expected failure: missing headers.
- [x] 5.2 Implement it: the id check `^[0-9a-f]{64}$`, `Content-Type` from the stored `mime`, `Cache-Control`, `ETag`, `X-Content-Type-Options`, the media policy, `Cross-Origin-Resource-Policy`, CORS on both media routes with the `OPTIONS` preflight; the web page policy not sent there.

## 6. Quotas and free disk

- [x] 6.1 Write the failing tests `Uploads stay within the quota of the document's owner and the free disk › An upload beyond the quota is refused`, `› An image already counted is not counted twice`, `› A guest's upload counts against the owner of the document`. Run `cargo test -p board-server --test media`; expected failure: 201 instead of 507.
- [x] 6.2 Implement it: `owner` column, usage per owner over `document_media`, `quota_of(owner)` (admin for `''`, plus a unit test that another owner gets `owner_quota_bytes`), check and insert under one lock, log `upload-refused` and `quota-high`.
- [x] 6.3 Write the failing test `› An upload under the minimum free disk is refused`. Run it; expected failure: 201 instead of 507.
- [x] 6.4 Implement it: free space of the data directory minus the size against `min_free_disk_gb`, for new bytes only.

## 7. Garbage collection

- [x] 7.1 Write the failing tests `Unused images are collected › An image no document names is collected`, `› An image a stored document names is kept`, `› An image named by a board in memory is kept`, `› An image deleted from its board is collected after the delay`. Run `cargo test -p board-server --test media`; expected failure: the first and the last still served after the delay.
- [x] 7.2 Implement it: links written at each document write, the periodic task of D7, `media-collected` log, links of documents that no longer name a media removed.
- [x] 7.3 Refactor: move the media routes and store code into `crates/board-server/src/media.rs` if `lib.rs` grew past its current shape; `npm run lint:rust`.

## 8. The page: addresses, transport, sharing

- [x] 8.1 Write the failing Vitest tests of `mediaAddresses` in `src/app/collab/media.test.ts` (ws → http, wss → https, query dropped, name kept encoded). Run `npx vitest run src/app/collab/media.test.ts`; expected failure: the module does not export `mediaAddresses` (create the empty module in the test commit if the import must resolve).
- [x] 8.2 Implement it: `src/app/collab/media.ts`; add it to `src/layering.test.ts` if that test enumerates modules.
- [x] 8.3 Write the failing Vitest tests of the client in `src/app/collab/client.test.ts`: the welcome's `upload` key is kept and given to the sharing hook; a reader's sharing answers `forbidden` without a request; after a welcome naming an asset the gateway does not hold, the fake transport is asked to download it once; a downloaded asset whose id differs is discarded. Run `npx vitest run src/app/collab/client.test.ts`; expected failure: assertions on the fake transport calls.
- [x] 8.4 Implement it: `BoardTransport.upload` / `download` in `src/host/online.ts` (web host with `fetch`), `UploadAnswer`, `OnlineGateway.setSharing`, the missing-asset fetch (once per id, at most 4 at a time, retried at the next welcome).
- [x] 8.5 Write the failing Vitest test of `refusalKey` for the new reasons and the dictionaries holding `error.imageQuota`, `error.imageDisk`, `error.imageForbidden`, `error.imageUnreachable` in both languages. Run `npm run test:unit`; expected failure: missing keys.
- [x] 8.6 Implement it: the reasons in `src/app/board/image.ts`, the texts of `src/i18n/en.ts` and `src/i18n/fr.ts` (spec `i18n`).

## 9. The page: e2e sharing (shared server on 7171)

- [x] 9.1 Write the failing e2e tests in `e2e/online-images.spec.ts`: `An image added to an online document is sent to the server first › An imported PNG appears on the other participant's page`, `› A guest's image appears on the owner's page`, `› An SVG reaches the other page sanitized`, `› A page that is not online sends no image`. Run `npx playwright test e2e/online-images.spec.ts --project=chromium`; expected failure: the second page shows the placeholder (picture not loaded).
- [x] 9.2 Implement it: the gateway awaits the upload between `addImageAsset` and `placeImages` for the button, the drop, the paste of pictures and the cards; the redraw after a fetched asset.
- [x] 9.3 Write the failing e2e test `› Importing in an online document is one undo step` (undo and redo on both pages). Run it; expected failure: an assertion on the second page after the redo, or a guard if 9.2 already gives it (say so in the commit).
- [x] 9.4 Implement what 9.3 needs.
- [x] 9.5 Write the failing e2e tests `The page fetches the pictures of the board from the server › A participant who joins later sees the images`, `› A picture altered on the way is not shown`, `› A picture is fetched once`, `› The images come back after a reconnection` (the last with `installLink` of `e2e/helpers/link.ts`). Run them; expected failure: placeholder or request count.
- [x] 9.6 Implement what 9.5 needs.

## 10. The page: refusals (dedicated servers)

- [x] 10.1 Write `e2e/helpers/server.ts` (start `target/debug/board-server` with a temporary config and data directory on a free port, wait for `/healthz`, stop by its PID) and the failing e2e tests `An image the server refuses is not placed › An image beyond the quota shows a message`, `› An image under the minimum free disk shows a message`, `› An image that cannot be sent shows a message` (`page.route` aborting the media POST), `› A reader cannot add an image`, `› A refused image does not stop the others`. Run `npx playwright test e2e/online-images.spec.ts --project=chromium -g "refuses"`; expected failure: the shape is added or no alert line.
- [x] 10.2 Implement it: the refusal lines of the server codes, the discarded fresh asset, no step when every file is refused.
- [x] 10.3 Write the failing e2e tests `The online image refusals are named in both languages › The quota message is written in both languages`, `› The disk message is written in both languages`, `› The reader message is written in both languages`, `› The sending message is written in both languages`, `› A shown online refusal follows a change of language`. Run them; expected failure: the alert text (guards if 8.6 and 10.2 already give them, say so).
- [x] 10.4 Implement what 10.3 needs.

## 11. Served page under the policy

- [x] 11.1 Write the failing e2e test `The served page shares images under the content security policy › The served page shares an image under the policy` against the served server of `online-client` (port 7172). Run it; expected failure: the second page shows the placeholder or a policy violation is reported.
- [x] 11.2 Implement what it needs (only a directive of the page policy if a violation shows; record it in the decision).

## 12. Undo/redo, layering, docs, gate

- [x] 12.1 Undo/redo impact: confirm that no new gesture was added (the import, drop, paste and card gestures keep one step each, covered by 9.3); no new undo test beyond 9.3.
- [x] 12.2 Layering: `cargo test -p board-core --test layering` and `npx vitest run src/layering.test.ts` pass with `getrandom` and `media.ts` listed.
- [x] 12.3 Write `docs/decisions/NNNN-online-images.md` (next free number) and its row in `docs/decisions/README.md`: D1 to D11.
- [x] 12.4 Gate: `npm run lint`, `npm run lint:rust`, `npm run typecheck`, `npm run test:core`, `npm run test:unit`, `npx playwright test e2e/online-images.spec.ts e2e/online-client.spec.ts e2e/live-sync.spec.ts e2e/image-import.spec.ts --project=chromium`, then the full `npm run test:e2e`.
  - Coordinator, 2026-12-03: the full npm run test:e2e was not run (the run ends at 12:00); the gate ran the specs the change touches (online and image specs), the page change is limited to the online transport and the image placement of an online document, plus the language of a remote patch.
