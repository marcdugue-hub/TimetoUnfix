#!/bin/bash
# Usage: run-step.sh <change-name> <propose|apply|archive> <issue-number>
# Runs ONE OpenCode step (model $MODEL) in the dedicated worktree, with the git/gh guards, and
# writes $STATE/runs/<change>-<step>.log and, at the very end, <log>.exit holding the exit code.
# The worktree must already be on branch change/<change-name>. Normally started by go-step.sh.
set -u
. "$(dirname "$0")/env.sh"
change="$1"; step="$2"; issue="$3"
brief="$STATE/briefs/$issue.md"
gh issue view "$issue" --json body --jq .body | sed '/^## Progress/,$d' > "$brief" || exit 66
log="$STATE/runs/${change}-${step}.log"; : > "$log"; rm -f "$log.exit"
export PATH="$GUARD_PATH:$(brew --prefix rustup)/bin:$PATH"

common="You are an autonomous coding agent. Nobody can answer questions: never ask one, decide with the simplest reading of the brief and record choices in design.md. Read AGENTS.md first, then the brief at $brief (decisions of the owner, follow them exactly; it is the GitHub issue #$issue). You work in $WORKTREE on branch change/$change (already checked out; do not change branch). Load the unfix-model skill before writing any spec, design or test that depends on unFIX semantics. You cannot push, merge or use gh: the coordinator does that. Never kill, stop or restart a process you did not start yourself (a dev server on port 5173 may belong to the owner: if Playwright reuses a server that serves another checkout, run your tests on another port instead of killing it, or report it). Commit locally with Conventional Commits. Never weaken, skip or delete a test. If truly blocked, stop and end your final message with a line starting with BLOCKED:. End your final message with a short report: what you did, commands run with results, files changed, doubts."

case "$step" in
  propose) task="STEP PROPOSE of OpenSpec change '$change'. Use the openspec-propose skill to create the change named exactly '$change' with all artifacts (proposal, design, specs, tasks) following the rules of openspec/config.yaml. Before writing a delta spec for an existing capability, read that spec in full with 'openspec show <id> --type spec'. Scenario names must be stable and unique (tests reuse them as '<Requirement> › <Scenario>'). Then run 'openspec validate $change' and fix every error. Write no implementation code. Commit everything with message 'docs(openspec): propose $change'." ;;
  apply) task="STEP APPLY of OpenSpec change '$change'. Use the openspec-apply-change skill and implement ALL tasks of the change in order, test first (write the failing Playwright or unit test, run it and watch it fail, then implement). Tick each task in tasks.md when done. When finished run: npm run lint, npm run lint:rust, npm run typecheck, npm run test:core, npm run test:unit and the FULL npm run test:e2e (chromium); fix every failure at its cause. Commit in logical commits (feat/test/refactor) ending with a commit that has tasks.md fully ticked. Do not archive." ;;
  archive) task="STEP ARCHIVE of OpenSpec change '$change'. Use the openspec-archive-change skill. When asked whether to sync the delta specs to the main specs, sync them (answer yes, do not ask). Check afterwards that openspec/changes/$change moved under openspec/changes/archive/ and that openspec/specs/ now holds the new requirements. Run 'openspec validate --all' if available and npm run lint. Commit with message 'chore(openspec): archive $change, sync main specs'." ;;
  *) echo "unknown step: $step"; exit 64 ;;
esac

cd "$WORKTREE" || exit 65
echo "[$(date +%H:%M:%S)] START $change $step (issue #$issue)" | tee -a "$log"
set -o pipefail
ops/telemetry/launch.sh opencode run --auto --model "$MODEL" --title "$change $step" "$common

$task" 2>&1 | tee -a "$log"
code=${PIPESTATUS[0]}
echo "[$(date +%H:%M:%S)] END exit=$code" | tee -a "$log"
echo "$code" > "$log.exit"
