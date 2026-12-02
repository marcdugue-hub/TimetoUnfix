# Tasks

This change is documentation only (design D1, `skip_specs: true`): it has no spec scenario, so there is no failing test to write and no `Red:` or `Green:` commit; it adds no user gesture, so there is no undo/redo task. Each task is verified by reading the result against design.md and by the commands it names. Commits are `docs(...)` Conventional Commits, one per group.

## 1. Decision record 0101

- [x] 1.1 Write `docs/decisions/0101-online-mode.md` as design D2 says (status, context, the owner's decisions of issue #231 one by one, the rejected options CRDT, editor on the server, Apple sign-in and password with their trade-offs, the consequences of D7). Verify: every decision of the brief appears once, nothing beyond it is stated as decided, and `rg -n "@|[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}" docs/decisions/0101-online-mode.md` finds no e-mail or IP address (design D8)
- [x] 1.2 Add the row of 0101 at the end of the table of `docs/decisions/README.md`, status "Accepted (owner, 2026-12-02)". Verify: the link resolves (`test -f docs/decisions/0101-online-mode.md`) and the row is the last of the table; commit as `docs(decisions): 0101 online mode`

## 2. Decision 0017 amended

- [x] 2.1 Add the "Follow-up (online mode, 0101, 2026-12-02)" note at the top of `docs/decisions/0017-electron-shell-findings.md` (design D3), the original text kept; append the pointer to 0101 to the "Answered by the electron spike" bullet of `docs/open-questions.md`. Verify: `git diff` shows additions only in 0017; commit as `docs(decisions): amend 0017 for the online web build`

## 3. Product requirements

- [x] 3.1 Update `docs/prd.md` sections 2, 3, 4, 6 and 8 as design D4 says. Verify: `rg -n "No account, no cloud|Real-time collaboration, cloud storage, accounts" docs/prd.md` finds nothing, and the desktop product is still described with its local `.ttufx` files; commit as `docs(prd): the online product for live workshops`

## 4. Open questions

- [ ] 4.1 Add the sections "Answered by the online batch plan (owner, 2026-12-02)" and "Opened by the online batch" at the end of `docs/open-questions.md` (design D5), and the Online row in the table of candidate capabilities. Verify: each answered item cites 0101, each opened item is phrased as a question with no answer; commit as `docs(open-questions): questions closed and opened by the online batch`

## 5. Agent context

- [ ] 5.1 Update `AGENTS.md` (the Project bullet and one Layers line for `crates/board-server`, design D6) and the `context` of `openspec/config.yaml` (one sentence). Verify: `rg -n "not a deliverable|Safari is not supported" AGENTS.md openspec/config.yaml` finds nothing, `openspec validate online-pivot` passes (the config still parses), and AGENTS.md grew by at most two lines; commit as `docs(agents): the online product and the server crate to come`

## 6. Gate

- [ ] 6.1 Run `npm run lint` -> passed and `npm run test:unit` -> passed (the old-name guard `scripts/old-name.test.ts` reads every tracked text file); `git diff --stat main...HEAD` lists only the files of the proposal's Impact and the change folder; `rg -n "@[a-z0-9-]+\.[a-z]" docs/decisions/0101-online-mode.md docs/prd.md docs/open-questions.md` finds no e-mail address
