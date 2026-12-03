# Design: author-scoped-ids

## Context

- `crates/board-core/src/ids.rs` issues every id from `Document::next_id`: `"{kind}-{n}"`, `"group-{n}"`, `"page-{n}"`, skipping any id the document already holds (`Document::holds_id`). The counter only goes up and is saved in `document.json`.
- The collab-spike (decision 0102, design D5) added `Input::SetIdPrefix { prefix }`, session state in `Editor::id_prefix`, giving `"{prefix}.{kind}-{n}"` through `issue_id_in`. It covers shapes only: `issue_group_id` and `issue_page_id` ignore it. The page sends it with `record = false` from `src/app/collab/client.ts`, with the participant id of the welcome (`p1`, `p2`, numbered per board life by `crates/board-server`).
- Kind keys are camelCase (`base`, `postIt`, `crewBar`, `connector`): none holds a `-`.
- About 229 literal ids of the plain form (`base-0`, `page-1`) are asserted across 43 e2e spec files, and the parity fixtures (`crates/board-core/tests/fixtures/`) record sessions with plain ids.

## Goals / Non-Goals

**Goals:**
- Ids unique per author for shapes, groups and pages, online and locally, with the core still free of clock and random source.
- Older files open and save with their ids unchanged; no file format change.
- One scheme for every path that issues ids: creation, drawing, connectors, images, legends, cards, paste, duplicate, Alt-drag, page duplicate, agent commands (live app and command line).

**Non-Goals:**
- A stable identity of a person across sessions (accounts, names): the seed is per session.
- Persistence of online boards (a later change of the epic); see Risks for what it must keep.
- Rewriting the ids of an older document.

## Decisions

### D1. Replace `SetIdPrefix` by `SetAuthorSeed` (replace, not grow)

`Input::SetIdPrefix { prefix, t }` is **replaced** by `Input::SetAuthorSeed { seed: Option<String>, t }` (TypeScript `{ type: 'setAuthorSeed', seed, t }`), and `Editor::id_prefix` by `Editor::author_seed`. The `.`-separated spike form `p1.kind-n` disappears: it only ever lived in online boards held in the server's memory, never in a file, so nothing has to read it back (and if a file held one it would still open, an id is opaque). Growing the spike input instead would leave two forms and keep groups and pages out; replacing it is simpler and the name says what it is now. The three spike tests `id_prefix_*` of `crates/board-core/tests/live_sync.rs` are rewritten for the seed (same intent: the new form, `None` back to plain, not an undo step) in the Red commit of D1; their requirement in `live-sync` changes with this change, so this is not a weakened test.

A seed is valid when it is 1 to 16 characters of `[a-z0-9]` starting with `[a-z]`. An invalid seed is ignored (the session keeps its seed); `None` clears it. The input changes no document field, records no history entry and returns an empty delta. It **is** recorded by the gateway like any input (`record = true`), so a recorded session replays its ids (requirement "New ids carry the author seed of the session", scenario "A session with a seed replays identically").

### D2. The form `<kind>-<seed>-<n>`, the counter of the document

`ids.rs` gets one entry, `issue(doc, seed: Option<&str>, stem: &str)`, used by `issue_id`, `issue_group_id` and `issue_page_id`, all of which now take the seed: with a seed the candidate is `"{stem}-{seed}-{n}"`, without one `"{stem}-{n}"`; the skip loop on `holds_id` stays. Every caller (`editor_*`, `commands/apply.rs`) passes `self.author_seed.as_deref()`; `issue_id_in` disappears.

`n` keeps coming from `Document::next_id`. The brief asks for "a counter per author": each author's editor holds its own copy of the document and so its own counter, and the seed makes the pair `(seed, n)` unique across authors. A map of counters per seed stored in the document was considered and rejected: seeds are per session, so a stored map would only grow with dead seeds and would add a field to the file for nothing. Keeping the one counter also keeps every current requirement on "the counter of ids" true (saved, continued after opening, restored by a cancelled drawing, unchanged by a failed command) and every undo or redo that restores `next_id` unchanged.

Uniqueness: an id with a seed ends with `-<seed>-<n>`; since neither a kind key nor a seed holds a `-` and `n` is digits, two seeded ids are equal only when kind, seed and `n` are equal. An id of the plain form can only meet a seeded one through a hand-written file, and the `holds_id` skip covers that.

### D3. Who gives the seed (HostAdapter not involved)

