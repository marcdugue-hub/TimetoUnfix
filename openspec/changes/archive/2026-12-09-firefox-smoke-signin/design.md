# Design

## Context

### The failure

`signIn` (`e2e/helpers/auth.ts`) clicks the link "Sign in with Google". The page shows it only once its online client has received the error `sign-in-required` from the server (`src/app/collab/client.ts`, `receive`; `src/app/BoardPage.tsx`, `online === 'sign-in-required'`). A connection that closes without that error is a lost connection for the client: it reconnects after `retryDelay(attempt)` (0.5 s doubling up to 10 s, `src/app/collab/backoff.ts`).

The server refuses an owner join without a session in `upgrade` (`crates/board-server/src/lib.rs`): `ws.on_upgrade(|socket| refuse(socket, "sign-in-required"))`, and `refuse` sends the error frame, sends `Message::Close(None)`, then returns, which drops the socket. The error path of `participate` (a join refused by `join`) does the same. The server never reads the client's Close: the closing handshake of RFC 6455 (section 7.1) is never completed, and the TCP connection ends while the client may still be answering.

### What was measured (2026-12-09, macOS, Playwright 1.64.0, worktree `ui-batch-2` at `origin/main` 3f10467d)

1. Full `npm run test:smoke` (ports `TTUFX_PORT=5191 TTUFX_SERVER_PORT=7181 TTUFX_SERVED_PORT=7183`, `--trace=retain-on-failure`), default 8 workers, 4 runs from a cold start of the servers: 42/42 every time; Firefox test durations 2.2 to 20.3 s, bimodal (most 3 to 6 s, some 11 to 20 s).
2. The same with `--workers=12` and a temporary diagnostic spec (removed), 3 runs: 9, 9 and 7 failures. The traces show two costs: the first test of a Firefox worker pays the browser launch (7.0 to 7.6 s), the first `newPage` (2.5 to 4.2 s) and the first navigation (2.5 to 4.8 s) inside its 30 s; and, in the failures on the sign-in click, the WebSocket of the board was opened five times (+0, +1.6, +3.6, +7.7, +15.7 s, the backoff), every attempt `CLOSE_NO_STATUS` with no frame received, `/auth/session` answered 200 in 1 ms, so the server was up and answering.
3. The diagnostic spec, logging every WebSocket event of a page waiting for the link: in Firefox 8 of 25 refused attempts closed with no frame received (5 of 17 pages hit at least one), each loss costing a backoff step; the link appeared 0.8 to 1.6 s after the context when no frame was lost, 3 to 11.4 s after it otherwise.
4. A direct measure (`node` script with Playwright, removed): one signed-in `board-server` (`startSignedIn`), one page per browser on its origin, 200 sequential `new WebSocket('/board/exp-<i>')` without a session, counting the closes that came without a message. Old server: Firefox 76/200 lost, all closes `1005 / wasClean=false`; Chromium 0/200 (14 unclean); WebKit 0/200. Server patched to read until the client's Close (5 s deadline) after its own Close: Firefox 0/200, Chromium 0/200, WebKit 0/200, all `1005 / wasClean=true`. The patch was reverted and the server rebuilt.

So the cause is the unfinished closing handshake on the server, revealed by Firefox, which drops the received but undelivered error frame when the connection fails during the close; load does not cause it, it only makes the browser launch eat more of the 30 s budget and the draw of several losses in a row fatal. The `keepLoopbackCookies` route of `auth.ts` is not involved: it runs only in WebKit.

## Goals / Non-Goals

**Goals:**

- A refused join reaches the page at its first connection in every browser: the page shows the sign-in screen or the link screen without reconnecting.
- A test that fails on the old server for that reason (and not on a timeout of its own), in Firefox, plus a deterministic protocol-level server test.
- `npm run test:smoke` passes every time, with no change to its timeouts.

**Non-Goals:**

- Closing a joined participant whom the server ends later (`close_owner`, `close_removed`, the removal from the list of owners, an account deletion): its task ends when its queue closes, without a Close frame. If Firefox loses that last error, the page reconnects once and that new join is refused through the fixed path, so the right screen still shows, one backoff step later. Left as is; noted in the decision record as a possible follow-up.
- Faster browser launch, a separate timeout for worker fixtures, or any change of the Playwright configuration.
- A close code or reason in the Close frame: the page reads the error message only; the Close stays `Close(None)`.

## Decisions

### D1. The server waits for the client's Close after its own, bounded by a deadline

