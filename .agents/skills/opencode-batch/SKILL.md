---
name: opencode-batch
description: Coordinate a batch of OpenSpec changes that OpenCode agents (deepseek/deepseek-flash) implement in a dedicated Orca worktree, tracked by GitHub issues (an epic plus one issue per change), one pull request per change. Use to resume or continue the "UI batch 2026-10-22" (epic #33), or any batch tracked the same way. Also use when the user says "relève le batch", "continue le batch OpenCode", "opencode-batch".
---

# OpenCode batch coordinator

You are the **coordinator** (Claude). You do not write the code of the changes: OpenCode agents do,
one OpenSpec step at a time. You prepare, launch, review, and you alone touch GitHub and `git push`.
Talk to the owner in French; specs, code, docs, commits, issues and PRs are in English (`AGENTS.md`).

## Where the truth is

1. **GitHub tracker** (read it first, always): the epic issue (`$EPIC`, default #33) lists the
   changes in order; each change has an issue whose **body is the brief** (decisions of the owner,
   specs expected to change) and ends with a `## Progress` checklist (propose, apply, archive,
   pull request merged). Labels: `change`, `epic`, `blocked`. Milestone: `UI batch 2026-10-22`.
2. **Git**: `main` plus the branches `change/<name>` and open PRs.
3. **The owner's report**: `_Marc/20261022_batch_change_report.md` in the main checkout (git-ignored).
   Append to it after every step; it is where the owner reads what happened.

Run `scripts/status.sh` to see all of this in one go. Scripts live in this skill's `scripts/`
folder; they read `scripts/env.sh` (paths and defaults, overridable by environment variables).

## Decisions of the owner (do not reopen)

- Agents: **`deepseek/deepseek-flash`** through `opencode run --auto`, never another model, **no
  escalation** to a stronger one ("pro is worse than flash right now").
- One **dedicated Orca worktree**, reused, strictly **sequential**: a change starts only when the
  previous one is merged and `main` is up to date. The worktree is outside iCloud Drive.
- Per change: **propose, apply, archive** as three separate agent runs, then **one PR** (the three
  stages on branch `change/<name>`), squash-merged by you once CI is green. Open the PR **after**
  archive, so CI runs once.
- The owner is not available during the run: **never ask questions**; decide with the simplest
  reading of the brief and say so in the report. Challenge duties of `AGENTS.md` apply to the
  owner's technical requests, not to routine decisions of the batch.
- Failure rule: **two attempts per step, then stop**. Stopping means: label the issue `blocked`,
  comment on it and on the epic, write the report, leave the branch and the PR as they are, merge
  nothing broken, and tell the owner. If the first changes already go badly, stop the experiment.
- Never weaken, skip or delete a test to get to green. Never regenerate parity fixtures to make a
  failing test pass (only the scenarios a spec change legitimately alters, explained in the commit).

## Start of a session

1. You should have been launched with `ops/telemetry/launch.sh claude` (telemetry). If not, say so.
2. `scripts/preflight.sh` : must end without FAIL. Typical fixes: `orca open --json`; the worktree
   (below); `npm ci` and `npm run build:core` in the worktree (`export PATH="$(brew --prefix rustup)/bin:$PATH"`);
   `ops/telemetry/ensure.sh`; `find <main checkout> -flags +dataless -type f -print0 | xargs -0 -n 50 -P 4 brctl download`.
3. `scripts/status.sh`, then decide where to resume (table below).

### Setup of the worktree (only if missing)

```
orca repo list --json                      # find the id of TimetoUnfix
orca worktree create --repo id:<repoId> --name ui-batch --no-parent --base-branch origin/main --setup skip --json
# then in $WORKTREE: npm ci && npx playwright install chromium && npm run build:core
cp <main checkout>/ops/telemetry/.env $WORKTREE/ops/telemetry/.env   # git-ignored, needed by launch.sh
```

## Where to resume

| What you find | Next action |
|---|---|
| An open PR whose CI is red twice, issue `blocked` | The owner decides first (read the issue and the report). Do not retry on your own. |
| Branch `change/X` exists, no propose commit | run the **propose** step |
| propose commit, `tasks.md` not fully ticked | run the **apply** step (the agent continues the ticked tasks) |
| `tasks.md` fully ticked, change not under `openspec/changes/archive/` | run the **archive** step |
| archived, branch not pushed | push, open the PR, `wait-ci.sh`, `finish.sh` |
| PR merged, issue closed | next change of the epic (branch it from fresh `origin/main`) |
| uncommitted changes in the worktree after a run | an agent was cut mid-step: read `git status`, finish or `git stash`, then rerun the step; note it in the report |

## Loop for one change `<name>` with issue `#<n>`

All commands from the skill folder (`$S` = `.agents/skills/opencode-batch/scripts`).

1. Branch: in the worktree `git fetch origin && git checkout -B change/<name> origin/main`. Tell the owner.
   Comment on the issue ("Started: ... step propose").
2. **Propose**: `$S/go-step.sh <name> propose <n>` with `run_in_background: true` (about 10 min).
   When it returns `exit=0`: read `$STATE/runs/<name>-propose.log` (tail) and **review the artifacts**
   (proposal, design, specs, tasks) against the brief. Then
   `$S/log-report.sh <name> propose <n> "<verdict>"`, `$S/tick.sh <n> propose`, comment on the issue.
3. **Apply**: `$S/go-step.sh <name> apply <n>` (background, 15 to 60 min). Then run the **review gate**.
   Log, tick, comment.
4. **Archive**: `$S/go-step.sh <name> archive <n>` (background, about 10 min). Check that
   `openspec/changes/` has no `<name>` left and `openspec/specs/` has the new requirements.
5. Push and PR (you, from the worktree): `git push -u origin change/<name>` then
   `gh pr create --base main --milestone "UI batch 2026-10-22" --title "<conventional title>" --body "Closes #<n>. Part of the UI batch (#33). ... Written by an OpenCode agent (deepseek/deepseek-flash), reviewed by the coordinator.\n\n🤖 Generated with [Claude Code](https://claude.com/claude-code)"`.
6. `$S/wait-ci.sh change/<name>` (background): waits, retries the failed jobs once. `CI GREEN` or stop.
7. `$S/finish.sh <pr> <n> <name> <next-change|none> "<note>"`: merges, updates `main`, branches the next
   change, ticks, logs, updates the epic.

### Review gate (after apply, before archive; never skip it)

Run in the worktree and read the output yourself, do not trust the agent's report:

```
git log --oneline origin/main..HEAD
git diff --stat origin/main..HEAD
git diff origin/main..HEAD -U0 -- e2e e2e-desktop crates src | grep -E '^\+.*(\.skip|\.only|fixme|#\[ignore\]|test\.fail)'   # must print nothing
git diff origin/main..HEAD -U0 -- 'e2e/*.spec.ts' 'e2e-desktop/*.ts' 'crates/*/tests/*.rs' 'src/**/*.test.ts' | grep -E '^-' | grep -v '^---'   # removed test lines
```

Every removed or changed existing test line must be explained by the spec (a moved value, a position
that the new UI now covers) with the same intention. Check that each scenario of the delta specs has
a test named `<Requirement> › <Scenario>`, that only the expected fixtures changed, that nothing
outside the brief was touched, and that an undo test exists for each new gesture. If the gate fails:
rerun the apply step once with the problem written in the report; second failure means stop.

## Known pitfalls (all met in the first run)

- **iCloud**: the main checkout is under `~/Documents`, which macOS syncs. It evicted `.git` files
  (`git: unable to map index file: Resource deadlock avoided`, flag `dataless`). Fix per file with
  `brctl download <file>` (a directory argument does nothing). Keep the batch worktree outside it.
- **Port 5173**: Playwright has `reuseExistingServer`; a dev server of the owner on 5173 serves
  another checkout and makes tests run the wrong code. An agent once killed it. Never kill it: run
  the tests on another port or report it.
- **Failing clipboard test (open problem)**: `e2e/clipboard.spec.ts › Copying and cutting shapes ›
  Copy while a text is open belongs to the text` fails in CI Linux, always in shard 1/2 at position
  206 (expected `['Plan','Plan']`, received `['Plan']`), about every other run; it passes 5/5 locally on
  macOS. It is the only test that does a real Ctrl+C then a real Ctrl+V inside the text editor. First
  guess (parallel workers share the clipboard) was **tried and refuted**: serial mode (draft PR #38) did
  not help. The failure trace (`gh run download <run> -R marcdugue-hub/TimetoUnfix`, then
  `playwright-test-results-shard-0/*/error-context.md`) shows a healthy page where the paste inserted
  nothing, so the likely cause is the real clipboard read right after the copy returning nothing on the
  runner (timing or permission). Not proven. Ideas to try, one at a time, by the owner's decision:
  poll until the clipboard holds the text before pasting; paste a synthetic event with `pasteText`
  as the sibling tests do. Never skip or delete the test.
- **CI status lies**: `gh pr checks` can show a finished shard as `pending`. Use `wait-ci.sh`, which
  reads the runs of the exact pushed commit.
- **Shell**: macOS `sed -i` needs `-i ''` (use python or temp files); there is no `timeout`; zsh arrays
  start at 1; a foreground `sleep` loop longer than a few seconds is blocked, use `run_in_background`.
- **Guards**: the agents run with `scripts/shims` first in `PATH` (`git push|remote|clean`, switching to
  main, `reset --hard` and all of `gh` are refused with exit 126). The `permissions` section of the
  OpenCode config was tried and did **not** block `git push`: do not rely on it.
- **Deleted scratch files**: the Claude scratchpad is wiped between sessions; everything the scripts
  need is in `$STATE` (`~/.cache/ttufx-batch`) or in GitHub.
- **Reports in French**: agents answer in French because `AGENTS.md` says so; that is fine for the report.

## Style of the PRs and commits

Conventional Commits, English. PR title like `feat(zoom): fixed zoom controls with a level menu`, body
with the user-visible summary, `Closes #<n>`, the batch epic, and the two attribution lines of the
session reminder. One squash merge per change; never push to `main`.

## Handover snapshot (2026-10-23, may be stale: trust GitHub over this list)

- Merged: change 1 `smaller-avatars` (#32, PR #35), change 2 `zoom-controls` (#26, PR #36).
- Change 3 `starter-board` (#27) is complete on `change/starter-board` (PR #37, issue `blocked`): its
  E2E workflow failed twice on the clipboard test above, which has nothing to do with the change.
  Draft PR #38 (`fix/clipboard-tests-serial`, serial mode) did **not** fix it: do not merge it. The
  owner must decide how the clipboard test is dealt with (see the open problem above). Once the test
  is fixed and merged on `main`: update #37 onto `main` (`git rebase origin/main` in the worktree,
  `git push --force-with-lease`), `wait-ci.sh change/starter-board`, then
  `finish.sh 37 27 starter-board base-resize "<note>"`, remove the `blocked` label and say so in the epic.
  Nothing else of the batch has started after change 3.
- To do, in this order: change 4 `base-resize` (#28), 5 `base-toolbar` (#29, needs 4), 6 `free-text`
  (#30), 7 `selection-composition` (#31, needs 4). Their briefs are the issue bodies.
- Change 4 touches the heart of the Base (members scaled with it, a third switch, non-overlap on
  resize) and 7 touches selection order and non-overlap: expect the most trouble there; review harder.
