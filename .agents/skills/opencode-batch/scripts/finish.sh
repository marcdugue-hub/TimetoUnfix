#!/bin/bash
# Usage: finish.sh <pr> <issue> <change> <next-change|none> "<note for the report>"
# Squash-merges the PR (CI is disabled since 2026-10-25: run the local gate first), updates main, puts the worktree on the
# branch of the next change (or on a scratch branch), ticks the issue, logs the report and
# updates the epic. Stops without merging if the PR does not end up MERGED.
. "$(dirname "$0")/env.sh"
pr="$1"; issue="$2"; change="$3"; next="$4"; note="$5"
cd "$REPO_ROOT" || exit 1
gh pr merge "$pr" --squash --delete-branch >/dev/null 2>&1
state=$(gh pr view "$pr" --json state --jq .state)
[ "$state" = MERGED ] || { echo "PR $pr is not merged: $state"; exit 1; }
git checkout -q main 2>/dev/null; git pull -q origin main
cd "$WORKTREE" && git fetch -q origin
if [ "$next" != none ]; then git checkout -q -B "change/$next" origin/main; else git checkout -q -B baseline origin/main; fi
git branch -D "change/$change" >/dev/null 2>&1
"$SKILL_DIR/scripts/tick.sh" "$issue" archive
"$SKILL_DIR/scripts/tick.sh" "$issue" "pull request merged"
"$SKILL_DIR/scripts/log-report.sh" "$change" archive "$issue" "$note"
gh issue comment "$issue" --body "Done: PR #$pr merged (squash). GitHub Actions are disabled (owner decision, 2026-10-25): checked by the local gate instead." >/dev/null
gh issue edit "$EPIC" --body "$(gh issue view "$EPIC" --json body --jq .body | sed "s/^- \[ \] #$issue /- [x] #$issue /")" >/dev/null
echo "merged #$pr; worktree on $(git branch --show-current); main=$(git -C "$REPO_ROOT" log --oneline -1)"
