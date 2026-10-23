#!/bin/bash
# Usage: status.sh   -> read-only snapshot of the batch: epic, issues, PRs, worktree, last report.
. "$(dirname "$0")/env.sh"
echo "=== Epic #$EPIC"; gh issue view "$EPIC" --json body,state --jq '.state, .body' | head -30
echo; echo "=== Issues of the milestone"
gh issue list --milestone "$MILESTONE" --state all --json number,title,state,labels \
  --jq '.[]|"#\(.number) \(.state) [\(.labels|map(.name)|join(","))] \(.title)"' | sort
echo; echo "=== Open pull requests"
gh pr list --state open --json number,title,headRefName --jq '.[]|"#\(.number) \(.headRefName)  \(.title)"'
echo; echo "=== Recent CI runs"
gh run list --limit 6 --json workflowName,status,conclusion,headBranch --jq '.[]|"\(.headBranch)  \(.workflowName) \(.status) \(.conclusion)"'
echo; echo "=== Worktree $WORKTREE"
if [ -d "$WORKTREE" ]; then git -C "$WORKTREE" status -sb | head -5; git -C "$WORKTREE" log --oneline -3; else echo "MISSING (see SKILL.md, Preflight)"; fi
echo; echo "=== Main checkout $REPO_ROOT"; git -C "$REPO_ROOT" status -sb | head -3
echo; echo "=== iCloud: evicted (dataless) files in the main checkout (must be 0 to work offline)"
find "$REPO_ROOT" -path "$REPO_ROOT/node_modules" -prune -o -flags +dataless -type f -print 2>/dev/null | wc -l
echo; echo "=== Last lines of the report"; tail -n 12 "$REPORT" 2>/dev/null | cut -c1-200
