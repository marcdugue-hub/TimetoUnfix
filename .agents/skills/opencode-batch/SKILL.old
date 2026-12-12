---
name: opencode-batch
description: Coordinate a batch of OpenSpec changes that Claude subagents (Opus 5.5 since 2026-11-08, launched with the Agent tool from the coordinator session) implement in a dedicated Orca worktree, tracked by GitHub issues (an epic plus one issue per change), one pull request per change. Use to resume or continue a UI batch (the current one: "Batch 2026-11-22", epic #203, 14 changes; the previous ones are finished), or any batch tracked the same way. Also use when the user says "relève le batch", "continue le batch", "opencode-batch" (the skill keeps its historical name: the agents were OpenCode agents until 2026-10-27, they are Claude subagents since).
---

# Batch coordinator

You are the **coordinator** (Claude). You do not write the code of the changes: **Claude subagents (Opus 5.5, `MODEL` in `scripts/env.sh`)** do,
one OpenSpec step at a time, started from this session with the Agent tool. You prepare, launch, review, and you alone touch GitHub and `git push`.
Talk to the owner in French; specs, code, docs, commits, issues and PRs are in English (`AGENTS.md`).

## Where the truth is

1. **GitHub tracker** (read it first, always): the epic issue (`$EPIC`, set in `scripts/env.sh`) lists the
   changes in order; each change has an issue whose **body is the brief** (decisions of the owner,
   specs expected to change) and ends with a `## Progress` checklist (propose, apply, archive,
   pull request merged). Labels: `change`, `epic`, `blocked`. Milestone: `$MILESTONE` (`scripts/env.sh`).
2. **Git**: `main` plus the branches `change/<name>` and open PRs.
3. **The owner's report**: `$REPORT` (`scripts/env.sh`; `_Marc/20261105_batch4_change_report.md` for the current batch) in the main checkout (git-ignored).
   Append to it after every step; it is where the owner reads what happened.

Run `scripts/status.sh` to see all of this in one go. Scripts live in this skill's `scripts/`
folder; they read `scripts/env.sh` (paths and defaults, overridable by environment variables).

## Decisions of the owner (do not reopen)

- Agents (decision of 2026-10-28, replaces OpenCode): **Claude subagents**, `Agent` tool with
  `model: "opus"` (Opus 5.5 since 2026-11-08; Sonnet 5.5 before) and `run_in_background: true`, one step at a time, never a stronger
  model than the one the owner sets. No OpenCode, no Orca terminal, no telemetry launcher for the agents.
- **Desktop tests only when touchy** (decision of 2026-10-28): `npm run test:desktop` is run (by the
  agent or by the gate) only if the change touches `electron/`, `src/host/`, the menu, windows or file
  handling, shortcuts, `package.json` or packaging, or a gesture shared by every shape (drag, move,
  resize, snap: see the `smart-guides` lesson). Say in the report that it was skipped and why.
- One **dedicated Orca worktree**, reused, strictly **sequential**: a change starts only when the
  previous one is merged and `main` is up to date. The worktree is outside iCloud Drive.
- Per change: **propose, apply, archive** as three separate agent runs, then **one PR** (the three
  stages on branch `change/<name>`), squash-merged by you once the gate is green (GitHub CI, or the local gate below while Actions are
  off). Open the PR **after** archive, so CI runs once.
- The owner is not available during the run: **never ask questions**; decide with the simplest
  reading of the brief and say so in the report. Challenge duties of `AGENTS.md` apply to the
  owner's technical requests, not to routine decisions of the batch.
- Failure rule: **two attempts per step, then stop**. Stopping means: label the issue `blocked`,
  comment on it and on the epic, write the report, leave the branch and the PR as they are, merge
  nothing broken, and tell the owner. If the first changes already go badly, stop the experiment.
- Never weaken, skip or delete a test to get to green. Never regenerate parity fixtures to make a
  failing test pass (only the scenarios a spec change legitimately alters, explained in the commit).
- **Small coordinator context** (decision of the owner, 2026-12-03): the coordinator only launches
  agents, reads their short verdicts and makes the judgment calls (accept a flag, stop the batch,
  answer the owner). Everything that produces long output is delegated to a subagent (`Agent`,
  `general-purpose`, `model: "opus"`, `run_in_background: true`): the review gate (`review-gate.sh`),
  the Red replay (`red-check.sh`), the local gate (`gate.sh`), the push, the PR and `finish.sh`.
  Every agent prompt asks for a final report of at most about 15 lines (verdict, numbers, flags for
  the owner). Never print whole logs, gate files or diffs into the coordinator's context: read them
  through a subagent, or with a targeted grep of a few lines at most.
- **Visual check** (decision of the owner, 2026-12-11): a change that touches the interface is not merged
  without a visual verdict, and its screenshots are in the PR. For every change that touches the page
  (`src/app/`, `src/i18n/`, CSS, icons, assets drawn on screen) or the desktop windows, the review agent runs
  the screenshot command of `AGENTS.md` on the screens the change touches (the default look, and the example
  theme for online screens), LOOKS at every image itself (the Read tool shows PNGs) against the brief and the
  design (alignment, overflow or clipped text, colours, contrast, logos and marks official and current,
  language, focus rings), and writes a visual verdict: OK, or the defects. A visible defect blocks the merge
  exactly like a red test (a fix run, test-first, or stop). The screenshots are pushed to the dedicated orphan
  branch `screenshots` (never to `main`, never in the change's branch), under `<change>/`, and shown in the PR
  body with `raw.githubusercontent.com` links. The check is never skipped to meet a deadline: past the
  deadline, leave the PR open. The screenshot tool comes with change #336 `provider-assets-and-screenshots`;
  until it is merged, the review agent takes the screenshots with an ad hoc Playwright `page.screenshot` run.

## Resuming in a fresh session (read this first)

The state lives in GitHub, git and `$STATE` (`~/.cache/ttufx-batch`), never in a conversation. In a new session:

1. `scripts/preflight.sh` (must end without FAIL), `scripts/clean-worktree.sh` (disk, below), then `scripts/status.sh` (epic, issues, PRs, worktree, last lines of the report).
2. Read the "State of the batches" section below (the last `Update` paragraph says what is merged and what is next) and the owner's report (`$REPORT`).
3. The worktree `$WORKTREE` must be on `change/<next>` with a clean `git status` (an untracked `openspec/changes/<next>/` left by a stopped agent is scratch: delete it and start the step again).
4. Per change: `scripts/step-prompt.sh <name> <step> <n>` writes the prompt; start one `Agent` (`general-purpose`, `model: "sonnet"`, `run_in_background: true`, prompt = "Read <prompt file> and do exactly what it says. Work only in <worktree>."); wait for its notification; read its report; `scripts/review-gate.sh <name>` after apply; log with `log-report.sh`, `tick.sh`; `scripts/red-check.sh` on sampled test commits; later `scripts/gate.sh` then PR then `finish.sh`.
5. An agent cut by an API error is resumed with `SendMessage` to its agent id (it keeps its context); that does not count as one of the two attempts. To stop an agent use `TaskStop`; `ListAgents` shows who is running.
6. Duplicate "finished" reports from one agent mean a background monitor of that agent is still running (see Lessons, batch 3): ignore them, check `ListAgents` and `ps`, stop the agent if it keeps waking.

## Start of a session

1. Telemetry (`ops/telemetry/launch.sh claude`) is optional; the subagents run inside this session.
2. `scripts/preflight.sh` : must end without FAIL. Typical fixes: `orca open --json`; the worktree
   (below); `npm ci` and `npm run build:core` in the worktree (`export PATH="$(brew --prefix rustup)/bin:$PATH"`);
   `find <main checkout> -flags +dataless -type f -print0 | xargs -0 -n 50 -P 4 brctl download`.
3. **Disk** (decision of the owner, 2026-12-08): never let the worktree eat the disk. At the start of every session, before
   any agent runs, `scripts/clean-worktree.sh` (deletes `target/*/incremental`, regenerable; it refuses while a build or a
   test runs in the worktree). If `preflight.sh` still warns (under 30 GB free or `target/` over 40 GB), run
   `scripts/clean-worktree.sh --full` (`cargo clean`; the next build takes about 10 minutes) and say so in the report. In a
   long run, check `df -h /` between two changes and clean again when it is low, never during a step. Under 10 GB free
   the server tests answer 507 `disk-low`: that is the disk, not the change.
4. `scripts/status.sh`, then decide where to resume (table below).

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
| archived, branch not pushed | push, open the PR, `wait-ci.sh` (or the local gate if Actions are off), `finish.sh` |
| PR merged, issue closed | next change of the epic (branch it from fresh `origin/main`) |
| uncommitted changes in the worktree after a run | an agent was cut mid-step: read `git status`, finish or `git stash`, then rerun the step; note it in the report |

## Loop for one change `<name>` with issue `#<n>`

All commands from the skill folder (`$S` = `.agents/skills/opencode-batch/scripts`).

1. Branch: in the worktree `git fetch origin && git checkout -B change/<name> origin/main`. Tell the owner.
   Comment on the issue ("Started: ... step propose").
2. **Propose**: `P=$($S/step-prompt.sh <name> propose <n>)` writes the brief and the prompt of the step, then
   `Agent(subagent_type: "general-purpose", model: "sonnet", run_in_background: true, prompt: "Read $P and do exactly what it says.")`
   (about 10 min; you are notified when it ends). Save its final report to `$STATE/runs/<name>-propose.log`
   (for `log-report.sh`) and **review the artifacts**
   (proposal, design, specs, tasks) against the brief. Then
   `$S/log-report.sh <name> propose <n> "<verdict>"`, `$S/tick.sh <n> propose`, comment on the issue.
3. **Apply**: same with `step-prompt.sh <name> apply <n>` (background, 15 to 60 min). Then run the **review gate**.
   Log, tick, comment.
4. **Archive**: same with `step-prompt.sh <name> archive <n>` (background, about 10 min). Check that
   `openspec/changes/` has no `<name>` left and `openspec/specs/` has the new requirements.
   **Review and merge are delegated** (small coordinator context): one subagent, or two ("review"
   after apply: `review-gate.sh`, `red-check.sh` and, for an interface change, the visual check; "gate and merge" after archive: `gate.sh` or
   `wait-ci.sh`, push, PR, `finish.sh`). Its prompt sets the batch environment
   (`source ~/.cache/ttufx-batch/online.env`, `EPIC=$(epic_of <n>)`, `REPO_ROOT=$W` for `finish.sh`),
   applies the rules of the review gate section below, and tells it to **stop without merging** if
   anything is red or doubtful, saying why in its report (at most about 15 lines). You decide on that
   report. The rules stay: strict TDD, two attempts per step, never merge a red gate. Steps 5 to 7
   below describe what that subagent runs.
5. Push and PR (you, from the worktree): `git push -u origin change/<name>` then
   `gh pr create --base main --milestone "$MILESTONE" --title "<conventional title>" --body "Closes #<n>. Part of the batch (epic #$EPIC). ... Written by a Claude subagent ($AGENT_LABEL), reviewed by the coordinator.\n\n🤖 Generated with [Claude Code](https://claude.com/claude-code)"`.
6. `$S/wait-ci.sh change/<name>` (background): waits, retries the failed jobs once. `CI GREEN` or stop.
   **If GitHub Actions are disabled** (`gh workflow list --all`), run the local gate instead (next section).
7. `$S/finish.sh <pr> <n> <name> <next-change|none> "<note>"`: merges, updates `main`, branches the next
   change, ticks, logs, updates the epic.

### Review gate (after apply, before archive; never skip it)

`scripts/review-gate.sh <name>` prints everything below in one go (the strict TDD check of the commit history, commits, stat, added skip/only/fixme, removed test lines, package/electron/fixture changes, scenarios without a test of the same title). Read its output yourself; the manual commands follow for reference.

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

After the Red replay, for a change that touches the interface: the **visual check** (see the decisions of the
owner). Capture the screens the change touches (the apply report lists them), look at every image, write the
visual verdict, push the images to the orphan branch `screenshots` under `<change>/` and put their links in the
PR body. A visible defect fails the gate like a red test.

## Known pitfalls (all met in the first run)

- **iCloud**: the main checkout is under `~/Documents`, which macOS syncs. It evicted `.git` files
  (`git: unable to map index file: Resource deadlock avoided`, flag `dataless`). Fix per file with
  `brctl download <file>` (a directory argument does nothing). Keep the batch worktree outside it.
- **Port 5173**: Playwright has `reuseExistingServer`; a dev server of the owner on 5173 serves
  another checkout and makes tests run the wrong code. An agent once killed it. Never kill it: run
  the tests on another port or report it.
- **Clipboard test (solved, PR #40)**: `Copy while a text is open belongs to the text` failed in CI
  Linux about every other run, and ~60 % of the time on macOS with one worker. The cause was a race in
  the test (the paste reached the page before ProseMirror had taken the caret), not shared clipboards:
  serial mode (PR #38) was refuted and closed. The test now waits for the caret before pasting. A
  "passes locally" claim is only worth something over many repeats (`--repeat-each`).
- **CI status lies**: `gh pr checks` can show a finished shard as `pending`. Use `wait-ci.sh`, which
  reads the runs of the exact pushed commit.
- **Shell**: macOS `sed -i` needs `-i ''` (use python or temp files); there is no `timeout`; zsh arrays
  start at 1; a foreground `sleep` loop longer than a few seconds is blocked, use `run_in_background`.
- **Guards**: the agents run with `scripts/shims` first in `PATH` (`git push|remote|clean`, switching to
  main, `reset --hard` and all of `gh` are refused with exit 126). The `permissions` section of the
  OpenCode config was tried and did **not** block `git push`: do not rely on it.
- **Deleted scratch files**: the Claude scratchpad is wiped between sessions; everything the scripts
  need is in `$STATE` (`~/.cache/ttufx-batch`) or in GitHub.
- **An agent session outlives its client.** `opencode run` can exit with `exit=1` while the session
  goes on under `opencode serve --service` (it ran the tests and made its commits later). Before
  rereading a step or rerunning it: `ps -ef | grep -E "opencode run|playwright|vite"`, `git log`,
  `git status`. `exit=1` without a `BLOCKED:` line is not a failure by itself.
- **A background command is killed at its time limit** (2 h at most) without the agent stopping.
  Watch the agent's PID, not only the wrapper. For a long wait, poll with `gh pr checks <pr>` in a
  loop under `run_in_background` instead of one long foreground command.
- **A sleeping machine skews durations and timeouts.** After a wake-up, background macOS tasks can push
  the load to 50-120 (`sysctl -n vm.loadavg`); local suites then fail in unrelated tests. Do not
  conclude from a local suite under heavy load; let the Linux CI judge.
- **A test can sit on the edge of a layout clamp.** The text toolbar (`TextToolbar.tsx`) is clamped to
  the board with an 8 px margin and is wider on the CI runner (394.8 px) than on a Mac (384.1 px), so a
  centering assertion on an object near the left edge fails only on the runner (PR #43). Measure on the
  runner before guessing: a throwaway draft PR whose test throws the numbers shows them in
  `gh run view <run> --log-failed`. The avatar, Base and composition toolbars hold icons only, so their
  width does not depend on fonts.
- **Reproducing Linux locally**: copy the repo without `node_modules`, `target`, `.git`, `dist`, `unfix`,
  add a Playwright config whose `webServer` runs `npx vite --port 5173 --host 127.0.0.1` (the WASM is
  already built in `src/core-pkg/`), then `docker run --rm --ipc=host -v <copy>:/work -w /work
  mcr.microsoft.com/playwright:v1.64.0-noble bash -c 'npm ci --ignore-scripts && CI=1 npx playwright
  test -c <config> --project=chromium <file> -g "<test>"'`. It does not reproduce the runner's fonts.
- **zsh**: a variable is not word-split (`for c in "npm run x"; do $c` fails; use `bash -c "$c"`).
- **Reports in French**: agents answer in French because `AGENTS.md` says so; that is fine for the report.

## Style of the PRs and commits

Conventional Commits, English. PR title like `feat(zoom): fixed zoom controls with a level menu`, body
with the user-visible summary, `Closes #<n>`, the batch epic, and the two attribution lines of the
session reminder. One squash merge per change; never push to `main`.

## Local gate (when GitHub Actions are off)

GitHub Actions were disabled by the owner on 2026-10-25 for the rest of the project (the account billing
failed: every job was refused before it started, with the annotation "recent account payments have
failed or your spending limit needs to be increased"; `gh workflow disable`, undone by
`gh workflow enable <id>`). Nothing blocks a merge: the free plan has no branch protection. Until the
workflows are enabled again, **before every squash merge run, in the worktree, on the archived branch**
(`export PATH="$(brew --prefix rustup)/bin:$PATH"`), and read the output yourself:

1. `npm run typecheck`, `npm run lint`, `npm run test:unit`, `npm run lint:rust`, `npm run test:core`.
   A `&&` chain behind `| tail` hides a failing command: check `tsc --noEmit` on its own if in doubt.
2. The e2e specs of the change, the ones its deltas touch, plus `e2e/replay-fixtures.spec.ts`
   (`npx playwright test <files> --project=chromium`). The full `npm run test:e2e` is the agent's report;
   run it on `main` at the end of the batch.
3. `npx playwright test e2e/fluidity.spec.ts --project=chromium-fluidity --no-deps` (limit 8 ms p95; read
   the numbers, and discount them if `sysctl -n vm.loadavg` is high).
4. **`npm run test:desktop`** (the whole Electron suite, about a minute), **only for a touchy change**
   (see the decision above); otherwise write "desktop skipped: not touchy" in the note of `finish.sh`.
   It was never part of the
   gate in batch 2 until the last change, and it caught a regression of an earlier change that had been
   merged without it (the alignment guides snapped a drag in `e2e-desktop/undo-menu.spec.ts`).
5. If the change touches packaging, fonts, the CSP or the notices: `npm run build`,
   `npm run build:electron`, `npm run package -- --dir`, then
   `TTUFX_APP="$PWD/release/mac-arm64/TimeToUnfix.app/Contents/MacOS/TimeToUnfix" npm run test:packaged`.

All of the above is `scripts/gate.sh [--desktop] [--pkg] "<spec files>"` (run it with `run_in_background`; it writes
`$STATE/gate-result.txt` and ends with `GATE-DONE`): `--desktop` adds step 4, `--pkg` adds steps 4 and 5.

`finish.sh` does not check anything: it merges what you give it. Write the gate you ran in its note.

## State of the batches

- **UI batch 2026-10-22** (epic #33, closed 2026-10-24): seven changes merged (smaller-avatars #35,
  zoom-controls #36, starter-board #37, base-resize #41, base-toolbar #42, free-text #43,
  selection-composition #45).
- **UI batch 2026-10-25** (epic #55): eight changes merged, in this order: base-hit-shadows #56, groups
  #57, new-document-laser #58, grid-snap #59, smart-guides #60, icon-discs #61, text-style #62, text-box
  #63. CI was green for the first four; Actions were then disabled (above), so #60 to #63 were merged on
  the local gate. The lasso performance test stays `test.fixme` by order of the owner (decision 0016,
  `docs/open-questions.md`, "Deferred") until the lasso is redone.

- **UI batch 2026-10-26** (epic #90, 25 changes, issues #65 to #89 in this order): nested-containment,
  nested-copy-resize, selection-modifiers, keyboard-edit, palette-reorg, base-placement, text-box-autofit,
  rotation, sub-palettes, postit-colors, top-bar-split, help-dialog, document-properties, document-language,
  window-lifecycle, file-association, base-marker, investment-stars, lifecycle-badges, teaming-options,
  legend, image-import, paste-external, export, unfix-cards. All briefs were written together on
  2026-10-26 after a design interview with the owner (the decisions are in the issue bodies,
  `docs/open-questions.md` "Answered by the batch plan" and decision 0027). The riskiest change is the
  first (`nested-containment` rewrites a rule of the Rust core): review it more closely. At the very end
  remind the owner of the manual acceptance test (rebuild `unfix/images/modele-complet-base.png` from
  scratch in about 20 minutes, noting every irritant). Actions are still disabled: use the local gate.

  **Update 2026-10-28** (batch resumed after 17 merged changes, #65 to #81): the agents are now Claude subagents
  (above), the desktop suite runs only for touchy changes, and two changes were added to the epic and
  run **before** the rest: `marker-round` (#109: a marker is always 64 by 64, a circle, never an oval)
  and `crews-stay-on-move` (#110: moving a Crew or a Forum leaves the inner Crews and Forums, which are
  detached; the other contents still move). The owner dropped the planned "a resize does not resize the
  content" change: the member scaling switch already does that. Remaining after them: investment-stars #82,
  lifecycle-badges #83, teaming-options #84, legend #85, image-import #86, paste-external #87, export #88,
  unfix-cards #89. image-import, export and unfix-cards may touch `package.json` or packaging: their gate
  then includes the packaging step (`~/.cache/ttufx-batch/gate-pkg.sh`). To validate by the owner:
  base-marker (mode from the width OR the height under 96), file-association (double click on Windows,
  untestable here), window-lifecycle (opening a file does not reuse the blank window), document-language
  (the menu follows the language of the front window).

  **Update 2026-10-29**: `save-as-button` (#115) is added to the epic, to run right after `lifecycle-badges`.
  The owner asked for a Save As button and for Cmd/Ctrl+S and Cmd/Ctrl+Shift+S; the shortcuts and the File
  menu entries already exist (`document-file`, "Saving under another name"), so the change only adds the
  button to the File group of the top bar, right after Save, and reverses the sentence of that requirement
  that forbade a toolbar button. It is touchy (top bar, desktop file handling): run `npm run test:desktop`.
  **Update 2026-10-29 (evening)**: merged since the batch resumed on 2026-10-28, in order: `marker-round` #109
  (PR #112), `crews-stay-on-move` #110 (#113), `investment-stars` #82 (#114), `lifecycle-badges` #83 (#117),
  `save-as-button` #115 (#118), `teaming-options` #84 (#119), `legend` #85 (#120). **Remaining, in this order**:
  `image-import` #86, `paste-external` #87, `export` #88, `unfix-cards` #89. Decision numbers used: 0044 to 0051;
  the next free one is 0052 (check `docs/decisions/README.md`).
  - **`image-import`** is next: its proposal was started and stopped (an incident, below); nothing of it is kept, start
    the propose step again. It adds a `HostAdapter` method (file chooser), so it is touchy (`gate.sh --desktop`), and
    `--pkg` if it adds a dependency to `package.json`. Its brief (issue #86) asks for small reusable functions because
    `unfix-cards` must reuse as much of it as possible (owner's instruction); the brief of #89 says the same from the
    other side. The brief of `export` (#88) carries the legend and the images into the export.
  - **Open owner decisions** (listed in the report and in the PRs): the narrow window moved from 560 to 580 px
    (PR #118); the stars are 28 by 28 while the avatars are 20 by 20; the Teaming Options depart from rule A6 of
    `unfix/02-lire-le-schema.md` (cards, not shapes), carry "Équipe" in French, a white circle and 4 dots each; the
    French name of the fourth star is "Disruption" (card) not "Perturbation"; `base-marker` threshold on width OR height,
    `file-association` on Windows, `window-lifecycle` and `document-language` as listed above.
  - **Test-first is strict** (decision of the owner, 2026-11-04, replaces the tolerance of batch 3): a test written after its
    code is a failed attempt. The apply prompt carries `scripts/tdd-protocol.md`; `review-gate.sh` runs `tdd-check.sh`
    (commit-history rules: test commit first, `Red:` and `Green:` lines, no mixed commits, no implementation without a
    test commit before it); then `red-check.sh <test commits>` replays the Red commands on the old commits (sample the
    first, a middle and the last test commit of each change, all of them for a risky change; a `NOT RED` means the test
    was written after the code or is vacuous). A violation counts as one of the two attempts: reset the branch to the
    propose commit (`git reset --hard <propose commit>` in the worktree, you may), write the violation in the issue
    comment and rerun apply once; a second violation stops the batch (label `blocked`).
  - At the very end of the batch remind the owner of the manual acceptance test (rebuild
    `unfix/images/modele-complet-base.png` from scratch in about 20 minutes, noting every irritant) and run the full
    `npm run test:e2e` on `main`.

- **UI batch 2026-11-05** (epic #153, 27 changes, issues #126 to #152 in this order, six blocks): app-name #126,
  palette-order #127, language-menu #128, top-bar-tidy #129, new-document-defaults #130, legend-laser-polish #131,
  cards-export-polish #132, app-icon #133, text-vertical-align #134 | pages-model #135, pages-ui #136, pages-export #137 |
  colors-palette #138, stacking-order #139, image-shadow-rotation #140, shapes-core #141, shape-style #142 |
  connectors-model #143, connectors-draw #144, connector-style #145, connector-label #146 | text-marks #147,
  paste-markdown #148 | frames #149, presentation-sequence #150, presentation-mode #151, presentation-pdf #152.
  All briefs were written together on 2026-11-04 after a design interview with the owner (decisions in the issue
  bodies; the owner's validated palette and the icon SVG are in #138 and #133). The owner validated the previous batch
  on 2026-11-04 (`docs/open-questions.md`, "Closed by the owner after the UI batch"). Actions are still disabled: use
  the local gate. Decision numbers: the next free one is 0056 (check `docs/decisions/README.md`).
  - **Riskiest changes** (review them more closely, two attempts then stop): `pages-model` (#135, rewrites the document
    shape and the history in the Rust core), `stacking-order` (#139), `image-shadow-rotation` (#140, drag-time
    performance), `connectors-model` (#143, every move gesture recomputes connectors), `presentation-pdf` (#152).
  - **Touchy** (run `gate.sh --desktop`): almost all of them, the brief of each says so. `--pkg` for #126 `app-name`,
    #133 `app-icon` and #152 `presentation-pdf`. Not touchy: #131, #138, #142, #145, #146, #147, #134.
  - **Run window** (decision of the owner, 2026-11-04, revised the same evening): run overnight until **08:00 local
    time on 2026-11-05**. The 5-hour usage limit will be hit during the night: **that is not a reason to stop.** When a
    rate-limit or overloaded error ends a turn or cuts an agent, read the reset time in the message (about 02:00 if it
    says nothing), **wait for it** and resume (an agent cut by the API is resumed with `SendMessage` and does not count
    as one of its two attempts). Reaching 100 % of the weekly usage is accepted by the owner: no 80 % stop. Waiting
    mechanism: at the start of the session create a recurring `CronCreate` job (about every 20 minutes) whose prompt says
    "resume the batch if no step is running, it is before 08:00 and no item is `blocked`", so that the session wakes by
    itself after the reset (load it with `ToolSearch select:CronCreate,CronDelete`), and delete it (`CronDelete`) at 08:00
    or when you stop for another reason; as a complement a `run_in_background` Bash `sleep` loop up to the reset time
    also re-invokes you. After a reset, retry once; if it fails again, wait 30 minutes and retry. Do not start an apply
    step that cannot end before 08:00. Never merge a gate that is not green to meet the deadline. **Update the state
    paragraph of this skill and the report after every merged change**, not only at the end, so that a hard stop (weekly
    limit, closed session) loses nothing.
  - **Agents** are Claude subagents (Sonnet 5.5, `Agent` tool, `run_in_background: true`), as decided on 2026-10-28.
    **Update 2026-11-08 (owner)**: the agents now run on **Opus 5.5** (`model: "opus"`; `env.sh` sets `MODEL` and `AGENT_LABEL`, the Co-Authored-By line of the step prompt follows). This replaces "never a stronger model" above. Run of 2026-11-08: 4 hours, 16:15 to 20:15. Resumed at 21:15 on 2026-11-08 (owner): run until **12:00 on 2026-11-09**; on a 5-hour usage limit, wait for the reset and resume by itself (recurring `CronCreate` watchdog at :07, :27, :47; deleted at 12:00).
  - **Progress (coordinator, updated after every merge)**: merged: `app-name` #126 (PR #157, 2026-11-04 23:39), `palette-order` #127 (PR #158, 2026-11-05 01:09), `language-menu` #128 (PR #161, 2026-11-05 22:10; run resumed the evening of 2026-11-05, window until 08:00 on 2026-11-06; decision 0058 went to robot-avatars outside the batch, so the next free decision number is 0060). `top-bar-tidy` #129 (PR #162, 2026-11-05 23:50; decision 0060, next free 0061). Lesson: when `main` moved during a change (an outside merge), rebase before the gate and run the FULL `npm run test:e2e` or at least the specs of the commits that arrived (language-menu broke 3 `avatars.spec` scenarios that way; fixed in #162). `new-document-defaults` #130 (PR #163, 2026-11-06 01:30; decision 0061, next free 0062; the host locale is gone from `HostAdapter`; it also fixed the packaged "No developer tools menu" test broken by `language-menu`). `legend-laser-polish` #131 (PR #164, 2026-11-06 02:20; decision 0062, next free 0063). `cards-export-polish` #132 (PR #165, 2026-11-06 03:30; decision 0063, next free 0064). `app-icon` #133 (PR #166, 2026-11-06 04:20; decision 0064, next free 0065). `text-vertical-align` #134 (PR #167, 2026-11-06 07:00; decision 0065, next free 0066). Block 1 is complete (9 of 9). `pages-model` #135 is PROPOSED (commit 3653edc1 on `change/pages-model`, worktree on that branch, reviewed OK against the brief; apply not started because it could not end before 08:00 on 2026-11-06). Next: apply of `pages-model` (block 2; riskiest, rewrites the document shape and the history in the Rust core: two attempts then stop, review closely, red-check ALL the test commits, `gate.sh --desktop`; the decision number is to be rechecked, 0066 was planned). Run 2026-11-05 evening to 2026-11-06 07:10 merged 8 changes: language-menu #161, top-bar-tidy #162, new-document-defaults #163, legend-laser-polish #164, cards-export-polish #165, app-icon #166, text-vertical-align #167 (plus the earlier app-name and palette-order). Block 1 is complete; blocks 2 to 6 remain (pages-model to presentation-pdf, 18 changes). **Run of 2026-11-08 (Opus 5.5 agents)**: `pages-model` #135 merged (PR #169, 2026-11-08 18:50; decision 0066, next free 0067); apply took about 2 h 10 (54 commits), coordinator replayed all 30 Reds (30/30). The desktop test `product-name` "the system names the development launch" fails on `main` too in the coordinator's shell (lsappinfo returns an empty name): environment, not a regression. `pages-ui` #136 is PROPOSED (commit ee85fda on `change/pages-ui`, worktree on that branch, reviewed OK); apply not started at 19:05 (could not end by 20:15). Next: apply of `pages-ui` (touchy: `gate.sh --desktop`). **Run of 2026-11-08 evening (until 12:00 on 2026-11-09)**: `pages-ui` #136 merged (PR #170, 2026-11-08 23:15; decision 0067, next free 0068; apply 1 h 40, Red replay 8/8; a `locale.spec` desktop test failed once under load 164 and passed 5/5 alone). `pages-export` #137 merged (PR #171, 2026-11-09 00:50; decision 0068, next free 0069). Block 2 complete. Known flake (pre-existing, checked on `main` 34dbc4e's parent: 2 failures in 4 repeats): `e2e-desktop/locale.spec.ts` "The Open Recent menu speaks the language of the window" (lines 312 and 341, the document is read right after the menu click without polling); not a regression, to be fixed by a later change. `colors-palette` #138 merged (PR #172, 2026-11-09 02:20; decision 0069, next free 0070). `stacking-order` #139 merged (PR #173, 2026-11-09 05:10; decision 0070, next free 0071; Red replay 36/36; `tdd-check.sh` now accepts an inline Rust test commit with an `Inline:` line that touches only `.rs` sources: it used to report "touches no test file"). `image-shadow-rotation` #140 merged (PR #174, 2026-11-09 07:25; decision 0071, next free 0072; Red replay 8/8; fluidity unchanged). Cleanup for a later change: several scenario names kept by the validator now contradict their text (e.g. "A card has no rotation handle and no shadow"). `shapes-core` #141 merged (PR #175, 2026-11-09 10:20; decision 0072, next free 0073; Red replay 11/11). Lesson: `red-check.sh` extracted a Red line that holds several quoted commands badly (it captured up to the last quote); fixed on 2026-11-09: it now runs every `'<command>' ->` of the line and says RED CONFIRMED, PARTLY RED or NOT RED. `shape-style` #142 is PROPOSED (commit 6301e18 on `change/shape-style`, worktree on that branch, reviewed OK; apply not started: it could not end before 12:00). **End of the run of 2026-11-08/09 (10:35)**: 7 changes merged (pages-ui #170, pages-export #171, colors-palette #172, stacking-order #173, image-shadow-rotation #174, shapes-core #175; with pages-model #169 earlier the same day), blocks 2 complete, block 3 at 4 of 5. Next: apply of `shape-style` (not touchy), then block 4 (connectors-model #143, riskiest). Owner's review of 2026-11-09: everything accepted; follow-up issues outside the epic (not batch items): #176 shadow light from the top left (+ rename the contradicting scenario names), #177 Export all pages from an empty page, #178 flaky desktop tests (`locale.spec` Open Recent, `product-name`). `colors-palette` still to be looked at by the owner. **Run of 2026-11-09 23:20 to 07:30 on 2026-11-10 (owner, Opus 5.5 agents, watchdog cron at :07, :27, :47)**: `shape-style` #142 merged (PR #180, 2026-11-10 01:10; decision 0073, next free 0074; apply 1 h 30, Red replay 5/5). Block 3 complete. The `text-style` test "A font that fails to load leaves the board usable" fails on this Mac because Caveat is installed in `~/Library/Fonts` (environment). `connectors-model` #143 merged (PR #181, 2026-11-10 04:25; decision 0074, next free 0075; apply 2 h 05, Red replay 14/14; desktop: only the known `locale.spec:341` flake and `product-name`). `connectors-draw` #144 merged (PR #182, 2026-11-10 06:45; decision 0075, next free 0076; apply 1 h 50, Red replay 4/4). `connector-style` #145 is PROPOSED (commit 3c7e7a1 on `change/connector-style`, worktree on that branch, reviewed OK; apply not started: it could not end before 07:30). **End of the run of 2026-11-09/10 (07:00)**: 3 changes merged (shape-style #180, connectors-model #181, connectors-draw #182); block 3 complete, block 4 at 2 of 4. Next: apply of `connector-style` (not touchy), then `connector-label` #146, then block 5. The desktop suite shows the same 2 known failures on every run here: `locale.spec:341` (flake of #178, passes 4/4 alone) and `product-name` (environment). **Run of 2026-11-10 21:35 to 09:00 on 2026-11-11 (owner, Opus 5.5 agents, watchdog cron at :07, :27, :47)**: started with the apply of `connector-style`. `connector-style` #145 merged (PR #183, 2026-11-10 23:33; decision 0076, next free 0077; apply 1 h 35, Red replay 5/5). `connector-label` #146 merged (PR #184, 2026-11-11 02:13; decision 0077, next free 0078; Red replay 5/5). Block 4 complete. `text-marks` #147 merged (PR #185, 2026-11-11 03:40; decision 0078, next free 0079; Red replay 4/4; owner decision pending: links, their button and Cmd/Ctrl+click already existed since #11 and are kept). `paste-markdown` #148 merged (PR #186, 2026-11-11 05:47; decision 0079, next free 0080; Red replay 5/5; new dev dependency jsdom). Block 5 complete. `frames` #149: PROPOSED (fc6f5ee7, reviewed OK) and APPLY PARTLY DONE (06:08 to 08:40, 42/47 tasks ticked, 46 local commits on `change/frames`, not pushed, tdd-check OK; remaining 15.3 desktop scenario, 19.2 fluidity three runs, 20.1 full e2e, 21.1 design choices, 21.2 final checks). **End of the run of 2026-11-10/11 (08:40)**: 4 changes merged (connector-style #183, connector-label #184, text-marks #185, paste-markdown #186). Next: resume the apply of `frames` (a new apply run continues the ticked tasks), then the review gate, Red replay, archive, `gate.sh --desktop`; then `presentation-sequence` #150, `presentation-mode` #151, `presentation-pdf` #152 (`--pkg`). **Run of 2026-11-12 00:17 to 12:00 (owner, Opus 5.5 agents, watchdog cron at :07, :27, :47)**: `frames` #149 merged (PR #188, 2026-11-12 02:27; decision 0080, next free 0081; resumed apply 1 h 35, Red replay 5/5; one desktop scenario written after its implementation, accepted because its red was shown on the commit before the Scope and the behaviour was red-first on the web, flagged for the owner). `presentation-sequence` #150 merged (PR #189, 2026-11-12 05:44; decision 0081, next free 0082; apply 2 h 10, Red replay 9/9; five Lucide pictograms written from memory, to check). `presentation-mode` #151 merged (PR #190, 2026-11-12 08:05; decision 0082, next free 0083; apply 1 h 45, Red replay 11/11; the desktop View menu test came after its entries, whose logic was red-first in Vitest, accepted and flagged). `presentation-pdf` #152 merged (PR #191, 2026-11-12 10:31; decision 0083, next free 0084; apply 1 h 40, Red replay 5/5 with one desktop commit replayed by hand; the coordinator ticked task 7.2 after its own `--pkg` gate). **The batch is complete: 27 of 27 changes merged** (this run: frames #188, presentation-sequence #189, presentation-mode #190, presentation-pdf #191). Owner's checks pending: the laser reading of `presentation-mode` (D9: always drawn, a press makes the ring and goes next), the Cmd/Ctrl+Enter shortcut and the Present from here rule, a rename from the Presentation panel that goes to the slide first, the five Lucide pictograms of `presentation-sequence` written from memory, the PDF Title metadata (the print URL), and the late desktop tests of `frames` and `presentation-mode` (behaviour red-first on the web or in Vitest).
    Open for the owner: `~/.cache/ttufx-batch/gate-pkg.sh` still names the app bundle by its old name (edit refused by the permission system; `gate.sh` in the repo is updated); macOS dev helper processes keep "Electron Helper" names; user data folder moved to `TimeToUnfix` (no migration). `review-gate.sh` had a relative-path bug that printed a false "TDD VIOLATION" (fixed with `$SKILL_DIR`); the scenario check lists unit-test titles worded differently from the spec (accepted).
  - **Red replay of desktop/page tests** (lesson of `cards-export-polish`): `red-check.sh` does not rebuild the page, so a Red command that runs `test:desktop` or `playwright.desktop.config.ts` can report a false `NOT RED` (it runs the `dist/` of the branch head). Replay such a commit by hand: `git checkout --detach <commit>`, `npx vite build` (not `npm run build`: Red commits leave `tsc` red), `npm run build:electron`, the Red command, then back to the branch and `npm run build`.
  - **Reports**: append to `$REPORT` after every step. End the session with a French summary for the owner (what is
    merged, what is next, every "doubt" of the agents that needs the owner) and update this paragraph.
  - At the very end of the batch remind the owner of the manual checks (a Mac, the new gestures, each irritant noted)
    and run the full `npm run test:e2e` on `main`.

- **Batch 2026-11-22** (epic #203, milestone "Batch 2026-11-22", 14 changes in four blocks): block 1, the open issues
  reused as batch items: flaky-desktop-tests #178, dock-name #168, shadow-direction #176, export-empty-page #177; block 2:
  document-colors #193, page-background #194; block 3: text-size #195, text-size-defaults #196; block 4, agents:
  agent-commands #197, agent-commands-board #198, agent-cli #199, agent-render #200, agent-skill #201, agent-mcp #202.
  All briefs were written together on 2026-11-22 after a design interview with the owner (decisions in the issue bodies).
  Agents: Opus 5.5. Actions are still disabled: use the local gate. Decision numbers start at 0084.
  - **Riskiest** (review closely, red-check ALL the test commits, two attempts then stop): `document-colors` #193,
    `text-size` #195, `agent-commands` #197, `agent-mcp` #202.
  - **Touchy** (`gate.sh --desktop`): #178, #168, #177, #194, #199, #200, #201, #202; `--pkg` for #168, #199, #200, #201, #202.
    The agent block adds a native crate (`crates/board-cli`, binary `ttufx`) that the packaging workflows must build per
    target: check the `--pkg` gate of #199 closely.
  - `flaky-desktop-tests` runs first so that the desktop suite reads clean for the rest of the batch (until it is merged,
    `locale.spec:341` and `product-name` are the two known failures).
  - **Run of 2026-11-22 20:00 to 07:30 on 2026-11-23 (owner, Opus 5.5 agents, watchdog cron at :07, :27, :47; report
    `_Marc/20261122_batch5_change_report.md`)**. Progress (updated after every merge): `flaky-desktop-tests` #178 merged
    (PR #205, 2026-11-22 21:22; decision 0084, next free 0085; test-only; the product-name failure came from the
    `lsappinfo` output format of macOS 27.2, not the environment; desktop suite now 273 passed, 0 failed). Known
    failure on this Mac only: `e2e/text-style.spec.ts:731` (Caveat installed in `~/Library/Fonts`).
    `dock-name` #168 merged (PR #206, 2026-11-22 22:58; decision 0085, next free 0086; the Dock labels an app by the
    file name of the bundle it was launched through: the dev launch now goes through a `TimeToUnfix.app` symlink;
    tdd-check flagged `e2e-desktop/helpers/app.ts` as a test file, a false positive accepted; owner's eye check pending).
    `shadow-direction` #176 merged (PR #207, 2026-11-23 01:05; decision 0086, next free 0087; offset (4, 4); 19 scenario
    names fixed; bonus fix: PNG export now draws image and card shadows; follow-ups: a turned image is drawn unturned in
    a PNG export, the Display group requirement name is stale).
    `export-empty-page` #177 merged (PR #208, 2026-11-23 02:50; decision 0087, next free 0088; core `exportable` flag;
    also fixes the export of an empty frame). Block 1 complete (4 of 4).
    `document-colors` #193 merged (PR #209, 2026-11-23 05:40; decision 0088, next free 0089; apply 2 h, 50 commits, Red
    replay 21/21; owner to confirm D4: the document colors are the one undoable part of the dialog's Apply).
    `page-background` #194 is PROPOSED (commit 44b105e7 on `change/page-background`, worktree on that branch, reviewed
    OK); apply not started at 05:55 (could not end by 07:30). **Next: apply of `page-background` (touchy:
    `gate.sh --desktop`)**, then block 3 (`text-size` #195, riskiest; `text-size-defaults` #196), then block 4.
    **End of the run of 2026-11-22/23 (07:31)**: 5 changes merged (flaky-desktop-tests #205, dock-name #206,
    shadow-direction #207, export-empty-page #208, document-colors #209); block 1 complete, block 2 at 1 of 2. Follow-ups
    for the owner: D4/D5 of document-colors, the Dock eye check, a turned image drawn unturned in the PNG export, the stale
    Display group requirement name, the `openspec/config.yaml` format warnings (`rules.tasks`, `operations.apply.guidance`).
  - **Run of 2026-11-23 23:30 to 07:30 on 2026-11-24 (owner, Opus 5.5 agents, medium effort asked in the prompt,
    watchdog cron at :07, :27, :47)**: `page-background` #194 merged (PR #214, 2026-11-24 02:05; decision 0089, next
    free 0090; apply 1 h 58, 40 commits, Red replay 5/5; desktop 279 passed). `png-turned-image` #211 merged (PR #215, 2026-11-24 03:15; decision 0090, next free 0091;
    apply 55 min, Red replay 1/1; block 2 complete). `text-size` #195 merged (PR #216, 2026-11-24 06:27; decision 0091, next free 0092; apply
    2 h 15, 40 commits, Red replay 11/11; desktop 279 passed; owner to check design D7 of the change). `text-size-defaults` #196 is PROPOSED (commit 5e34ba9c
    on `change/text-size-defaults`, worktree on that branch, reviewed OK); apply not started at 06:36 (could not end by
    07:30). **End of the run of 2026-11-23/24 (06:40)**: 3 changes merged (page-background #214, png-turned-image #215,
    text-size #216); blocks 1 and 2 complete, block 3 at 1 of 2. **Next: apply of `text-size-defaults`** (not touchy per
    its brief, but it changes the document properties dialog: run `gate.sh --desktop`), then block 4 (agents).
    Lesson: a background command of an agent is cut at 30 minutes; tell apply agents to run the full e2e in groups.
  - **Run of 2026-11-25 11:45 to 18:00**: apply of `text-size-defaults` ran (11:45 to 13:49, 31 commits) but the session
    ended before it was logged. **Run of 2026-11-26 08:00 to 18:30 (owner, Opus 5.5 agents, watchdog cron at :07, :27,
    :47)**: `text-size-defaults` #196 reviewed (Red replay 8/8), archived and merged (PR #218, 2026-11-26 09:05; decision
    0092, next free 0093). Block 3 complete. `agent-commands` #197 merged (PR #219, 2026-11-26 14:00; decision 0093,
    next free 0094; apply 3 h 30, 53 commits, Red replay 22/22; gate run with `--desktop` because the change grows
    unmeasured texts at the open of a file and extracts the shared resize rule). `agent-commands-board` #198: PROPOSED
    (0a36f28b), APPLIED (14:25 to 17:35, 53 commits, Red replay 20/20, 141/141 scenarios) and ARCHIVED (023bd8c3) on
    `change/agent-commands-board`, not pushed; its gate (`--desktop`, 19 related e2e specs) was started at 18:10 and
    its output is copied to `$STATE/runs/agent-commands-board-gate.txt`. **End of the run of 2026-11-26 (18:30)**: 2
    changes merged (text-size-defaults #218, agent-commands #219). **Next: read that gate result (rerun it if `main`
    moved or it is not green), push, PR, `finish.sh` for #198**, then `agent-cli` #199 (`--pkg`: native crate
    `board-cli`; it must share or mirror `board_wasm::file::prepare_command_images`, the base64 image step). Owner's
    doubts of #198: the setDocument undo scenario names the transition (taken by setPresentation; the test uses the
    frame ratio); setDocument does not grow the Post-its of a family whose size changes (D13 not followed).
    **Run of 2026-11-26 22:55 to 08:00 on 2026-11-27 (owner, watchdog cron at :07, :27, :47)**: `agent-commands-board`
    #198 merged on its 18:45 gate (PR #221, 22:58; decision 0094). `agent-cli` #199 merged (PR #222, 2026-11-27 02:35;
    decision 0095, next free 0096; new crates `board-cli` and `board-io`; apply 2 h 40, Red replay 17/17 with the
    packaged one by hand; gate `--pkg` run with the branch's own `gate.sh`, which builds the CLI). `agent-render` #200
    merged (PR #223, 05:30; decision 0096, next free 0097; apply 2 h 05, Red replay 9/9 with two desktop Reds by hand:
    checkout, `build:core`, `cargo build -p board-cli`, `npx vite build`, `build:electron`, then the Playwright part of
    the Red line). `agent-skill` #201: propose started 05:35. Lessons: run `gate.sh` with `run_in_background` AND `timeout: 7200000`; with the default 30 minutes
    it is killed during the e2e step. `review-gate.sh` now reads the Rust tests (doc comments `/// <Requirement> ›
    <Scenario>`) in its scenario check; it reported 74 false "missing" before.
  - **Run of 2026-12-01 21:10 to 08:00 on 2026-12-02 (owner, watchdog cron at :07, :27, :47, stop job at 08:00)**: the
    apply of `agent-skill` had been cut on 2026-11-27 after its first Red; resumed. `agent-skill` #201 merged (PR #224,
    2026-12-02 00:40; decision 0097, next free 0098; Red replay 9/9; gate `--pkg` green with `TTUFX_PORT=5191`, port 5173
    being held by another program). Lessons: an agent's tool call can hang with no process behind it (no transcript line
    for an hour): `TaskStop`, then `SendMessage` resumes it. `tdd-check.sh` reports a VIOLATION when text sits between
    the quoted command and `->` of a Red line; replay that Red by hand before calling it a violation. `agent-mcp` #202
    merged (PR #225, 2026-12-02 03:30; decision 0098, next free 0099; apply 1 h 50, Red replay 14/14 with six desktop Reds
    by hand; the gate caught a race in one new desktop test, fixed by the apply agent in a test commit, 4474ab1c).
    **The batch is complete: 15 of 15 changes merged** (epic #203 closed). Full chromium e2e on `main` 627eac72: 4326
    passed, 1 failed (the known Caveat test of this Mac). Watchdog crons deleted at 04:00.
  - At the very end remind the owner of the manual checks listed in the epic and run the full `npm run test:e2e` on `main`.

- **Batch 2026-12-02 (online)** (four epics #227, #228, #229, #230; milestone "Batch 2026-12-02 (online)"; 21 changes,
  issues #231 to #251, run order listed in every epic body, starting with #231). Agents: Opus 5.5, medium effort asked in
  the prompt. Actions still disabled: local gate. The scripts read one `EPIC`: the coordinator sources
  `~/.cache/ttufx-batch/online.env` (MILESTONE, REPORT `_Marc/20261202_batch6_online_report.md`, `epic_of <issue>`, `$S`,
  `$W`) and sets `EPIC=$(epic_of <n>)` per change; `finish.sh` is run with `REPO_ROOT=$W` so that it never switches the
  owner's checkout. The worktree `ui-batch-2` was recreated with `orca worktree create` (it had disappeared).
  Riskiest: collab-spike, shape-patches, sync-server, online-images, owner-auth, guest-links. Touchy: author-scoped-ids,
  shape-lock. Playwright runs with `TTUFX_PORT=5191 TTUFX_SERVER_PORT=7181` (5173 is held by another program).
  - **Run of 2026-12-02 22:20 to 08:15 on 2026-12-03** (the owner moved the stop from 20:00 to 08:15): merged
    `online-pivot` #231 (PR #252, decision 0101), `collab-spike` #232 (PR #254, 0102 **go**: 20 clients at 20 Hz, CPU 7 %,
    RAM 5 MiB, fan-out p95 13 ms; owner checkpoint pending; one mixed test commit c7d6ff03 accepted after Red replay
    12/12), `author-scoped-ids` #233 (PR #255, 0103), `shape-patches` #234 (PR #256, 0104), `author-undo` #235 (PR #257,
    0105), `shape-lock` #236 (PR #258, 0106), and `sync-server` #237 (PR #259, 0107; Red replay 13/13; full e2e not run, gate on the touched specs). Epics #227 and #228 closed.
    Next free decision number then: 0108. Next then: `online-client` #238. Lessons: an agent can stop with background work and
    re-notify several times before its report (wait); the full e2e of an apply is cut when the deadline moves (the
    coordinator's gate on the touched specs replaced it for sync-server, whose page change is the opt-in collab client).
  - **Run of 2026-12-03 08:00 to 12:00** (owner): owner's answers: go for the spike (0102 accepted, PR #261), OK on the
    flagged choices of author-scoped-ids, shape-patches, author-undo, sync-server and online-images (CORS * on the media
    routes, keyless picture reads); shape-lock OK except the Lock button, which must leave the left vertical toolbar for
    the contextual formatting bar of every element: follow-up issue #264 `lock-button-placement`, inserted after #239 in
    the run order (now 22 changes; the 'Run order: N of 21' line of the issues from #246 on is off by one, the epic lists
    rule). Merged: `online-client` #238 (PR #262, 0108), `online-images` #239 (PR #265, 0109; Red replay 12/12; full e2e
    not run, gate on the touched specs). 9 of 22 merged; next `lock-button-placement` #264 (touchy, `gate.sh --desktop`),
    then `owner-auth` #246. Next free decision number: 0110. The coordinator now delegates review, Red replay, gate, PR
    and merge to subagents (decision of 2026-12-03). Incident: iCloud duplicate ref files named `<ref> 2` under
    `.git/refs` of the main checkout broke `git fetch` in finish.sh; delete them (after checking they are stale) and
    fetch again.
  - **Run of 2026-12-03 12:00 to the afternoon (stopped by the owner)**: `lock-button-placement` #264: propose 2d24a351
    reviewed OK; apply stopped on a clean commit, HEAD 6daec62a on `change/lock-button-placement` (not pushed), not
    reviewed by the coordinator yet. Tasks 1.1 to 5.1 done (shared lock-button at the end of the ten formatting bars,
    lock-toolbar for a locked selection and for an image, card or legend, decision 0110). Task 5.2 (the gate) left: lint,
    lint:rust, typecheck, unit and core green; e2e groups 1-2 of 4 green (1207 + 992), 3-4 not run; desktop only
    `shape-lock.spec.ts` 2/2. Red commits to replay: 4d7898b3, d5452ebb, 7ede6603. Next: finish 5.2 (rest of e2e, full
    `test:desktop` after `npm run build`), review gate + Red replay, archive, `gate.sh --desktop`, PR, merge; then
    `owner-auth` #246. 9 of 22 merged.
  - **Run of 2026-12-03 18:20 to 21:00** (owner): `lock-button-placement` #264 merged (PR #268, 71bf45d0; decision
    0110, next free 0111; resumed apply 5.2, Red replay 4/4, gate `--desktop` green: 1063 e2e, desktop 358, fluidity p95
    4.3 ms). Owner flags in the PR: D6 (Crew/Forum/Turf keep the button in the horizontal ShapeToolbar, the brief's left
    vertical toolbar does not exist), D4, D3; `e2e-desktop/agent-mcp.spec.ts:336` failed once (socket file still there
    right after live mode off), passed alone 3/3 and in the gate: a flake to ticket. 10 of 22 merged. `owner-auth` #246
    PROPOSED (6d0c74d0, revised 88e19e72 after a coordinator review: `/auth/` calls only through `src/app/collab/auth.ts`,
    config section first so every Red fails on an assertion, server THENs). It is large (about 45 scenarios): one change
    applied over two windows, server sections 1-11 with stop point 11.3, then page 12-15 (the owner may ask to split it).
    Apply not started at 19:35 (could not end by 21:00). Next: apply of `owner-auth` (riskiest: red-check ALL test commits;
    hand-written OIDC to review closely). Lesson: `finish.sh` with `REPO_ROOT=$W` cannot `git checkout main` in the
    worktree (main is checked out in the main checkout) and prints a harmless "divergent branches" error; fast-forward the
    main checkout by hand.
  - **Run of 2026-12-03 22:30 to 08:00 on 2026-12-04** (owner, watchdog cron at :07, :27, :47): owner decisions on #246
    before the run (openidconnect crate, list of owners per document, quota on the creator, no max_documents_per_owner,
    trust_address_roles only on loopback, xms_edov for work accounts, personal Microsoft accounts trusted). Merged:
    `owner-auth` #246 (PR #270, 0111; Red replay 22/22 + 1; the review found an open redirect in `own_path`, fixed
    test-first), `guest-links` #247 (PR #271, 0112; Red 19/19; the review found that a guest could reuse the id of a frame
    of an unshared page and drop its slide, fixed test-first), `co-owners` #248 (PR #272, 0113; Red 12/12, no defect),
    `documents-page` #249 (PR #273, 0114; Red 17/17 + 2; three review fixes: root redirect for browsers only, Restore vs
    Delete forever race, lost rename of a never-written board). 14 of 22 merged. Next free decision number: 0115.
    `online-import-export` #250 PROPOSED (241357fd, revised 527d7242 after review); apply not started (07:00). Next: its
    apply (server part with stop point 9.3, then page). Pre-existing failure on `main`: `e2e/i18n.spec.ts:2931` (the
    page menu stays visible after Escape), to ticket. Lessons: a security read in the review agent found a real defect
    in two of the four changes: keep it for every online change; a "review and fix" agent on the proposal (one run that
    reviews against the brief and commits the fixes) catches TDD-order and layering defects before apply; ask apply
    agents for a hard stop time; `AGENT_LABEL` was missing from `online.env` (added).
  - **Run of 2026-12-06 22:45 to 08:00 on 2026-12-07** (owner, watchdog cron at :07, :27, :47, stop job at 08:00):
    `online-import-export` #250 merged (PR #275, 9a7a006b; decision 0115, next free 0116; apply 1 h 25 in one run, Red
    21/21 + 4 guards; owner flags in the PR: D3 bad-image, no limit on parallel imports, ~1 GB peak per import, flaky
    relay.rs data dir). `presence` #240 merged (PR #276, d03d5401; decision 0116, next free 0117; apply in two parts, review found three defects fixed test-first, one flaky test was a test race). 16 of 22 merged. `facilitation` #241: proposed (reviewed, 07c7f8bc), applied in three parts (server, B1 lead and follow,
    B2 presentation; Red 16/16), review defect (a follower could hold shapes on a lent slide page) and races fixed
    test-first; HEAD b8a8cdb7 on `change/facilitation`, NOT archived, NOT pushed. **Waiting for the owner** on three choices
    (issue comment): following widens the guest/reader link durably; the whole slide page is lent to followers (readable in
    devtools); guests see no Present button (hidden) rather than a disabled one. Then: archive, `gate.sh` (not touchy),
    PR, merge, and `document-versions` #242. Lesson: a review-and-fix agent on the proposal plus a security read after
    apply found a real defect in both online changes of this run; keep both.
  - **Run of 2026-12-07 08:00 to 19:00** (owner; watchdog cron at :07, :27, :47). Owner's answers at 08:00: facilitation
    choices accepted; follow-ups added after #251: #278 import-one-at-a-time, #279 presence-escape, #280 slide-page-masking
    (run order 20-22, then mobile-touch, cross-browser-smoke, server-packaging; 25 changes). Merged: `facilitation` #241
    (PR #281, 0117), `document-versions` #242 (PR #282, 0118), `account-deletion-privacy` #251 (PR #283, 0119; review found
    two races, fixed with a `removed_boards` tombstone), `import-one-at-a-time` #278 (PR #284, 0120), `presence-escape`
    #279 (PR #285, 0121). Next free decision number: 0122. 21 of 25 merged; epics #230 complete. Next: `slide-page-masking`
    #280 (worktree on `change/slide-page-masking`, nothing started; security-sensitive). `gate.sh` pins its own page port
    (5199); `TTUFX_SERVED_PORT=7183` is also needed. Pattern that worked all day: propose, review-and-fix of the
    proposal, apply in a server part then a page part, review with security read, a fix run when it finds defects,
    archive, gate and merge in one agent. Playwright also needs
    `TTUFX_SERVED_PORT=7183` (start-served.sh reuses 7172 otherwise).
  - **Run of 2026-12-07 23:05 to 08:00 on 2026-12-08** (owner; watchdog cron at :07, :27, :47, stop job at 08:02).
    `slide-page-masking` #280 merged (PR #289, c4c4e95f; decision 0122, next free 0123; propose + review-and-fix, apply in
    a server part and a page part, Red 13/13 + 5 guards, security read found no leak and one panic of `diff` on duplicate
    ids, fixed test-first; gate 202 e2e with 4 live-sync connection-timeout flakes passing 3/3 alone). 22 of 27 merged.
    `manual-version` #287 merged (PR #290, 8b9df98f; decision 0123, next free 0124; apply in two parts, Red 10/10 + 8
    guards, review OK; gate 233 e2e, 0 failed). 23 of 27 merged.     `privacy-reauth-retention` #288: proposed, applied (server then page), reviewed (Red 14/14, no defect), archived
    (bbb86496) and local gate green (233 e2e) on `change/privacy-reauth-retention`, NOT pushed: the owner must first
    confirm D11 (Google without auth_time: freshness counted from the server-side start of the re-authentication). Then
    push, PR, `finish.sh` (decision 0124, next free 0125), and mobile-touch #243, cross-browser-smoke #244,
    server-packaging #245. Lesson: the worktree's `target/` reached 77 GB; under 10 GB free the server tests answer 507
    disk-low: delete `target/debug/incremental` (regenerable) when `df` is low.
  - **Run of 2026-12-08 08:00 to 2026-12-09 (owner; watchdog cron at :07, :27, :47)**: the owner confirmed D11 (without
    `auth_time`, freshness counts from the server-side start of the re-authentication). Merged `privacy-reauth-retention`
    #288 (PR #293, decision 0124), `mobile-touch` #243 (PR #294, decision 0125; apply in two parts, Red 19/19),
    `cross-browser-smoke` #244 (PR #295, decision 0126; one real WebKit bug fixed in the tablet toolbar), `server-packaging`
    #245 (PR #296, decision 0127; Red 11/11), and two follow-ups: `server-image-fail-closed` #297 (PR #298, decision 0128;
    it also made the injection guard of the workflow test effective: it read only the `run: |` line) and
    `firefox-smoke-signin` #299 (PR #300, decision 0129; a real server defect: a refused join closed the WebSocket without
    waiting for the client's Close, and Firefox lost the refusal 76 times in 200). **The batch is complete: 27 of 27 plus 2
    follow-ups.** End-of-batch check on `main` 3f10467d: chromium 4676 passed, 1 failed (the known Caveat test of this
    Mac), fluidity 13, desktop 358/0, smoke 41/42 (the Firefox flake fixed by #299). Next free decision number: 0130.
    Lessons: the owner wants no questions during a run (decide, record the choices in design.md and the PR, group the
    destructive actions at the end); a review that finds a vacuous guard or a flake is worth a follow-up change;
    `finish.sh` prints an awk error when the archive was done without an agent log (harmless).

To run another batch, create an epic and one issue per change (body = brief, ending with the
`## Progress` checklist), set `EPIC`, `MILESTONE`, `WORKTREE` and `REPORT` in `scripts/env.sh`, then follow
the loop above. Trust GitHub over any list written here.

## Lessons

From the OpenSpec 2 upgrade (2026-11-23): the CLI is 2.1.1 (`npm install -g @fission-ai/openspec@2.1.1`, then
`openspec update` in the repo). `openspec validate --strict` now fails on every spec because of the >500-character
requirement warning (an INFO note in 1.x): validate without `--strict`. Two items of `openspec/config.yaml` had an
unquoted `: ` and were read as YAML maps, so OpenSpec ignored the `tasks` rules and the `apply` guidance until then;
keep every item quoted when it holds `: `.

From batch 1: read the propose artifacts against the brief before apply; run the review gate after apply
and check scenario names against the tests with a script; read the part of the agent's report that says
whether it wrote the tests first.

From batch 2:

- **Resume after a dead session**: first `ps -ef | grep "opencode run"`, the `.exit` file of the step,
  `git status` in the worktree. An interrupted agent is an infrastructure accident and does not count as
  one of the two attempts. Give the new agent a short note in the issue body ("resume the uncommitted work,
  do not redo it"): the brief is read at launch. A surviving old session may keep writing in the worktree;
  read the final tree.
- **The scenario check must read the right places.** Playwright names a test `describe` + `test`, so look
  for the requirement title and the scenario title separately, over `e2e`, `e2e-desktop`, `e2e-packaged`,
  `src/**/*.test.ts` and `electron/*.test.ts` (a scenario can live in `e2e-desktop`).
- **A review finding is worth one more apply run.** `text-style` passed every check and still had a
  defect: `document.fonts.load()` rejects with a `NetworkError` when a face fails to load, and the page
  awaited it unguarded, so a missing font kept the board from starting. Verify the suspicion in a real
  Chromium before asking for the fix, write it in the issue brief, ask for the test first.
- **A setting that is on by default breaks tests nobody runs.** `smart-guides` (on by default) made a
  desktop test land 5 units off. When a change adds a default-on behavior, run `npm run test:desktop`
  and every spec that drags, not only the specs of the change.
- **Read the agent's "doubts"**: they were accurate every time (a contradictory brief on links and text
  color, an avatar font range of 8..8 that makes "fit to width" a clipping rule, the Shift-on-a-corner
  resize that lets the ratio win). Pass the ones that need the owner on to the owner.
- **Out-of-scope edits in a diff** (a config file, lint clean-ups) are cheap to accept when they are
  small and explained; say so in the PR body.
- **After a merge that edits `package.json`, run `npm install` in every checkout and worktree that serves
  the app.** `text-style` added four `@fontsource/*` packages; the owner's `npm run dev` ran from the main
  checkout, which did not have them. Vite answered the font URLs with `200 text/html` (its `index.html`
  fallback), the browser silently kept the system font, and the text color (which needs no file) still
  worked: "the font never changes". The agents' worktree had the packages, so every test passed there. Check
  with `curl -s -o /dev/null -w "%{http_code} %{content_type}" localhost:5173/node_modules/@fontsource/inter/files/inter-latin-400-normal.woff2`
  (expect `200 font/woff2`). Use `npm install`, not `npm ci`, under a running dev server.
- **Orphan dev servers**: an agent's `vite` can outlive its step on 5173 or 5273. It serves the worktree,
  so Playwright's reuse is harmless; never kill it, and tell the owner.

From batch 3 (Claude subagents, 2026-10-28 and 2026-10-29):

- **Duplicate reports are a leftover background monitor.** The `legend` apply agent started a full e2e run in the
  background, killed it with `pkill -f`, and left its wait monitor registered; each expiry woke the agent, the harness
  forced it to resend its report (`handback-send-enforce`), and six identical reports reached the coordinator. The step
  prompt now tells agents to stop their background commands before the final report and never to `pkill -f` a command
  line. If it happens again: `ListAgents`, read the tail of the agent's transcript in the task output file with a short
  script (never print the whole file), `TaskStop` the agent if it keeps waking.
- **A killed agent leaves scratch.** `TaskStop` on a propose agent left an untracked `openspec/changes/<name>/`; delete it.
- **Resume, do not restart, after an API error**: `SendMessage` to the agent id continues from its transcript.
- **Check the idle agent's claims cheaply**: a mutation check (break one pure function, run its `cargo test` filter, restore
  the file) shows within a minute whether tests the agent never saw fail are vacuous.
