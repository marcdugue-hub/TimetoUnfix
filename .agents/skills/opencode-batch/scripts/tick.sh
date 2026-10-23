#!/bin/bash
# Usage: tick.sh <issue> <label>   ticks the checkbox "- [ ] <label>" in the body of the issue.
# Labels used by the briefs: propose, apply, archive, "pull request merged".
n="$1"; label="$2"
body=$(gh issue view "$n" --json body --jq .body) || exit 1
tmp=$(mktemp)
printf '%s' "$body" | sed "s/^- \[ \] $label\$/- [x] $label/" > "$tmp"
gh issue edit "$n" --body-file "$tmp" >/dev/null
rm -f "$tmp"
