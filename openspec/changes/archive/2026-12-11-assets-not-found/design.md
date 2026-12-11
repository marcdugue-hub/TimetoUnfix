# Design

## Context

`board-server` serves `web_root` with one `tower_http::services::ServeDir` whose fallback is `ServeFile(index.html)`, installed as the router's fallback service and wrapped by the `Content-Security-Policy` and `Referrer-Policy: no-referrer` headers (`crates/board-server/src/lib.rs`). Every path no route answers, `/assets/<missing>` included, therefore gets `index.html` with 200. Vite builds the page's scripts, styles and WebAssembly under `assets/` with content hashes in their names. See proposal.md for why this matters now.

## Goals / Non-Goals

**Goals:**
- A missing file under `/assets/` answers 404 with an empty body and no `Cache-Control`.
- Existing files under `/assets/` and every other path behave as today, headers included.

**Non-Goals:**
- No cache header set by the server on any file (the proxy owns caching, #306).
- No change of the page, of `/media/*`, of the configuration or of the Caddy example.
- No 404 for other unknown paths: the page's routes rely on the fallback.

## Decisions

### D1: A second `ServeDir` for `/assets`, without fallback

The router nests a `ServeDir` on `<web_root>/assets` at `/assets` (`nest_service`), with no fallback, wrapped by the same two header layers as the page's files; the existing `ServeDir` with the `index.html` fallback stays the router's fallback for every other path. `ServeDir` answers a missing file with 404 and an empty body and sets no `Cache-Control`, which is exactly the wanted answer.

Alternatives: a custom fallback that checks the request path before calling `ServeFile` (more code, same result); answering 404 for every path with a file extension (would change paths outside `/assets/`, refused by the brief).

The header layers are applied by one small helper so the two services cannot drift apart (refactor task).

### D2: How the scenarios are verified

These scenarios have no user gesture: the page never asks for a missing asset on purpose. They are verified by Rust tests of the server over a raw HTTP request, reusing `get_with_web` of `crates/board-server/tests/relay.rs` (extended to write extra files in the web folder), as the brief asks ("A Rust test of the server; no page change"). No Vitest or Playwright test is added; the existing e2e suite, which loads the built page through the server, checks that existing assets are still served.

### D3: The 404 body

The brief allows an empty or plain-text body; `ServeDir`'s empty body is kept, and the scenario checks only that the body is not `index.html`.

### Shell boundary

Server only: nothing goes through the `HostAdapter`, the desktop app is unaffected.

## Risks / Trade-offs

- [A request for the folder itself, `/assets` or `/assets/`, now answers 404 instead of the page] → no page route lives there; accepted.
- [An existing asset could lose its policy header if only one layer is applied] → the scenario "A file of the assets folder is served" checks the `Content-Security-Policy` header.

## Migration Plan

Ships with the next server image; rollback is the previous image. Assets wrongly cached by the proxy before the upgrade expire only with the proxy cache (purge by hand if a stale HTML entry is seen).
