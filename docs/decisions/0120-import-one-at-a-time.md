# 0120 - One import at a time per owner

**Status**: Proposed (owner's decisions of issue #278, 2026-12-07; change `import-one-at-a-time`). Builds on 0115 (online import and export) and answers its open point "bounding concurrent imports per owner"; the server-wide bound stays open (follow-ups below).

## Context

`POST /documents/import` (0115) holds the body, the unpacked archive and the prepared images of an import in memory, and nothing bounded how many imports one owner ran at once: a few parallel requests of one account multiplied that peak. The owner decided that an owner runs at most one import at a time, refused at once with a clear, translated message, the limit freed whatever the outcome; and confirmed D3 of 0115 (a file with one refused image is refused whole).

## Decision

- **D1. 429 `import-running`**: a further import of an owner that runs as many as allowed is answered 429 Too Many Requests, body `{"code":"import-running"}`: a per-account concurrency limit, like the 429 of the version routes (0118). 409 Conflict was set aside (an import creates a new resource and conflicts with nothing). No `Retry-After` (the length of an import is unknown); the page never retries on its own.
- **D2. A limit of the configuration**: `max_running_imports_per_owner` (default 1, the owner's decision; in `board-server.example.toml` next to the import limits). A value of 0 would refuse every import: the configuration refuses it at start with an error naming the field (coordinator's addition).
- **D3. The slot**: `Hub.running_imports`, a std mutex over a map from owner id to count, held only for the arithmetic, a poisoned lock read through. `import` takes an `ImportSlot` right after the session, `X-CSRF-Token` and `Origin` checks and before `to_bytes`, so a refused body is never read. The slot is shared as an `Arc` and a clone moves into each `spawn_blocking` task; its `Drop` frees it, so every outcome frees it: each `return`, a client gone mid-body (`to_bytes` fails, or the handler future is dropped), a panic in a blocking task (`JoinError`, answered `unavailable`). A decode still running after its client left keeps the slot until it ends, so a client cannot stack decodes by disconnecting and resending. The map lists only owners with an import running.
- **D4. The page**: `importReason` maps `import-running` to `documents.importRunning`, "an import is already running; wait for it to finish." / "un import est déjà en cours ; attendez qu'il se termine.", after the file name like the other refusals. Not a gesture, no undo step. No network module changes (layering unchanged).
- **D5. Tests**: `cargo test -p board-server --test import_export an_owner_runs_one_import_at_a_time` holds an import open over a raw TCP connection (head with session, token, origin and the full `Content-Length`, half the body); `--test config` the refusal of 0; `src/i18n/i18n.test.ts` the strings; `e2e/online-import-export.spec.ts` holds the import from Node with the page's cookie and CSRF token and imports through the page, in English and French.

## Measured peak memory of one import

A release `board-server` on macOS (arm64), one import posted from Node after sign-in, `/usr/bin/time -l` "maximum resident set size"; idle baseline about 12 MB (11.6 MiB) of resident memory.

| File | Body | Unpacked | Peak RSS | Peak minus idle |
|---|---|---|---|---|
| 5 PNGs of 19 MiB of random bytes (stored as is by the pipeline) | 95.0 MiB | 95.0 MiB | 532 MiB | about 520 MiB |
| 12 PNGs of 20 MiB of a repeated byte | 0.24 MiB | 240.0 MiB | 874 MiB | about 862 MiB |

Both were answered 200 within 2 s. The peak is about 5.5 times the body for an incompressible file, and about 3.6 times the unpacked size for a compressible one, matching the reading of the code: the body lives until the decode ends, `opened.assets` until the handler returns, `declared` clones every asset, the prepared bytes replace them one by one, and each pass of the store loop clones the document and the media again.

## Follow-ups (not done here)

- Cheap memory reductions without a new behaviour: take the assets out of `opened.assets` instead of cloning them; move the document and the media into the store task and get them back on a name clash instead of cloning them on each pass; prepare and check the images one at a time and drop each source once checked.
- A server-wide cap on imports running across owners (whitelisted owners only today, but each one may still reach the peak above at once).
