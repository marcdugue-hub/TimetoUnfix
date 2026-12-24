#!/bin/bash
# Sourced by the other scripts of the skill. Every value can be overridden from the environment.
SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
# The main checkout, even when this skill is run from a worktree: the parent of the shared .git dir.
MAIN_ROOT="$(cd "$(git -C "$SKILL_DIR" rev-parse --path-format=absolute --git-common-dir)/.." && pwd -P)"
# The checkout the git commands of the scripts run in (finish.sh is run with REPO_ROOT=<worktree>).
REPO_ROOT="${REPO_ROOT:-$MAIN_ROOT}"
# The dedicated Orca worktree where the subagents work (outside iCloud Drive).
WORKTREE="${WORKTREE:-$HOME/orca/workspaces/TimetoUnfix/ui-batch-2}"
WT_SEL="path:$WORKTREE"
# Batch state (env files, briefs, step prompts and logs, gate results, deadline, STOP): the git-ignored .cache/batch
# of the main checkout, one place for every checkout and worktree.
STATE="${STATE:-$MAIN_ROOT/.cache/batch}"
# The agents are Claude subagents (Agent tool) since 2026-10-28; Opus 5.5 by order of the owner since 2026-11-08.
MODEL="${MODEL:-opus}"
AGENT_LABEL="${AGENT_LABEL:-Claude Opus 5.5}"
EPIC="${EPIC:-203}"
MILESTONE="${MILESTONE:-Batch 2026-11-22}"
# The owner's report file (git-ignored folder _Marc of the main checkout).
REPORT="${REPORT:-$MAIN_ROOT/_Marc/20261122_batch5_change_report.md}"
GUARD_PATH="$SKILL_DIR/scripts/shims"
mkdir -p "$STATE/runs" "$STATE/briefs"
