# 0103 - Author-scoped ids: `<kind>-<seed>-<n>`

**Status**: Accepted (owner's decisions of issue #233, 2026-12-02; change `author-scoped-ids`). Supersedes, for ids, the participant prefix of design D5 of the collaboration spike (0102).

## Context

Ids came from one counter of the document (`crates/board-core/src/ids.rs`, `"{kind}-{n}"`). Two authors of one online board who create a shape at the same time hold copies of the same counter, so they issue the same id. The spike (0102) prefixed the shape ids of a participant with its participant id (`p1.postIt-4`); groups and pages were not covered, and nothing covered local sessions.

## Decision

- The host gives the editor an **author seed**, `Input::SetAuthorSeed { seed }`, which replaces the spike's `SetIdPrefix`. A seed is 1 to 16 characters of `[a-z0-9]` starting with `[a-z]`; any other seed is ignored; `None` clears it. It is session state: recorded and replayed like any input, never a record of the document, never an undo step, never written in the file.
- While a seed is set, every id takes the form `<kind>-<seed>-<n>` for shapes, `group-<seed>-<n>` for groups and `page-<seed>-<n>` for pages; `n` still comes from the counter of the document, and an id already held is skipped as before. No kind key and no seed holds a `-`, so two seeded ids are equal only when kind, seed and `n` are. Without a seed the plain form stays.
- Every path that issues an id goes through `ids::issue(doc, seed, stem)`: creation, drawing, connectors, images, legends, cards, paste, duplicate (shortcut and Alt-drag), page duplicate, the commands of the live app and of `ttufx`.
- Who draws the seed: the page (`src/app/board/authorSeed.ts`, 4 characters from `crypto.getRandomValues`, at `BoardGateway.create`; both shells run the same Chromium page, so the `HostAdapter` does not change); the server (`seed` member of the welcome, 4 characters from `std::hash::RandomState`, never twice on one board); `ttufx apply` (`--seed`, or a draw per run). The core draws nothing: same document, same seed, same inputs, same ids.
- Under the test hook (`?e2e=1`) a page gets a seed only from `authorSeed=<seed>` or `authorSeed=auto`, so the existing e2e suite and the parity fixtures keep the plain form unchanged (no fixture regenerated).
- Older files open with their ids unchanged; the file format does not change.

## Consequences

- A document may hold ids of both forms; ids stay opaque everywhere (nothing parses them).
- Seeds of 4 characters (about 1.2 million) may repeat between local sessions: harmless, the `holds_id` skip keeps ids unique in a document; online the server keeps them unique on a board.
- **Constraint on online persistence** (a later change of the online epic): a stored board that restarts loses the server's memory of the seeds it gave. That change must keep the set of seeds given to a stored board, or check a drawn seed against the stored ids, so that a seed is never given twice on one board.
- `ids.rs` keeps `issue_id_in` under its name (a refactor could not change the signatures that its unit tests call).
