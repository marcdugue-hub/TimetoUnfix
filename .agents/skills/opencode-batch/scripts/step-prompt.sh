#!/bin/bash
# Usage: step-prompt.sh <change-name> <propose|apply|archive> <issue-number>
# Writes the brief of the issue and the prompt of ONE step to $STATE, and prints the path of the prompt.
# The coordinator then launches a Claude subagent (Agent tool, model from env.sh, run_in_background) whose
# prompt is "Read <path> and do exactly what it says". The worktree must already be on change/<name>.
# Why the background rule below exists (2026-10-29): a monitor left running by the legend apply agent kept waking it after its
# final report, and the harness then forced it to send the same report again, six times, each one reaching the coordinator.
set -u
. "$(dirname "$0")/env.sh"
change="$1"; step="$2"; issue="$3"
brief="$STATE/briefs/$issue.md"
gh issue view "$issue" --json body --jq .body | sed '/^## Progress/,$d' > "$brief" || exit 66
prompt="$STATE/runs/${change}-${step}.prompt.md"
rust="$(brew --prefix rustup)/bin"

common="You are an autonomous coding agent (a subagent of the coordinator). Nobody can answer questions: never ask one, decide with the simplest reading of the brief and record choices in design.md. Read AGENTS.md first, then the brief at $brief (decisions of the owner, follow them exactly; it is the GitHub issue #$issue). You work in $WORKTREE on branch change/$change (already checked out; do not change branch). Load the unfix-model skill before writing any spec, design or test that depends on unFIX semantics.

Shell rules (every Bash call): start with 'cd $WORKTREE && export PATH=\"$GUARD_PATH:$rust:\$PATH\" && ...' (the shell does not keep state between calls; the shims in front refuse git push, git remote, git clean, switching to main, git reset --hard and all of gh). You cannot push, merge or use gh: the coordinator does that. Never kill, stop or restart a process you did not start yourself (a dev server on port 5173 may belong to the owner: if Playwright reuses a server that serves another checkout, run your tests on another port with TTUFX_PORT, or report it). Commit locally with Conventional Commits, ending the message with the line 'Co-Authored-By: $AGENT_LABEL <noreply@anthropic.com>'. Never weaken, skip or delete a test. Run long commands (the e2e suite) with a generous timeout or in the background and poll their output. Background rule: before your final report, stop every command, wait and monitor you started in the background, and never kill by a pattern that is not unique to your own process (use the PID of what you started, never pkill -f on a command line). If truly blocked, stop and end your final message with a line starting with BLOCKED:.

End your final message with a short report: what you did, commands run with results, files changed, whether the failing tests were written first, doubts."

case "$step" in
  propose) task="STEP PROPOSE of OpenSpec change '$change'. Use the openspec-propose skill to create the change named exactly '$change' with all artifacts (proposal, design, specs, tasks) following the rules of openspec/config.yaml. Before writing a delta spec for an existing capability, read that spec in full with 'openspec show <id> --type spec'. Scenario names must be stable and unique (tests reuse them as '<Requirement> › <Scenario>'). tasks.md must be ordered for strict TDD: for each scenario or small group of scenarios of one requirement, first a task 'Write the failing test <Requirement> › <Scenario> (command to run, expected failure)', then a task 'Implement it', then, when needed, a 'Refactor' task; never an implementation task without the test task before it. Read AGENTS.md section Workflow. Then run 'openspec validate $change' and fix every error (do not use --strict: since OpenSpec 2.1.1 strict mode fails on requirements longer than 500 characters, which every spec of this project has; never shorten an existing requirement to please it). Write no implementation code. Commit everything with message 'docs(openspec): propose $change'." ;;
  apply) task="STEP APPLY of OpenSpec change '$change'. Use the openspec-apply-change skill and implement ALL tasks of the change in order, under the STRICT TDD PROTOCOL given at the end of this prompt (it overrides any looser wording of a skill or of the brief): no implementation line before its failing test has been written, run, seen failing and committed. Tick each task in tasks.md in the implementation commit that completes it. When finished run: npm run lint, npm run lint:rust, npm run typecheck, npm run test:core, npm run test:unit and the FULL npm run test:e2e (chromium); fix every failure at its cause (a failure caused by your own change gets a new test commit first if no test caught it). npm run test:desktop only if the change is touchy (see the working rules of the brief). Do not archive. Your final report must contain the table required by the protocol." ;;
  archive) task="STEP ARCHIVE of OpenSpec change '$change'. Use the openspec-archive-change skill. When asked whether to sync the delta specs to the main specs, sync them (answer yes, do not ask). Check afterwards that openspec/changes/$change moved under openspec/changes/archive/ and that openspec/specs/ now holds the new requirements. Run 'openspec validate --all' if available and npm run lint. Commit with message 'chore(openspec): archive $change, sync main specs'." ;;
  *) echo "unknown step: $step" >&2; exit 64 ;;
esac
printf '%s\n\n%s\n' "$common" "$task" > "$prompt"
if [ "$step" = apply ]; then printf '\n--- STRICT TDD PROTOCOL ---\n%s\n' "$(cat "$SKILL_DIR/scripts/tdd-protocol.md")" >> "$prompt"; fi
echo "$prompt"
