# Design

## Context

The `sync-server` change (#237, decision 0107) left a first page client in `src/app/collab/`: `onlineAddress` reads `?board=` (a WebSocket URL or a bare name resolved on the page's host, `role` and `pages` passed along), `OnlineClient` opens `new WebSocket(address)` once, seeds the page from the welcome (document, author seed, base version), sends the patch of each own step, drops its own echoes, filters remote operations on keys in flight (`pending.ts`), and treats a second welcome (after a refused patch) as a fresh board. `BoardPage.tsx` starts it when the page has no file and has an online address. Nothing handles a closed socket: after a network drop or the weekly restart of the server, the page keeps editing into the void.

The server (spec `sync-server`) sends the whole document and the role in every welcome, keeps no operation log (snapshots only), serves the built page from `web_root`, and sends no security header. A drag is sent at its end (accepted by the owner on 2026-12-03): this change adds no live preview.

## Goals / Non-Goals

**Goals**

- The online socket behind a host-side seam (`src/host/`), the desktop path untouched.
- A lost connection: read-only board, banner, reconnection with backoff, resynchronisation, view kept.
- Export by role: guests and readers cannot export.
- A content security policy sent by the server with the page, and the built page proven to work under it.

**Non-Goals**

- Live drag preview, presence, cursors (later changes of the batch).
- Detecting a half-open connection (no heartbeat): the loss is the `close` of the socket, which a server restart and a cut network on the page's side give.
- A banner or a read-only board before the first welcome: the page behaves there as today (an empty board until the welcome), but it retries with the same backoff.
- Replaying missed operations: the server has no operation log; the welcome's whole document is the resynchronisation (a fresh snapshot).
- Sign-in, share links, any change to the wire format.

## Decisions

### D1. What is kept, moved or replaced in `src/app/collab/`

| Piece | Fate |
|---|---|
| `protocol.ts` (messages, `Role`) | kept unchanged |
| `pending.ts` (in-flight rule on keys) | kept unchanged; cleared at each welcome as today |
| `onlineAddress` | kept unchanged |
| Welcome handling (seed, `setAuthorSeed`, base `RemotePatch`), echo skip, remote patches, second welcome after a refusal | kept, moved into one `joined(welcome)` method used by the first and every later welcome |
| `new WebSocket`, `readyState` checks, `addEventListener` | **moved** to the host: `src/host/online.ts` (D2) |
| One socket for the life of the page | **replaced** by a connection loop (D3) with the pure backoff of `src/app/collab/backoff.ts` |
| `id()` | kept; joined by `state()` (`'connecting' \| 'joined' \| 'reconnecting'`), `role()` and `onChange(listener)` that the page reads for the banner and the export rule |
| `OnlineGateway` (seed, send, onDelta) | grows `setReadOnly(on)`, `currentPage()`, `switchPage(id)`, `camera()` and `setCamera(c)`, all existing or thin gateway methods |

### D2. The transport is a host-side piece (`src/host/online.ts`)

```ts
export interface BoardLinkEvents { opened(): void; message(text: string): void; closed(): void }
export interface BoardLink { send(text: string): boolean; close(): void }
export interface BoardTransport { open(address: string, events: BoardLinkEvents): BoardLink }
```

`webBoardTransport` wraps `WebSocket` (`close` and `error` both end in one `closed()`, `send` returns false unless open). `HostAdapter` gains an optional `boardTransport?: BoardTransport`: the web host sets it, the Electron host leaves it out, so the desktop never joins a board and its preload, IPC and menus do not change. `BoardPage` starts the client only when `onlineAddress(...)` and `host.boardTransport` are both there. The module moves text frames only and imports nothing from `src/core-pkg`, so `src/layering.test.ts` (host: types only) holds as is; the test of the host module list gains `online.ts` if it enumerates files. This is the only shell-dependent part of the change and it goes through the `HostAdapter`. Vitest tests of the client use a fake transport (no socket, fake timers).

### D3. The connection loop and its backoff

- `backoff.ts`: `retryDelay(attempt)` = `min(500 × 2^attempt, 10 000)` ms for attempt 0, 1, 2, …: 0.5, 1, 2, 4, 8, 10, 10 s. No jitter: at most 20 participants per board (`sync-server` default), and a deterministic delay keeps the tests exact. Constants of the page, not of the server configuration (they limit nothing on the server).
- `closed()` while `joined`: state `reconnecting`, `gateway.setReadOnly(true)`, the in-flight set cleared, a retry scheduled at `retryDelay(0)`. `closed()` while connecting or reconnecting: the next retry at `retryDelay(attempt + 1)`. A welcome resets the attempt counter.
- `close()` of the client (page unmounted) cancels the pending retry and closes the link; no retry after it.
- A refusal at join (`board-full`, the server closing the socket) is one more failed attempt: the page keeps retrying with the capped delay.

### D4. The read-only editor (`board-core`)

New input `Input::SetReadOnly { on: bool }` (not recorded, no patch). While on, `Editor::handle` keeps a copy of the document and of the history before each input other than `SetReadOnly` and `RemotePatch`; after the input, when the document differs, it restores both, gives a delta that redraws the restored shapes, and gives no patch. A drag therefore never moves anything, a creation never appears, Undo and Redo leave both stacks as they were, while the camera, the selection and the page switch (not in the document) keep working. Cost: one copy of the document per input, only while disconnected.

Rejected: a page-level overlay or `inert` (the keyboard shortcuts are listened on the window and would still reach the core); a list of refused input types in the gateway (fragile, every new gesture would have to be added). Native tests in `crates/board-core` come first (`A lost connection makes the board read-only › A gesture while reconnecting changes nothing` and `A read-only board records no step › Undo while reconnecting does nothing`, at the core level, same names), then the e2e tests.

The gateway gains `setReadOnly(on)`, sent unrecorded like `setAuthorSeed`.

### D5. Resynchronisation and the view

Every welcome after a loss is handled like the first: `gateway.seed(document)` (empty history: requirement "The history is empty after a resynchronisation" of `undo-redo`), the new author seed, the base version, the in-flight set cleared. A gesture in flight at the loss is in the snapshot when the server had numbered it, else it is lost (the page shows the server's state, as after a refused patch). `seed` resets the camera and the current page, so the client reads `currentPage()` and `camera()` before it and gives them back after it (`switchPage` when the page still exists, `setCamera`), then `setReadOnly(false)`. The first welcome keeps today's behavior (no view restored).

### D6. The banner

A component in `src/app/collab/ReconnectBanner.tsx` (types only from the core, like the other page modules), shown by `BoardPage` while the client state is `reconnecting`: `role="status"`, `aria-live="polite"`, `data-testid="reconnect-banner"`, centered under the top bar (`--top-bar-bottom`), text `t('online.reconnecting')`: "Reconnecting…" / "Reconnexion…" (one ellipsis character). Hidden during a presentation like the other overlays.

### D7. Export by role

The client reports the role of its last welcome. `BoardPage` computes `canExport = exportable && role !== 'guest' && role !== 'reader'` for the Export button, and `openExport` returns at once for those roles, so the shortcut (Cmd/Ctrl+Shift+X) and the frame bar's export open nothing. A local page and the desktop have no role and keep today's behavior. Save and Save As are left as they are: every welcome already carries the whole document to every role, so refusing the download would hide nothing; owner-auth (#246) and guest-links (#247) decide what a guest receives.

### D8. The content security policy

`board-server` adds, on the fallback service of the web page only (not `/board/{name}`, `/health`, `/healthz`), the header

`default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' wss:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`

through `tower_http::set_header::SetResponseHeaderLayer::overriding` (the `set-header` feature of the existing `tower-http` dependency; no new crate). `'unsafe-inline'` stays in `style-src` only: React style attributes and the `<style>` of `index.html` need it. `'self'` covers `ws:` to the same host and port (CSP 3, Chromium), which is how the local e2e test joins; `wss:` covers the deployed HTTPS address. The policy is a constant of the server, not a limit of its configuration. The brief's "compatible with the server's headers" is read as: the server sends this header (it sent none), and the page complies; no `<meta>` policy in `index.html`, since the Vite dev bench injects an inline script and stays a bench. If the served-page test shows a violation (a worker, a `blob:` fetch), the apply widens the one directive needed and records it in decision 0108.

### D9. The e2e tests

- `e2e/online-client.spec.ts`, with the board-server already started by the Playwright config (7171).
- A loss is simulated in the page: `page.routeWebSocket(/\/board\//)` set before `goto`, proxying to the server; a helper `e2e/helpers/link.ts` gives `cut()` (closes both sides), `refuse(n)` (the next n connections are closed at once without reaching the server) and `attempts()` (the times of the connections the page opened). `joinBoard` of `e2e/helpers/participants.ts` gains an option to install it. No restart of the shared server (other workers use it).
- The served page: a third `webServer` entry, `bash e2e/online-client/start-served.sh`, after the dev server (Playwright starts them in order, so `predev` has built `src/core-pkg`): `npx vite build --outDir "$TMPDIR/ttufx-e2e-web-<port>"`, then `board-server` with that folder as `web_root`, a fresh data directory, on `TTUFX_SERVED_PORT` (7172 by default), health URL `/healthz`, timeout 300 s. The test opens `http://127.0.0.1:<port>/?e2e=1&board=<name>`, checks the header of the document response, listens to `securitypolicyviolation` (init script) and to console errors naming the policy.

### D10. Layering

- `src/host/online.ts`: host module, imports no value of `src/core-pkg` (none at all).
- `src/app/collab/backoff.ts`: pure, no import. `ReconnectBanner.tsx`: React and `src/i18n` types.
- `crates/board-core`: no new dependency. `crates/board-server`: a feature of an existing dependency. `layering.rs` unchanged.

### D11. Decision record

The apply writes `docs/decisions/0108-online-client.md` (transport seam, read-only by restore, resync by snapshot and empty history, export by role, the policy) and its row in `docs/decisions/README.md`.

### D12. Choices made without the owner (nobody could be asked)

- Fixed backoff 0.5 s doubling to 10 s, no jitter (D3).
- Read-only by restoring the document after each input (D4), rather than refusing input types.
- History emptied at each resynchronisation (D5): keeping it would need rebasing every step on the snapshot.
- Save stays open to every role (D7); only Export follows the role.
- No banner and no read-only before the first welcome; no heartbeat (Non-Goals).
- The policy string of D8, including `'unsafe-inline'` for styles only.

### D13. Choices made during the apply

- The read-only guard of D4 also lets `RemoteShapes` and `SwitchPage` through (a page switch changes which page `doc.shapes` holds, not the content). After a restore, shapes that no longer exist leave the selection, the text editor and the text box, and the slides bookkeeping is given back with the history.
- `OnlineGateway` reads `pages()` to know whether the page shown before the loss still exists; `BoardGateway` gains `camera()`.
- `link.ts` keeps a lost connection lost with `refuse(n)` (a large `n`) and gives it back with `refuse(0)`; the tests wait for the banner to go (15 s, the backoff being at most 10 s).
- Tasks 4.3, 4.5, 5.1 and 8.1 passed at once (the client loop and the server header, written first under their own failing tests, already gave the behavior); they are kept as guards and their commits say so.

## Risks / Trade-offs

- [A text being typed when the connection drops is lost at its commit] → accepted: the banner tells why; the session is short-lived.
- [Copying the document per input while read-only] → only while disconnected; boards are bounded by the shape limit of the server.
- [Half-open connections are not detected] → a later change can add a ping; the weekly restart closes sockets cleanly.
- [The served-page e2e builds the page (about a minute) at the start of every e2e run that does not reuse a server] → one entry, reused locally; it is the only proof that the built page runs under the policy.
- [Apply time] → about 2 h 30 to 3 h; the served-page test (task 8) is the last group so that the rest can merge without it if time runs out.

## Migration Plan

None: no format or wire change. A deployed server sends the policy from its next start.

## Open Questions

- Should a guest be able to download the document (Save)? Left to #246/#247 (D7).
