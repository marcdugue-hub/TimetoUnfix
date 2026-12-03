# Proposal

## Why

Since decision 0101 the web build is a deliverable: the online multi-user product of live workshops. The `sync-server` change (#237, decision 0107) gave the server and a first page client in `src/app/collab/` (started by `?board=`), which joins, sends patches and applies the others' ones. That client is not a product yet (issue #238): a network drop or the weekly restart of the server leaves the page silently disconnected, editing into the void; the socket is opened straight from a page module instead of a host-side seam; anyone may export the board whatever their role; and the page has no content security policy matching the server.

## What Changes

- **Host-side transport**: the WebSocket of an online board moves behind a new `BoardTransport` of `src/host/` (offered by the web host, absent from the desktop host). The client of `src/app/collab/` keeps its protocol, its in-flight rule and its welcome handling, and takes the transport in place of `new WebSocket`. The desktop path does not change.
- **Connection lost**: the board turns read-only and a banner "Reconnecting…" (French "Reconnexion…") shows; the page retries with a growing delay (backoff) until the server answers, including after a server restart; the fresh welcome resynchronises the board with the server's state (a fresh snapshot), then the banner goes and the board is editable again.
- **Read-only editor**: a new editor state in `board-core` in which a gesture leaves no step, no patch and no change of the document, and Undo and Redo do nothing.
- **History after a resynchronisation**: the history is emptied, as after a first welcome or a refused patch (the steps recorded before the drop no longer match the board the server gives back).
- **Roles and export**: a guest or a reader cannot export (the Export button is disabled and the Export shortcut opens nothing); an owner exports as today.
- **Content security policy**: the server sends, with every file of the web page it serves, a policy that allows no inline script, the page's own scripts and WebAssembly, and connections to `'self'` and `wss:`; the built page works under it.
- Unchanged and still absent from the online page, as on today's web build: native menu, file dialogs of the desktop shell, MCP live mode, PDF print. A drag is seen by the others at its end (accepted by the owner on 2026-12-03).

## Capabilities

### New Capabilities

- `online-client`: the page of an online board as a product: read-only on a lost connection with its banner, reconnection with backoff and resynchronisation, export by role, the page running under the server's content security policy.

### Modified Capabilities

- `undo-redo`: a read-only board has no undo step; the history is empty after a resynchronisation.
- `i18n`: the reconnection banner is named in both languages.
- `sync-server`: the server sends the content security policy with the files of the web page.

## Impact

- Code: `src/host/` (new `online.ts`, `BoardTransport` in `HostAdapter`, web host), `src/app/collab/` (client: transport, connection state, backoff, role), `src/app/BoardPage.tsx` (banner, export by role), `src/app/board/gateway.ts` (read-only relay), `crates/board-core` (input `SetReadOnly`, read-only guard), `crates/board-server/src/lib.rs` (policy header), `src/i18n/` (fr, en), `src/layering.test.ts` (the new host module), `e2e/` (new `online-client.spec.ts`, served-page server of the Playwright config), decision record 0108.
- No new dependency. No change to the `.ttufx` format, to the desktop shell, nor to the wire format of `sync-server`.
