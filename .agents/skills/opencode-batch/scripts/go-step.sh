#!/bin/bash
# Usage: go-step.sh <change-name> <propose|apply|archive> <issue-number>
# Opens an Orca terminal in the worktree that runs run-step.sh (the owner can watch it live) and
# blocks until the step has written its exit file. Run it with run_in_background: a step lasts
# from about 10 minutes (propose, archive) to about 30 (apply).
. "$(dirname "$0")/env.sh"
change="$1"; step="$2"; issue="$3"
rm -f "$STATE/runs/$change-$step.log.exit"
orca terminal create --worktree "$WT_SEL" --title "$change $step" \
  --command "$SKILL_DIR/scripts/run-step.sh $change $step $issue" --json >/dev/null || { echo "orca terminal failed"; exit 1; }
orca worktree set --worktree "$WT_SEL" --comment "$change: $step running" --json >/dev/null 2>&1
until [ -f "$STATE/runs/$change-$step.log.exit" ]; do sleep 10; done
echo "exit=$(cat "$STATE/runs/$change-$step.log.exit")"
