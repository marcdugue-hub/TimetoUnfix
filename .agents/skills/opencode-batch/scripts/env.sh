#!/bin/bash
# Sourced by the other scripts of the skill. Every value can be overridden from the environment.
SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
# The checkout that holds the skill (the owner's main checkout, or any other).
# The main checkout, even when this skill is run from a worktree: the parent of the shared .git dir.
REPO_ROOT="${REPO_ROOT:-$(cd "$(git -C "$SKILL_DIR" rev-parse --path-format=absolute --git-common-dir)/.." && pwd -P)}"
# The dedicated Orca worktree where the subagents work (outside iCloud Drive).
WORKTREE="${WORKTREE:-$HOME/orca/workspaces/TimetoUnfix/ui-batch-2}"
WT_SEL="path:$WORKTREE"
# Logs of the steps and the briefs fetched from the issues. Not in the repo, not in /tmp.
STATE="${STATE:-$HOME/.cache/ttufx-batch}"
# The agents are Claude subagents (Agent tool) since 2026-10-28; Opus 5.5 by order of the owner since 2026-11-08.
MODEL="${MODEL:-opus}"
AGENT_LABEL="${AGENT_LABEL:-Claude Opus 5.5}"
EPIC="${EPIC:-153}"
MILESTONE="${MILESTONE:-UI batch 2026-11-05}"
# The owner's report file (git-ignored folder _Marc of the main checkout).
REPORT="${REPORT:-$REPO_ROOT/_Marc/20261105_batch4_change_report.md}"
GUARD_PATH="$SKILL_DIR/scripts/shims"
mkdir -p "$STATE/runs" "$STATE/briefs"