One function of `crates/board-server/src/lib.rs` ends a refused connection: send the error frame, send `Close(None)`, then read the socket until the client's Close frame, an error or the end of the stream, at most `CLOSE_WAIT` (2 s), then drop. Both refusal paths use it (`refuse`, used by `upgrade`, and the `Err(code)` branch of `participate`).

- The deadline keeps a client that never answers from holding a task; a browser answers in milliseconds (measure 4).
- The wait holds nothing but its own socket task: no room, no lock, no connection slot and no per-owner counter. The owner refusal of `upgrade` happens before any room is touched; in `participate`, `join` has returned its error, so its lock of the rooms is released and its sender dropped, and the `Err` branch drops the queue and its `Arc` of the hub before it waits. The server has no connection slot or join counter that a refused socket takes (the limits of decision 0107 count boards and participants of a room, which a refused join never becomes). While waiting, `refuse` reads and discards every incoming frame: nothing is parsed, applied, relayed or logged, so a patch sent after a refusal changes nothing.
- The constant stays in the code rather than the configuration: it is a protocol detail, not a resource limit an operator tunes (the limits of decision 0107 stay as they are).
- Alternatives rejected: a fixed sleep before the drop (still racy, slower); a close code with the refusal (Firefox still loses frames if the TCP connection dies first, and the page would need a second channel to read); making the page treat a close without a message as a refusal (wrong for a real lost connection, which must reconnect, spec "The page reconnects and resynchronises"); raising the test timeout or retrying (forbidden by the brief, and it would hide a product defect that real Firefox users meet).

### D2. The browser test draws twenty refusals

The scenarios are probabilistic in the old server (loss ≈ 0.38 per attempt in Firefox), so each test draws twenty addresses in a row, and for each waits for the screen and asserts that the page opened exactly one WebSocket to the board (counted with `page.on('websocket')`, filtered on `/board/`, reset before each navigation). The twenty draws run in one page of one fresh context, navigated twenty times (a new document and a new connection each time; the owner scenario on a new board name each time): the first version, twenty fresh contexts, took about 32 s in Firefox under five workers with every assertion passing, and five contexts at a time did not fit either (a Firefox page took up to 3 s to create and 2 s to close under load), so both overran the 30 s budget of a test. One page takes about 5 s in Firefox. A fresh context per draw adds nothing to the draw: the context has no session and no cookie that the refusal depends on. Old server: the test passes with probability ≈ 0.62^20 ≈ 7·10⁻⁵ in Firefox, so its Red is reliable; Chromium and WebKit pass it before and after (the defect does not show there), and it still guards them.

The owner scenario uses the signed-in server of the worker (`startSignedIn`, already in `beforeAll` of `e2e/cross-browser.spec.ts`) and `boardPage`; the link scenario opens `linkAddress(server, board, 'guest', <a token that was never issued>)` and joins as "Bob" (`joinAs`), which the server refuses with `link-invalid`; the page must show the link screen of spec `sharing` ("This link no longer works. …").

### D3. A protocol-level server test

In `crates/board-server/tests/` (the closest existing file, or a new `closing.rs`): a raw TCP client performs the WebSocket upgrade of an owner join without a session by hand, reads the error frame and the Close frame, then checks that the server has not ended the TCP connection within `SILENCE` (`common::SILENCE`, 300 ms) while the client has not answered, and that it ends it once the client sends its masked Close. The old server ends it at once (read returns 0 bytes), so the test fails on an assertion, deterministically. The same for a join by a link with an unknown token (`link-invalid`, the `participate` path).

### D4. Commits

The server fix is a product change under the strict protocol: each test committed alone with its `Red:` line (the command and the failure seen), then the fix with its `Green:` line. No test-only fix is needed: the smoke scenarios and `signIn` stay as they are.

## Risks / Trade-offs

- [A refused connection now lives up to 2 s longer when the client does not answer] → bounded per connection; the join rate is already limited by the configuration; a browser answers at once.
- [The browser test is statistical] → its false-pass probability on the old server is about 7·10⁻⁵ in Firefox, and the server test of D3 is deterministic; on the fixed server it cannot fail for that reason.
- [Another flake source remains: the first Firefox test of a worker spends 10 to 16 s on launch, first page and first navigation under load (measure 2)] → with the fix the sign-in costs one round trip, which leaves the scenarios well within 30 s at the default worker count; if a smoke run still fails, its trace is to be read before any timeout change (rule of the brief).
- [`--workers=12` also produced failures that were not on the sign-in (closing contexts, fits) under heavy CPU contention] → out of scope; the smoke runs at the default worker count.
