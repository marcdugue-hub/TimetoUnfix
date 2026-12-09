# 0129 - A refused join completes the WebSocket closing handshake

**Status**: Proposed (coordinator's decisions of issue #299, 2026-12-09; change `firefox-smoke-signin`). Follows 0111 (owner sign-in), 0112 (guest and reader links) and the cross-browser smoke of change `cross-browser-smoke`.

## Context

The Firefox smoke (`npm run test:smoke`) sometimes timed out waiting for the "Sign in with Google" link. The cause is in the server: a refused join (`sign-in-required` in `upgrade`, and every error of `join` in `participate`: `link-invalid`, `link-revoked`, `no-shared-page`, `board-full`, `too-many-boards`, `not-owner`, `in-trash`) sent the error frame and a Close, then dropped the TCP connection without waiting for the client's Close (RFC 6455, section 7.1). Firefox then loses the received error frame in about four refusals out of ten (76 of 200 in a direct measure, every close `1005 / wasClean = false`; Chromium and WebKit 0 of 200), takes the close for a lost connection and reconnects with its backoff (0.5 s doubling). A few losses in a row cost 10 to 20 s, which the first test of a Firefox worker, already paying the browser launch under load, could not afford. Measures, traces and the alternatives weighed: design of the change.

## Decision

- `refuse` in `crates/board-server/src/lib.rs` ends every refused join: the error frame, `Close(None)`, then it reads and discards the client's frames until its Close, an error or the end of the stream, at most `CLOSE_WAIT` = 2 s (a constant of the code, not of the configuration), then drops the socket. With it Firefox lost 0 of 200.
- The wait holds nothing but its own socket task: no room, lock, connection slot or per-owner counter (the `Err` branch of `participate` drops its queue and hub first); no frame read during the wait is applied, relayed or logged.
- Tests: `crates/board-server/tests/closing.rs` checks the handshake with a raw TCP client, deterministically (the connection stays open for 300 ms while the client is silent, ends once it sends its Close); `e2e/cross-browser.spec.ts` "A refusal of the server reaches the page at its first connection" draws twenty refusals per scenario in one page and expects one board connection each, in Chromium and under the smoke in Firefox and WebKit.
- No timeout, retry, skip or fixme was added; `signIn` and the smoke scenarios are unchanged.

## Consequences

- A refused connection of a client that never answers lives up to 2 s longer, bounded per connection.
- Possible follow-up: a joined participant that the server ends later (`close_owner`, `close_removed`, removal from the owners, account deletion) still ends without a Close frame; if Firefox loses that last error, the page reconnects once and the new join is refused through the fixed path, one backoff step later.
