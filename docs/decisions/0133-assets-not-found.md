# 0133 - A missing file under /assets/ is not found

**Status**: Proposed (coordinator's decisions of issue #314, 2026-12-10; change `assets-not-found`). Found with #306 (long cache of the static files of the live site).

## Context

`board-server` served `web_root` with one `ServeDir` whose fallback is `index.html` (single-page fallback), so `/assets/<missing>` answered 200 with the app's HTML. The live site's proxy caches `/assets/*` for a year (`immutable`): a stale page asking for a file of an older release after an upgrade would get that HTML cached under the file's address.

## Decision

- A second `ServeDir` on `<web_root>/assets`, nested at `/assets` without fallback: a missing file there answers 404 with an empty body and no `Cache-Control`; an existing file is served as before.
- Both file services carry the same headers (`Content-Security-Policy`, `Referrer-Policy: no-referrer`) through one helper, `page_headers`.
- Every other path keeps today's answer: page routes (`/privacy`, any unknown path) still get `index.html`; `/`, `/healthz`, `/auth/*`, `/board/*`, `/media/*`, `/privacy/facts` unchanged.
- The server sets no cache header on any file: the proxy owns caching (#306).

## Consequences

- `/assets` and `/assets/` themselves now answer 404 instead of the page (no page route lives there).
- Assets wrongly cached by the proxy before the upgrade expire only with the proxy cache (purge by hand if a stale HTML entry is seen).
- No page, configuration, deployment file, desktop or HostAdapter change.
