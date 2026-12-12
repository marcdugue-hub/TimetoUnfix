---
name: opencode-batch
description: Coordinate a batch of OpenSpec changes that subagents implement one step at a time in a dedicated Orca worktree, tracked by GitHub (milestone, epics, one issue per change whose body is the brief), one pull request per change, strict TDD, unattended runs that survive the usage limit through an Orca automation that wakes the coordinator. Provider-agnostic - the coordinator and its subagents can each be Claude, Codex or OpenCode, mixed. Use to plan, start, resume or continue a batch, or when the user says "relève le batch", "continue le batch", "lance le batch", "opencode-batch" (historical name).
---

# Batch coordinator

You are the **coordinator** (also called the orchestrator). You never write the code of a change: subagents do,
one OpenSpec step at a time, launched from your session (section 0). You prepare, launch, judge, and you
alone touch GitHub and `git push` (directly or through a delegated subagent). Talk to the owner in French; specs,
code, commits, issues and PRs are in English (`AGENTS.md`).

## 0. Which agents (provider-agnostic)

The coordinator can be any agent the owner starts (Claude Code, Codex, OpenCode). The rule for the subagents:

- **The owner names no subagent type**: launch subagents **of your own type**, with your own subagent tool (Claude
  Code: the `Agent` tool with `run_in_background: true`; Codex and OpenCode: their own subagent or task tool). They
  live inside your session.
- **The owner names a type** ("sous-agents opencode", "sous-agents Claude"): use **that type**, even when it differs
  from yours. A type other than yours runs as an **Orca worker** (load the `orchestration` skill, then
  `orca skills get orchestration`):

  ```
  orca orchestration worker-start --environment local --worktree "path:$W" --agent <claude|codex|opencode> \
    --spec-file <prompt file written by step-prompt.sh> [--model <id>]
  ```

  Then end your turn: Orca wakes you when the worker reports (`worker_done`). Steer or resume it with
  `orca orchestration send --to dispatch:<id> --subject "<topic>" --body-file <file>`, read its output with
  `orca orchestration worker-read --dispatch <id>`. Never poll, never read its terminal. `--model` only if the owner
  named one.

Record the choice in the batch env file (`ORCHESTRATOR`, `SUBAGENT`, `SUBAGENT_MODEL`, `SUBAGENT_EFFORT`, and the
`AGENT_LABEL` of the commits) and in the report. In the rest of this file, "launch an agent", "resume an agent" and
"stop an agent" mean the tool of that choice:

| Action | Own type (Claude Code example) | Other type (Orca worker) |
|---|---|---|
| launch | `Agent(prompt: "Read <P> and do exactly what it says. Work only in $W.")` | `orca orchestration worker-start … --spec-file <P>` |
| list | `ListAgents` | `orca orchestration worker-list --environment local` |
| resume a cut agent | `SendMessage` to its id | `orca orchestration send --to dispatch:<id>` |
| stop | `TaskStop` | see `orca skills get orchestration --reference references/recovery-and-cleanup.md` |

Each provider has its own quota: an Orca worker of another provider is not stopped when yours runs out, and the
other way round. The guard shims work for any agent, since the step prompt puts them first in `PATH`.
`step-prompt.sh` writes the attribution line as `Co-Authored-By: $AGENT_LABEL <noreply@anthropic.com>`: for a Codex or
OpenCode subagent, set `AGENT_LABEL` accordingly and correct the address in the prompt file.

The state of a batch lives in **GitHub, git and `$STATE`** (`~/.cache/ttufx-batch`), never in a conversation. A
fresh session must be able to resume from those three alone. This file holds no session log: progress goes to the
GitHub issues and the owner's report.

## 1. GitHub tracking: milestone, epics, issues

Read GitHub first, always; trust it over any list written elsewhere.

- **Milestone**: one per batch (`Batch <date> (<theme>)`). It holds every issue of the batch.
- **Epics**: one or more issues labelled `epic`, in the milestone. An epic body has:
  - a `## Changes` checklist, one line per change, exactly `- [ ] #<n> \`<change-name>\`` (`finish.sh` ticks
    `- [ ] #<n> ` into `- [x] #<n> `, so keep `#<n>` followed by a space);
  - a `## Batch run order` numbered list covering **all** the epics of the batch (same list in every epic). This list
    is the authority on the order; a follow-up issue inserted mid-batch is added to it.
