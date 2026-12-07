## Context

`import` in `crates/board-server/src/documents.rs` checks the caller (`caller(&hub, &headers, true)`: session, `X-CSRF-Token`, `Origin`), reads the body with `axum::body::to_bytes(body, max_import_bytes)`, decodes it in a `spawn_blocking` task (`archive_bounds`, `decode_bounded`), validates, prepares each image in a second `spawn_blocking` task, then stores in a third one inside a retry loop on name clashes. Nothing bounds how many of these one owner runs at once. The server already keeps a per-owner limiter in `Hub` (`version_requests`, change `document-versions`) and answers it 429 (`versions.rs`). The route exists only on the server: the desktop shell, the `HostAdapter` and the local `.ttufx` mode are not touched.

## Goals / Non-Goals

**Goals:** one running import per owner by default, refused before the body is read; the slot freed on every outcome; a translated reason on the documents page; the peak memory of one import measured and written down.

**Non-Goals:** a server-wide cap on imports across owners; queueing or waiting for the slot (the second request is refused, the user retries); lowering the memory of one import (follow-up); a `Retry-After` header (the length of an import is unknown); changing D3 of decision 0115 (a file with one refused image stays refused whole, confirmed by the owner).

## Decisions

### D1. 429 `import-running`

The refusal is **429 Too Many Requests** with the body `{"code":"import-running"}`. The request exceeds a per-account concurrency limit, which is what 429 means; the server already uses 429 for its other per-owner limit (the version routes), and the client never retries on its own. 409 Conflict was set aside: it signals a conflict with the state of a target resource, and an import creates a new resource that conflicts with nothing.

### D2. A limit of the configuration

`Config` gains `max_running_imports_per_owner: usize` (serde default 1, documented next to `max_import_bytes`). The owner decided "one", and the batch rule says every limit lives in the configuration file; the default is that decision. A value of 0 would refuse every import, which is never meant: `Config::check` refuses it when the configuration loads, with an error that names the field, like the other invalid limits (coordinator's decision, added after the proposal).

### D3. The slot: a counter per owner in `Hub`, freed by a drop guard

`Hub` gains `running_imports: std::sync::Mutex<HashMap<i64, usize>>`, keyed by the owner id that `caller` returns. A small type `ImportSlot` (in `documents.rs`) is taken by `ImportSlot::take(&Arc<Hub>, owner) -> Option<ImportSlot>`: under the lock, it refuses when the count of the owner has reached the limit, else increments it. Its `Drop` decrements the count and removes the entry at zero, so the map holds only owners with an import running. The lock is held only for that arithmetic (a std mutex, never across an `.await`); a poisoned lock is read through (`into_inner` of the poison error), so a panic elsewhere never blocks imports.

Order in `import`: `caller` (403 `forbidden`) → `ImportSlot::take` (429 `import-running`) → `to_bytes` → the rest unchanged. The body of a refused request is never read: axum answers and drops it.

The slot is shared as `Arc<ImportSlot>` and a clone is moved into each `spawn_blocking` closure. It is freed only when the last holder drops, so:
- every `return` of the handler (success, each refusal, `unavailable`) drops the handler's clone;
- a client that goes away mid-body makes `to_bytes` fail, the handler returns, the slot drops; if hyper drops the handler future instead, its locals drop the same way;
- a panic inside a blocking task unwinds the closure (its clone drops) and gives a `JoinError`, answered `unavailable`, which drops the rest; a panic in the handler itself drops the future's locals while unwinding;
- if the handler future is dropped while a blocking task still decodes, the slot stays held until that task ends, so a client cannot stack decodes by disconnecting and resending.

Alternatives set aside: a `tokio::sync::Semaphore` per owner (a map of semaphores to create and clean up for no gain over a counter); a `HashSet` of owners (does not express a configured limit above 1); releasing by hand at each `return` (misses panics and dropped futures, which the brief requires).

### D4. The page

`importReason` in `src/app/documents/DocumentsPage.tsx` maps `import-running` to a new key `documents.importRunning`; `src/app/collab/documents.ts` already returns the server's code for any refusal, so no network module changes and `src/layering.test.ts` is unchanged. Strings: en "an import is already running; wait for it to finish.", fr "un import est déjà en cours ; attendez qu'il se termine." (plain spaces, like the other French refusals). Not a gesture: no undo step (D8 of decision 0115 holds).

### D5. Tests

- `cargo test -p board-server --test import_export`: a helper `hold_import(owner, bytes)` opens a raw TCP connection, sends the head with the session, token and origin and a `Content-Length` of the whole file, writes the first half of the body, and returns the stream (to finish it, or to drop it). A second request with a large declared `Content-Length` and a short body proves the order: 429 comes before the 413 of the body. The client-gone scenario polls for at most five seconds, since the server notices a closed connection asynchronously. Each release scenario first asserts the 429 while the first import is held, so its Red fails on that assertion.
- `e2e/online-import-export.spec.ts`: the test holds an import of A open from Node with A's cookie, CSRF token (read from `/auth/session` in the page) and `Origin`, through a raw connection to the page's origin (the address the page itself posts to), then imports through the UI. A Chromium `fetch` cannot hold a half-sent body over HTTP/1.1, hence Node.
- `src/i18n/i18n.test.ts`: the two strings of the new key.

### D6. Memory of one import (measure and note only)

Reading of the current code, worst case at the default limits: the body (up to 100 MiB) lives until the decode ends; `opened.assets` (up to 256 MiB unpacked) lives until the handler returns; `declared` clones every asset (up to 256 MiB more); the prepared bytes (up to 256 MiB) replace them one by one; each pass of the store loop clones `doc` and `media` again (up to 256 MiB more). Estimated peak: about 0.8 to 1 GiB for one import at the limits. During apply, the peak resident memory of one release `board-server` importing a file near the limits is measured (macOS `/usr/bin/time -l`, "maximum resident set size", minus the idle baseline) and written in decision 0120 with the file used.

Cheap reductions, recorded as a follow-up and not done here (coordinator: measure and note only): take the assets out of `opened.assets` instead of cloning them, and drop the rest; move `doc` and `media` into the store task and get them back on a name clash instead of cloning them on each pass; prepare and check the images one at a time and drop each source once checked. A server-wide cap on imports across owners is a further follow-up.

## Risks / Trade-offs

- [A user who double-chooses a file, or imports from two tabs, sees the second refused] → the message says to wait; the first import still succeeds.
- [The slot stays held while an orphaned blocking decode finishes] → bounded by the decode of at most `max_import_unpacked_bytes`; intended (D3).
- [Per-owner only: many owners importing at once still multiply the peak] → server-wide cap listed as a follow-up; whitelisted owners only.
- [The client-gone test depends on when the server notices the closed connection] → it polls up to five seconds rather than asserting at once.

## Migration Plan

No data migration. The new field has a default, so existing configuration files keep working; rollback is the previous binary (an unknown field would then be refused, so an operator who set it removes it).
