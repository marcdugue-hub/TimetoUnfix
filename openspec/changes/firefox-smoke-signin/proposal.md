# Proposal

## Why

The end-of-batch check on `main` 3f10467d saw the Firefox smoke (`npm run test:smoke`) fail: "A guest moves a Post-it in every browser" timed out after 30 s waiting for the "Sign in with Google" link (`e2e/helpers/auth.ts:144`, the click of `signIn`), and the apply of `cross-browser-smoke` (#244) saw the same timeout once (issue #299).

The investigation of this proposal found the root cause in the product, not in the test: **when the server refuses a join, it sends the error frame and a Close frame, then drops the TCP connection at once, without waiting for the client's Close (the WebSocket closing handshake is never completed). Firefox then loses the error frame in about four refusals out of ten**: the page never learns `sign-in-required`, takes the closed connection for a lost one, and reconnects with its backoff (0.5, 1, 2, 4, 8 s, design D3 of `online-client`). Each attempt draws again; a page that loses three or four in a row shows the sign-in screen after 10 to 20 s or more, and the first test of a Firefox worker, which already spends 7 to 11 s of its 30 s on the browser launch and the first page under load, runs out of time.

Evidence (details in design, Context):

- A direct measure, 200 refused owner joins per browser against a signed-in `board-server` from a page of the server's origin: Firefox lost the error frame 76 times out of 200, every close `wasClean = false`; Chromium 0/200, WebKit 0/200.
- The same measure against the server patched to wait for the client's Close after its own (temporary, reverted): Firefox 0/200, Chromium 0/200, WebKit 0/200, every close clean.
- A trace of the failure, reproduced in `npm run test:smoke -- --workers=12` (9, 9 and 7 failures in 3 runs, among them 4 on the click of "Sign in with Google"): the page loaded, read `/auth/session`, then opened `ws://localhost:<port>/board/<name>` five times (at +0, +1.6, +3.6, +7.7, +15.7 s), every one closed `CLOSE_NO_STATUS` with no frame received, until the test timeout.
- An instrumented test (diagnostic only, not kept) logging the WebSocket events of a page that waits for the link: 8 of 25 refused attempts in Firefox closed with no frame; the link appeared 0.8 s after the context in the clean cases and up to 11.4 s after it when two or three attempts were lost.
- At the default 8 workers, 4 full runs of `npm run test:smoke` passed (42/42), with Firefox tests between 2.2 and 20.3 s: the same draw, under the 30 s budget most of the time.

A guest joining by a link that does not work goes through the same refusal (`link-invalid`, `link-revoked`, `no-shared-page`) and has the same defect. Real Firefox users meet it too: an owner without a session waits seconds for the sign-in screen instead of seeing it at once.

## What Changes

- **The server completes the closing handshake of a connection it refuses.** After the error frame and its Close frame, it waits for the client's Close (bounded by a short deadline, so that a silent client cannot hold the task) before dropping the connection, for both refusal paths of a join: the owner join without a valid session (`sign-in-required`) and a join refused by `join` (`link-invalid`, `link-revoked`, `no-shared-page`, `board-full`, `too-many-boards`, `not-owner`, `in-trash`).
- **A test that fails on the defect.** In `e2e/cross-browser.spec.ts`, so that it runs in Chromium and, under the smoke, in Firefox and WebKit: a page opens twenty new boards without a session, one after the other, and must each time show the sign-in screen after exactly one WebSocket connection; the same for twenty openings of a guest link that does not work. With a loss rate of about 0.38 per attempt, the old server passes such a test in Firefox with a probability of about 0.62^20 ≈ 7·10⁻⁵. A server test in `crates/board-server/tests/` checks the handshake itself at the protocol level, deterministically.
- No timeout raised, no retry, no skip or fixme. The helper `signIn` and the smoke scenarios are unchanged.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `online-client`: ADDED requirement "A refusal of the server reaches the page at its first connection", with two scenarios that hold in every browser of the smoke.

## Impact

- Server: `crates/board-server/src/lib.rs` (`refuse` and the error path of `participate`, one shared closing function), a test in `crates/board-server/tests/`.
- Tests: two scenarios in `e2e/cross-browser.spec.ts`, possibly a small helper counting the WebSocket connections of a page.
- No change to the page, the protocol messages, the `HostAdapter`, the document format or the configuration file.
- Docs: decision record `docs/decisions/0129-firefox-smoke-signin.md` and its row in `docs/decisions/README.md`.
