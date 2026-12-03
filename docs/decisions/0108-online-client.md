# 0108 - Online client: the page of an online board survives a lost connection

**Status**: Accepted (owner's decisions of issue #238, 2026-12-02; change `online-client`). Builds on 0101 (online mode), 0105 (author undo) and 0107 (sync server).

## Context

The page client of 0107 opened one WebSocket for the life of the page: after a network drop or the weekly restart of the server it kept editing into the void. The web build becomes a deliverable (0101), served by the server under its own headers.

## Decision

- **D1. Transport seam**: the socket lives in the host, `src/host/online.ts` (`BoardTransport`, `BoardLink`, `webBoardTransport`), an optional `boardTransport` of `HostAdapter`. The web host sets it, the Electron host leaves it out, so the desktop never joins a board and its preload, IPC and menus do not change. `OnlineClient` takes the transport; `BoardGateway` stays the only module importing values of the core.
- **D2. Read-only by restore**: a new input `SetReadOnly { on }` (session state, never a record). While on, `Editor::handle` runs every input but a remote patch, remote shapes and a page switch on a copy kept aside: when the document changed, the document, the history and the slides bookkeeping are given back, shapes that no longer exist leave the selection and the text editor, the touched shapes are redrawn and no patch is given. The camera, the selection and the page switcher keep working.
- **D3. Connection loop**: a closed link while joined sets the state `reconnecting`, turns the board read-only and retries after `retryDelay(n)` = min(500 × 2^n, 10 000) ms, no jitter; a welcome resets the count. A refusal at join is one more failed attempt. Closing the client cancels the retry.
- **D4. Resynchronisation by snapshot**: the server keeps no operation log, so every welcome after a loss is handled like the first: the whole document is seeded, the undo and redo stacks are empty, the author seed and base version are the new ones; the page shown (when it still exists) and the camera are given back, then the board is editable again.
- **D5. Banner**: `ReconnectBanner` (`role="status"`, `data-testid="reconnect-banner"`) under the top bar while reconnecting, text `online.reconnecting`: "Reconnecting…" / "Reconnexion…".
- **D6. Export by role**: a guest or a reader of an online board has the Export button disabled and the shortcut and the frame bar open no dialog. Save stays open to every role (every welcome already carries the whole document); owner-auth (#246) and guest links (#247) decide what a guest receives.
- **D7. Content security policy**: the server sends, with the files of the web page only (not the board route nor the health routes), `default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' wss:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'` (a constant of the server, the `set-header` feature of `tower-http`). `'unsafe-inline'` is for styles only (React style attributes and the `<style>` of `index.html`). The built page runs under it with no directive widened: an e2e test serves the built page from the server and joins, creates and exports a PNG with no violation.

## Consequences

- No heartbeat: a half-open connection is not detected; the loss is the close of the socket (a server restart, a network cut on the page's side).
- A text being typed when the connection drops is lost at its commit; a gesture the server had not numbered is lost (the page shows the server's state).
- No banner and no read-only before the first welcome; the page retries with the same backoff.
- The e2e suite builds the page and starts a third server (`TTUFX_SERVED_PORT`, 7172) for the served-page test.