- **Tool-heavy apply steps take 30 to 90 minutes**; plan the session end before launching one, and never merge a gate that
  is not green to meet a deadline.
- **The scenario check lists a few old titles** (`The avatar is a new kind with no new rule`, the "created at its default
  size" ones): they have no test of the same title on `main` either; it is not the change's fault.
- **`npm run test:e2e --shard` reruns everything because fluidity depends on chromium**: shard with `--project=chromium`,
  then fluidity with `--no-deps`.

From batch 7 (2026-12-11):

- **Screenshots skipped for #308 let an outdated, drawn-from-memory Google mark through**: the tests check computed
  values, not the look. Hence the visual check (decisions of the owner). Marks and logos of third parties come from
  their official asset packs, never drawn from memory.
- **The apply report of #309 gave wrong commit hashes**: agents copy hashes from `git log --oneline`, never from memory.

- **Batch 2026-12-10** (epic #316, milestone "Batch 2026-12-10", env `~/.cache/ttufx-batch/b20261210.env`, report
  `_Marc/20261210_batch7_report.md`; run order #306, #305, #312, #307, #308, #309, #310, #314, #315; #311, the lesensdelia
  theme, lives in the private repo `theme-sensdelia-timetounfix` and is done by a subagent once #307 is merged, then put in
  production: new image tag `server-v1.1.0`, compose bump and `theme_dir` in web-lesensdelia). GitHub Actions are enabled
  again (since #302): the gate is GitHub CI (`wait-ci.sh`), plus local `test:desktop` for touchy changes.
  - **Run of 2026-12-10 21:10 to 2026-12-11 06:20** (owner): merged `online-pan-fluidity` #306 (PR #317, decision 0130;
    WebKit pan 14.7 -> 56 fps), `online-top-bar` #305 (PR #318, 0131; the review found Escape not closing the account menu
    from its entries, fixed test-first), `design-tokens` #312 (PR #319, 0132; apply attempt 1 rejected: test commits held
    real non-test content; attempt 2 put only empty stubs with `Stub:` lines in the Red commits), `assets-not-found` #314
    (PR #320, 0133), `e2e-server-cleanup` #315 (PR #321, 0134). `server-theme` #307 PROPOSED (242e2086 on
    `change/server-theme`, local to the worktree, decision 0135); next: its apply (server sections 1-4, stop point 4.4,
    then page 5-8; security-sensitive file serving: security read in the review), then #308, #309, #310. Next free
    decision number: 0136. Pattern used: propose, apply, then ONE agent for review + archive + gate + merge that stops
    without merging at the first doubt. Known flakes: `e2e/shape-shadows.spec.ts` "A single camera step keeps the
    shadows" (new with #317), `crates/board-server/tests/relay.rs` data dir collision ("duplicate column name", already on
    main), desktop `recent-files` "A recent file that no longer exists". Script issues: `finish.sh` line 12 `git pull`
    misfires from the worktree (harmless); `review-gate.sh` counts `e2e/helpers/` as test files.
  - **Run 2 of 2026-12-11 08:15, stopped at once by the owner (coordinator context at 37 %)**: the owner asked to fix the
    flaky tests first: issue #323 `flaky-tests-batch7` (shape-shadows:617, relay.rs data dir, desktop recent-files),
    inserted BEFORE #307, decision 0136. Its propose agent was stopped before any commit (probe file removed). State to
    resume from: worktree `ui-batch-2` clean on `change/flaky-tests-batch7` = origin/main 54c0640b (no commit); local
    branch `change/server-theme` holds the #307 proposal 242e2086 (not pushed, based on 10bc9e89: rebase it on main
    after #323 merges). **Next: propose of #323**, then its apply, review-archive-merge; then #307 apply, #308, #309, #310;
    then the lesensdelia theme subagent and production (see the report). Start a fresh coordinator session for it.
  - **Run 3 of 2026-12-11 08:30 to 13:35** (owner, Opus 5.5 agents, watchdog cron): merged `flaky-tests-batch7` #323
    (PR #325, decision 0136; relay.rs 8/20 -> 0/20, shape-shadows waits for a still camera, recent-files waits for the
    closing window), `server-theme` #307 (PR #326, 0135; apply in a server part and a page part, Red 12/12, security read
    clean; a build fix: board-server did not compile alone), `themed-sign-in-screens` #308 (PR #327, 0137; Red 4/4 + 1
    guard; owner to check the Google and Microsoft marks against the providers' packs, Roboto/Segoe UI not bundled, no
    dark button variant, screenshots). Next free decision number: 0138. **Next: #309 `themed-documents-page`**, then
    #310, then the lesensdelia theme (#311) and production. Worktree detached on origin/main 0a2227e5. Lesson:
    `finish.sh <pr> <n> <name> <next>` recreates `change/<next>` from origin/main and OVERWRITES a local proposal on that
    branch (the #307 proposal was recovered by cherry-pick): pass `none` when the next branch already holds work. The
    pattern "propose, apply, one review-archive-CI-merge agent" ran three changes in five hours.
  - **Run 4 of 2026-12-11 14:30 to 16:50** (owner): merged `themed-documents-page` #309 (PR #329, decision 0138; Red
    7/7; the apply report gave wrong hashes for five test commits: ask agents to copy hashes from `git log --oneline`)
    and `themed-dialogs` #310 (PR #330, 0139; Red 5/5; CSS only, most of #310 was already on main). **All the changes of
    this repository in epic #316 are merged.** Next free decision number: 0140. Left: #311, the lesensdelia theme (outside
    this repository: private theme repository, then the VPS repository `web-lesensdelia`) and its production (image tag
    `server-v1.1.0`, compose bump, `theme_dir`), not started: it touches the owner's brand and production, done with the
    owner. Owner flags of this run: #308 provider marks to check against the providers' packs, Roboto/Segoe UI not
    bundled, no dark button variant, screenshots; #309 seven buttons per row vs a "more" menu, header above the banner,
    title min width 120 px; #310 Share dialog neutral, privacy page without cards, no field focus style.
