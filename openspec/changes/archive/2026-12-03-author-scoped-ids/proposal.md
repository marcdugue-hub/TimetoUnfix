# Proposal: author-scoped-ids

## Why

Ids come from a counter of the document (`crates/board-core/src/ids.rs`, `"{kind}-{n}"`), so two authors of one online board who create a shape at the same time issue the same id. The collab-spike (decision 0102) worked around it with a temporary per-participant prefix (`Input::SetIdPrefix`, ids `p1.kind-n`) that only covered shapes, not groups nor pages, and only online. Issue #233 (epic #228) makes ids unique per author for good, before the online document is built on top of them, without giving the core a clock or a random source.

## What Changes

- The host gives the editor an **author seed**, a short string unique per session: the server gives it online (in its welcome), the page draws it locally (web and desktop, one Chromium page in both). The seed is an input of the session, so the core stays deterministic and replayable.
- New ids take the form `<kind>-<seed>-<n>` for shapes (connectors, images, legends, frames, cards included), `group-<seed>-<n>` for groups and `page-<seed>-<n>` for pages; `n` still comes from the counter of the document, which each author's editor holds for itself.
- **BREAKING (spike only)**: `Input::SetIdPrefix` and the `p1.kind-n` form are replaced by `Input::SetAuthorSeed`; no saved file holds the spike form (online boards are not persisted yet).
- Older `.ttufx` files open unchanged with their ids; new shapes in them use the new form; saving and reopening keeps every id. The file format does not change.
- Paste, duplicate (shortcut and Alt-drag), page duplicate, agent commands (live app and command line) and connectors all use the seed.
- The server's welcome carries a seed unique on the board; the page sends it to the core instead of the participant id.
- The command line `ttufx` draws a seed per run, or takes one with `--seed`.
- Without a seed (a recorded parity fixture, a test page opened with `?e2e=1` and no `authorSeed` parameter) ids keep the plain form `<kind>-<n>`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `board-core`: new requirement, new ids carry the author seed of the session, which is a replayed input.
- `live-sync`: the welcome carries an author seed; participants issue ids from it (replaces the participant-id prefix).
- `document-file`: ids of an older file are kept, new shapes in it use the new form, save and reopen keep both forms.
- `clipboard`: duplicates and pastes take ids of the author seed.
- `pages`: a duplicated page, its shapes and its groups take ids of the author seed.
- `agent-commands`: elements created by commands in the open app take ids of the author seed.
- `agent-cli`: the command line issues ids under a seed of its run, or the one given with `--seed`.

## Impact

- Rust: `crates/board-core/src/ids.rs`, `editor.rs`, `input.rs` and every caller of `issue_id_in`, `issue_group_id`, `issue_page_id`; `crates/board-server` (welcome); `crates/board-cli` (`--seed`). No new crate, no new dependency of `board-core`.
- TypeScript: `src/app/board/gateway.ts` (sends the seed at session start), a small pure module that turns random bytes into a seed, `src/app/collab/client.ts` and `protocol.ts`, `src/app/e2e-hook.ts` (the `authorSeed` URL parameter).
- Tests: new `cargo test`, Vitest and Playwright tests; the three spike tests of `SetIdPrefix` in `crates/board-core/tests/live_sync.rs` are rewritten for the seed. Parity fixtures stay valid (they carry no seed input). Existing e2e tests keep their `kind-n` ids (no seed under `?e2e=1` by default).
- Docs: decision record 0103, `agent/skill/timetounfix/` references where they show an id.