- **Change issues**: one per OpenSpec change, labelled `change`, in the milestone. The body **is the brief**: the
  owner's decisions (taken in the design interview before the batch), the specs expected to change, whether the
  change is touchy, risky, or touches the interface. It ends with exactly:

  ```
  ## Progress

  - [ ] propose
  - [ ] apply
  - [ ] archive
  - [ ] pull request merged
  ```

  `step-prompt.sh` gives the agent everything above `## Progress`; `tick.sh <n> <label>` ticks a line (the label must
  match the line exactly).
- **Labels**: `epic`, `change`, `blocked` (set on stop, see the failure rule).
- **Comments**: one comment on the change issue at each step start and end ("Started propose", "Proposal reviewed
  OK at `<hash>`", "Done: PR #x merged"), and one on the epic when a change is blocked. A question for the owner or a
  choice made in their absence goes in a comment **and** in the report.
- **Pull request**: one per change, opened **after** archive (CI runs once), title in Conventional Commits, body with
  the user-visible summary, `Closes #<n>`, `Part of the batch (epic #<epic>)`, the owner flags (choices made without
  them), the screenshots links for an interface change, and the session's attribution line. Squash-merged.
- **Mapping issue to epic**: the batch env file defines `epic_of <issue>`; set `EPIC=$(epic_of <n>)` before any script
  that touches the epic (`finish.sh`, `status.sh`).

Starting a new batch: write the briefs with the owner (design interview, `/openspec-explore` if needed), create the
milestone, the epics and the issues as above, then the batch env file (section 3). Nothing is launched before the owner
has validated the briefs.

## 2. Unattended runs and the usage limit

### What really happens when the quota runs out

Checked in the Claude Code session transcripts (`~/.claude/projects/<project>/*.jsonl`, November 2026); a Codex or
OpenCode coordinator is in the same position (no model call goes through, its own CLI writes the message):

- The coordinator **cannot read anything** once the limit is reached: no model call goes through. The line
  `You've hit your session limit · resets 8pm (Europe/Paris)` is written by the **harness** (Claude Code), not read by
  the model. "Read the reset time in the error message" was never something the coordinator did.
- Claude Code itself shows `Usage limit reached · continuing automatically at <time>` and, at the reset, injects
  `Your claude.ai usage limit has reset. Continue the task…` into the **same, still open** session (seen on
  2026-11-27, 19:05). That only works if the session is still alive.
- The old watchdog was a `CronCreate` job at :07, :27, :47. It fires whatever the quota: before the reset each fire
  fails the same way (seen on 2026-11-25 12:55 and every 20 minutes on 2026-11-27 with `Login expired`); the first
  fire after the reset goes through. Its limits: it lives **inside the session** (it dies with the session or a
  closed terminal), and it cannot recover a `Login expired` (only `/login` by the owner can).
- Subagents run inside the coordinator's session. When the limit is hit they stop too, and **nothing wakes them but
  the coordinator** (section 0, "resume a cut agent"). A subagent never schedules its own wake-up.

### The mechanism to use: an Orca automation wakes the coordinator, the coordinator wakes the subagents

Do not use `CronCreate`, `ScheduleWakeup`, `sleep` loops or launchd scripts for the run window. Use one **Orca
automation** (see the `orca-cli` skill, `references/automations.md`), which lives outside the session: Orca's
scheduler survives a closed session and can start a fresh one.

1. Before the run, write the deadline and clear the stop flag:

   ```
   date -j -f "%Y-%m-%d %H:%M" "2026-12-13 08:00" +%s > ~/.cache/ttufx-batch/deadline
   rm -f ~/.cache/ttufx-batch/STOP
   ```

2. Create the automation on the **main checkout** workspace (find the selector with `orca worktree list --json`; it is
   `path:<main checkout>`), with session reuse so that each fire goes to the coordinator's own session while it lives:

   ```
   orca automations create --name "ttufx batch coordinator" \
     --provider <claude|codex|opencode: the coordinator's type> --workspace "path:$REPO_ROOT" --reuse-session \
     --trigger "7,27,47 * * * *" --timezone Europe/Paris \
     --precheck 'test "$(date +%s)" -lt "$(cat ~/.cache/ttufx-batch/deadline 2>/dev/null || echo 0)" && test ! -e ~/.cache/ttufx-batch/STOP' \
     --prompt "<wake prompt below>" --json
   ```

   The precheck skips every fire after the deadline or once `STOP` exists (shown as `skipped_precheck` in
   `orca automations runs --id <id> --json`). `--extra-agent-args` (model, effort) cannot be combined with
   `--reuse-session`: the coordinator runs on the host's default arguments for that agent; the subagents' type and
   model are set by the coordinator (section 0, env file).

3. **Start the run through the automation**: `orca automations run <id> --json` (a manual run bypasses the precheck).
   That session is the coordinator. Do not start the coordinator by hand in another terminal during an unattended run:
   `--reuse-session` only targets the automation's own previous session, so a hand-started coordinator would get a
   second one beside it at the next fire.

4. Wake prompt (idempotent: it does nothing when work is in progress):

   ```
   Batch watchdog (opencode-batch skill). Source <batch env file>. If a step subagent of this session is running
   or Orca worker of this batch is running, or a gate/CI wait is running, do nothing and end your turn. Otherwise
   resume the batch as the skill says in "Waking up": resume every subagent cut by the usage limit, or relaunch the step from the
   git state if this is a fresh session; never start a step that cannot end before the deadline; stop and write the
   end-of-run summary when the deadline is past.
   ```

5. End of the run (deadline, batch finished or stopped): `touch ~/.cache/ttufx-batch/STOP`, then
   `orca automations remove <id> --json`. Write the automation id in the report when you create it, so that any
   session can remove it.

What this covers: a quota reset (the first fire after the reset goes through), a closed coordinator session (the next
fire starts a fresh session, which resumes from GitHub and git), a machine that slept. What it does not cover: an
expired login (fires fail until the owner runs `/login`) and the weekly limit (fires fail until it resets; the owner
accepted reaching 100 %).

To check at the first use (not yet observed in this project): what a fire does when the coordinator is mid-turn
(queued or refused), and that a reused session keeps its running subagents. Write the result here.

### Waking up (what the coordinator does on each wake)

1. `date`; deadline passed, `STOP` present or an item labelled `blocked` waiting for the owner: end-of-run summary,
   remove the automation, stop.
2. Same session (your agents are listed) or Orca workers (they survive your session: `worker-list`): for each step
   agent cut by the limit or an API error, resume it (section 0) with "The usage limit has reset. Continue your step where you stopped; do not redo committed
   work."). It keeps its context, and the interruption does **not** count as one of the two attempts.
3. Fresh session (no agent known): the previous agents are gone with their session. `ps -ef | grep -E
   "playwright|vite|cargo|gate.sh"` for orphan processes in the worktree, then `scripts/status.sh` and the
   worktree's `git status` / `git log`, and relaunch the step the table of section 5 gives. An apply relaunched on a
   branch with ticked tasks continues from there; uncommitted work left by a cut agent is either committed by the
   new agent ("resume the uncommitted work, do not redo it") or stashed; an untracked `openspec/changes/<name>/` with
   no commit is scratch.
4. Log the wake and what was resumed in the report.

## 3. Environment and state

- **Batch env file**, `~/.cache/ttufx-batch/<batch>.env`, sourced before every script (model:
  `b20261211-diagrams-pages.env`). It exports `REPO_ROOT`, `WORKTREE`, `MILESTONE`, `REPORT`, `MODEL`, `AGENT_LABEL`,
  `EPIC`, `PATH` with rustup first, the test ports `TTUFX_PORT=5191 TTUFX_SERVER_PORT=7181 TTUFX_SERVED_PORT=7183`
  (5173 is often held by another program), and defines `S` (scripts), `W` (worktree), `BATCH_ISSUES` and `epic_of`.
  `scripts/env.sh` holds the defaults the env file overrides.
- **`$STATE`** = `~/.cache/ttufx-batch`: `briefs/<n>.md`, `runs/<change>-<step>.prompt.md` and `.log`, gate results,
  `deadline`, `STOP`. Outside the repo and outside the scratchpad (wiped between sessions).
- **Worktree**: one dedicated Orca worktree, `~/orca/workspaces/TimetoUnfix/ui-batch-2`, outside iCloud Drive,
  reused, strictly sequential. If missing: `orca worktree create --repo id:<repoId> --name ui-batch-2 --no-parent
  --base-branch origin/main --setup skip --json`, then `npm ci && npx playwright install chromium && npm run
  build:core` in it.
- **Report**: `$REPORT` in `_Marc/` of the main checkout (git-ignored), in French, appended after every step. It is
  what the owner reads in the morning.

## 4. Tools actually used

Scripts in `scripts/` (run from anywhere, they read the env). The list is what the batch reports show was used.

| Script | When | What it does |
|---|---|---|
| `preflight.sh` | start of a session | worktree, `node_modules`, WASM core, iCloud-evicted files, `gh` auth, port 5173, disk. Must end without FAIL. |
| `clean-worktree.sh [--full]` | start of a session, between changes when `df -h /` is low | deletes `target/*/incremental` (`--full`: `cargo clean`, ~10 min rebuild). Refuses while a build or test runs. |
| `status.sh` | start, after each wake | epic, milestone issues and labels, open PRs, CI runs, worktree, last lines of the report. |
| `step-prompt.sh <name> <step> <n>` | before each agent | fetches the brief, writes the step prompt (guard shims, ports, background rule, attribution; the apply prompt carries `tdd-protocol.md`), prints its path. |
| `review-gate.sh <name>` | after apply | runs `tdd-check.sh`, lists commits, stat, added `skip`/`only`/`fixme`, removed test lines, package/electron/fixture changes, scenarios without a test of the same title. |
| `tdd-check.sh [range]` | inside `review-gate.sh` | checks the commit history against `tdd-protocol.md` (test commit first, `Red:`/`Green:` lines, no mixed commit). |
| `red-check.sh <commits…>` | after apply | replays each Red command on its own commit: `RED CONFIRMED`, `PARTLY RED` or `NOT RED`. |
| `wait-ci.sh change/<name>` | after the push | waits for every run of the pushed commit, reruns failed jobs once, `CI GREEN` or `CI RED after retry`. GitHub Actions are on again since #302: this is the gate. |
| `gate.sh [--desktop] [--pkg] "<specs>"` | only when Actions are off, and for the local desktop suite of a touchy change | typecheck, lint, unit, rust lint, core, given e2e specs, fluidity; `--desktop`, `--pkg` add the Electron and packaging suites. Run in the background with `timeout: 7200000`. |
| `finish.sh <pr> <n> <name> <next\|none> "<note>"` | merge | squash-merges, updates `main`, puts the worktree on `change/<next>`, ticks the issue, logs the report (`log-report.sh`), ticks the epic. Run with `REPO_ROOT=$W`. |
| `tick.sh`, `log-report.sh` | through `finish.sh`, and by hand after propose/apply | tick a Progress line; append the agent's report and the verdict to `$REPORT`. |
| `shims/git`, `shims/gh` | in the agents' `PATH` (set by the step prompt) | refuse `git push/remote/clean`, switching to `main`, `reset --hard`, all of `gh`. |

Agent tools: those of section 0 (own subagent tool or `orca orchestration`), `orca automations` (section 2). `npm run
screenshots -- <screen>` for the visual check (`AGENTS.md`).

## 5. The loop for one change `<name>`, issue `#<n>`

The pattern that worked (batches 6 and 7): **propose → apply → one review agent → archive, push, CI, merge**, with
the coordinator only reading short verdicts.

1. **Branch**: in the worktree, `git fetch origin && git checkout -B change/<name> origin/main` (or rebase an
   existing proposal branch on it). Tell the owner. Comment on the issue.
2. **Propose**: `P=$($S/step-prompt.sh <name> propose <n>)`, then launch an agent on `$P` (section 0). Then a **review-and-fix agent on the proposal** (against the brief: TDD order of
   `tasks.md`, layering, every scenario testable, interface screens listed); it commits its fixes. Tick `propose`.
3. **Apply**: `step-prompt.sh <name> apply <n>`, 30 min to 3 h. Give the agent a **hard stop time** (the deadline
   minus the time to review and merge). A large change is applied in parts with a stop point (server part, then page
   part). Never start an apply that cannot end before the deadline: leave the change PROPOSED.
4. **Review agent** (one subagent, report of at most ~15 lines): `review-gate.sh`, `red-check.sh` on the test commits
   (all of them for a risky change, else first, middle, last), a **security read** for every online or file-serving
   change, and the **visual check** for an interface change. It stops without merging at the first doubt. A defect it
   finds is fixed by a fix run, test-first, which counts as an attempt.
5. **Archive**: `step-prompt.sh <name> archive <n>`; `openspec/changes/<name>` must be under `archive/`.
6. **Push, PR, CI, merge** (one delegated agent): `git push -u origin change/<name>`, `gh pr create` (section 1),
   `wait-ci.sh`, local `test:desktop` if touchy, then `REPO_ROOT=$W EPIC=$(epic_of <n>) $S/finish.sh <pr> <n> <name>
   <next|none> "<gate run, owner flags>"`. Then fast-forward the main checkout by hand (`git -C $REPO_ROOT pull
   --ff-only` on `main`).

Where to resume:

| What you find | Next action |
|---|---|
| issue labelled `blocked` | the owner decides first; do not retry |
| branch `change/X`, no propose commit | propose |
| propose commit, `tasks.md` not fully ticked | apply (continues the ticked tasks) |
| `tasks.md` ticked, not reviewed | review agent |
| reviewed, not under `openspec/changes/archive/` | archive |
| archived, not pushed or PR open | push, PR, CI, `finish.sh` |
| PR merged, issue closed | next change of the run order, from fresh `origin/main` |

## 6. Rules of the owner (do not reopen)

- **No questions during a run.** Decide with the simplest reading of the brief, record the choice in `design.md`, the
  issue, the PR (owner flags) and the report.
- **Strict TDD** (`scripts/tdd-protocol.md`): a test written after its code is a failed attempt. A violation resets
  the branch to the propose commit and reruns apply once.
- **Two attempts per step, then stop**: label `blocked`, comment on the issue and the epic, leave branch and PR as they
  are, merge nothing broken, write the report. An interruption by the API or the quota is not an attempt.
- Never weaken, skip or delete a test; never regenerate parity fixtures to get to green.
- **Small coordinator context**: everything that prints long output (review, Red replay, gate, CI, PR, merge) is done
  by a subagent that returns a verdict of about 15 lines. Never print whole logs or diffs in the coordinator.
- **Visual check** for any change touching `src/app/`, `src/i18n/`, CSS, icons, drawn assets or desktop windows:
  `npm run screenshots` on the touched screens (and the example theme for online screens), every PNG looked at against
  the brief, a written verdict; a visible defect blocks like a red test. Images go to the orphan branch `screenshots`
  under `<change>/`, linked from the PR with `raw.githubusercontent.com` URLs. Third-party marks come from the official
  asset packs, never drawn from memory.
- **Desktop suite only when touchy**: `electron/`, `src/host/`, menus, windows, file handling, shortcuts,
  `package.json`, packaging, or a gesture shared by every shape. Say so in the note when skipped.
- **Disk**: `clean-worktree.sh` at each session start; under 10 GB free the server tests answer 507 `disk-low`.
- Never merge a red or doubtful gate to meet a deadline: leave the PR open.
- End of run: French summary for the owner (merged, next, every owner flag), the report updated, the automation
  removed. End of batch: full `npm run test:e2e` on `main` and a reminder of the manual checks listed in the epics.

## 7. Pitfalls still valid

- **`finish.sh <…> <next>` recreates `change/<next>` from `origin/main`** and overwrites a proposal already on that
  branch: pass `none` when the next branch holds work. Run with `REPO_ROOT=$W`; its `git checkout main` / `pull` error
  from the worktree is harmless. Its issue comment still says Actions are disabled: correct it by hand if it matters.
- **Red replay of desktop or packaged tests** reports a false `NOT RED` (it runs the `dist/` of the branch head):
  replay by hand: `git checkout --detach <commit>`, `npm run build:core`, `npx vite build`, `npm run build:electron`
  (and `cargo build -p board-cli` if needed), the Red command, back to the branch.
- `tdd-check.sh` flags `e2e/helpers/` and `e2e-desktop/helpers/` as test files, and text between the quoted command and
  `->` of a Red line: check by hand before calling it a violation.
- **Background limits**: an agent's background command is cut at 30 minutes (ask for the full e2e in groups);
  `gate.sh` needs `timeout: 7200000`.
- **Hung agent** (no transcript line for an hour): stop it, then resume it (section 0). **Repeated identical
  reports** (seen with Claude Code subagents): a background monitor of the agent is still alive; stop the agent if it
  keeps waking. A stopped
  propose agent leaves an untracked `openspec/changes/<name>/`: delete it.
- **Agents give wrong commit hashes from memory**: the prompts ask them to copy from `git log --oneline`.
- **iCloud** (main checkout under `~/Documents`): evicted files (`Resource deadlock avoided`) are fixed with
  `brctl download <file>`; duplicate refs named `<ref> 2` under `.git/refs` break `git fetch`: delete them after checking.
- **Port 5173** may serve another checkout: never kill it, use the env ports.
- **After a merge that edits `package.json`**, run `npm install` in every checkout that serves the app.
- **`main` moved during a change**: rebase before the gate and run the specs of the arrived commits.
- `openspec validate` without `--strict` (OpenSpec 2.1.1 fails every long requirement in strict mode).
- Known failure on this Mac only: `e2e/text-style.spec.ts` "A font that fails to load…" (Caveat in `~/Library/Fonts`).
- A high load after a wake (`sysctl -n vm.loadavg`) makes local suites fail in unrelated tests and skews fluidity:
  let CI judge.
- macOS shell: `sed -i ''`, no `timeout`, zsh arrays start at 1 and do not word-split variables.

The former version of this skill, with every session log, is `SKILL.old` next to this file.
