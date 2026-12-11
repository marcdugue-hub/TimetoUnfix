# Proposal

## Why

`board-server` answers a request for a missing file under `/assets/` with `index.html` and the status 200 (the single-page fallback of its static file service). The live site's proxy caches `/assets/*` for a year (`immutable`), so a stale page that asks for a file of an older release after an upgrade would get the app's HTML cached under that file's address (issue #314, found with #306).

## What Changes

- A request for a missing file under `/assets/` (the folder of the built page's hashed files) answers 404, with an empty body: never `index.html`, never a cache header from the server.
- An existing file under `/assets/` is served as today (status 200, the file, the content security policy of the page).
- Every other path keeps today's behaviour: the page routes (`/privacy` among them, and any other unknown path) still get `index.html`; `/`, `/healthz`, `/auth/*`, `/board/*`, `/media/*` and `/privacy/facts` are unchanged.
- No change of the page, of the configuration or of the deployment files.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `sync-server`: the requirement "The server serves the web page" gains the 404 of a missing file under `/assets/`, and states that the other paths still get `index.html`.

## Impact

- `crates/board-server/src/lib.rs` (the static file service of `web_root`) and its Rust tests in `crates/board-server/tests/relay.rs`.
- Decision record 0133 (`docs/decisions/0133-assets-not-found.md`) and its row in `docs/decisions/README.md`.
- No dependency added (`tower-http`'s `ServeDir` already answers 404 without a fallback).