- **Local page (web and desktop)**: `src/app/board/authorSeed.ts`, a pure function `authorSeed(bytes: Uint8Array): string` that maps 4 random bytes to 4 characters (first from `a-z`, the others from `a-z0-9`), covered by Vitest. The gateway, when it starts a session (`BoardGateway.create` and every new window, which is a new page), sends `setAuthorSeed` with `authorSeed(crypto.getRandomValues(new Uint8Array(4)))`. Both shells run the same Chromium page and `crypto.getRandomValues` exists in both, so no shell-dependent part is needed: the `HostAdapter` and the preload do not change.
- **Online**: `crates/board-server` adds a `seed` member to the welcome: 4 characters by the same rule, drawn from `std::hash::RandomState` (no new crate), redrawn until it differs from every seed given on that board during its life (kept in the board's state next to `joined`). `src/app/collab/protocol.ts` adds `seed: string` to the welcome; `client.ts` sends `setAuthorSeed` with it after seeding the board, instead of `setIdPrefix` with the participant id. The participant id stays what it was (it names the sender of operations).
- **Command line**: `ttufx apply` takes `--seed <seed>` (checked before the file is read, exit code 2 on a bad one) or draws 4 characters from `std::hash::RandomState`, and sends `SetAuthorSeed` to its editor before the commands. `ttufx new` issues no id after the starter page (its fixed ids stay as they are). The live MCP mode drives the open app, so it uses the app's seed.
- **Core**: draws nothing. Seed in, ids out.

### D4. Tests: no seed under `?e2e=1` unless asked

Under the test hook (`?e2e=1`) the page sends **no** seed unless the URL holds `authorSeed=<seed>` (that seed) or `authorSeed=auto` (the production draw of D3). Without it, ids keep the plain form, so the 229 existing literal ids of the e2e suite and the parity fixtures (which carry no `setAuthorSeed` input) stay valid with no regeneration. The new scenarios open their pages with `authorSeed=ab` (or `cd`); "A local session draws its own seed" uses `authorSeed=auto` and checks the form of the id, and "A page without a seed keeps the plain form" opens with `?e2e=1` alone. This is the simplest reading consistent with the brief ("parity fixtures stay valid"); the production path (a page without the test hook always draws a seed) is covered by the Vitest test of `authorSeed`, the `auto` scenario and the code path being the same function call. `e2e/helpers` gains an option to pass `authorSeed` to the page URL.

The packaged and desktop smokes run without `?e2e=1`, so they run with a drawn seed; they assert no literal id (checked during apply; any that does is adapted to the form, as its requirement changed).

### D5. Layering

No new crate, no new dependency. `board-core` keeps `board-model`, `serde`, `libm`. `board-server` and `board-cli` use `std` only for the draw. The new TS module `src/app/board/authorSeed.ts` imports nothing; the gateway stays the only importer of `src/core-pkg` values. `layering.rs` and `src/layering.test.ts` need no change.

### D6. Undo and redo

No new user gesture: giving the seed is not an undo step (scenario "Giving the seed is not an undo step"). The existing undo and redo of creation, paste, duplicate and page duplicate keep giving back the id they issued (the counter restore is unchanged), now in the seeded form; the e2e scenarios of this change that create, duplicate and paste also press undo then redo and check the id is the same.

### D7. Docs

Decision record `docs/decisions/0103-author-scoped-ids.md` (next free number) with its row in `docs/decisions/README.md`, during apply. `agent/skill/timetounfix/references/` and its recipes are checked for literal ids and switched to ids read from results where needed. `docs/decisions/0102` is not edited; 0103 says it supersedes D5 of the spike for ids.

## Risks / Trade-offs

- [The test hook runs without a seed by default, a path production never takes] → the seeded path is covered by the new scenarios (`authorSeed=ab`, `authorSeed=auto`) and by `cargo test`; the plain path stays needed anyway for older recorded sessions.
- [Seeds of 4 characters (26 x 36^3, about 1.2 million) may repeat between local sessions] → harmless locally: the `holds_id` skip keeps ids unique within a document; online the server guarantees uniqueness on a board.
- [Online persistence (later change) restarts a board and its seed memory] → that change must keep the set of seeds given to a stored board, or make the seed draw check the stored ids; recorded in 0103 as a constraint for it.
- [Longer ids in `document.json` and in agent outputs] → a few characters per id; acceptable.
- [Ids in old and new forms coexist in one document] → ids are opaque everywhere (no code parses them, checked: no `split('-')` or prefix test on ids in `src/` or `crates/*/src`).

## Apply notes (choices made during apply)

- "A Base from the toolbar" in the e2e scenarios: the Base tile of the palette creates a Strongly Aligned Base, so its id is `baseStronglyAligned-ab-0`, the form `<kind>-<seed>-<n>` with that kind key; the cargo tests and the commands use the kind `base` and get `base-ab-0`.
- "Two sessions never issue the same id" seeds the same document in two pages of one browser context (the test hook's fixture for "two windows of one file"), each with its own `authorSeed`.
- "A seed that breaks the rule is ignored" feeds `setAuthorSeed` with `A-1` through the existing `replay` entry of the test hook: no new hook entry was needed.
- The window opened by Open needed no change (task 3.6): the web host opens it at the address of the window that asked, query included, so it reads the same `authorSeed`; the desktop window has no test hook and draws its own seed.
- The copy paths (paste and duplicate groups, the duplicated page) were moved to the seed by their own failing tests (tasks 3.1 to 3.4) rather than in task 1.4, so that each change had a red test first.
- `issue_id_in` keeps its name (design D2 wanted it removed): the unit tests of `ids.rs` call the seedless functions, and a refactor leaves tests untouched; every function goes through the one `issue(doc, seed, stem)`.
- Until task 5.4 the collab client gave its participant id (`p1`, a valid seed) to `SetAuthorSeed`, so that the online mode kept working between the tasks.
