#!/bin/bash
# Usage: wait-ci.sh <branch>
# Waits until every workflow run of the branch HEAD that is on origin has completed. If one failed
# it reruns the failed jobs ONCE and waits again. Prints "CI GREEN" (exit 0) or "CI RED after
# retry" (exit 1). Run it with run_in_background: the E2E workflow takes 8 to 20 minutes.
. "$(dirname "$0")/env.sh"
b="$1"
git -C "$WORKTREE" fetch -q origin
sha=$(git -C "$WORKTREE" rev-parse "origin/$b") || { echo "no such remote branch: $b"; exit 2; }
sleep 20
for attempt in 1 2; do
  while :; do
    out=$(gh run list --branch "$b" --limit 20 --json databaseId,workflowName,status,conclusion,headSha | SHA="$sha" python3 -c "
import json,os,sys
runs=[r for r in json.load(sys.stdin) if r['headSha']==os.environ['SHA']]
seen={}
for r in runs: seen.setdefault(r['workflowName'],r)
print(json.dumps(list(seen.values())))")
    pending=$(echo "$out" | python3 -c "import json,sys; print(sum(1 for r in json.load(sys.stdin) if r['status']!='completed'))")
    [ "$pending" = 0 ] && [ "$out" != "[]" ] && break
    sleep 15
  done
  bad=$(echo "$out" | python3 -c "import json,sys; print(' '.join(str(r['databaseId']) for r in json.load(sys.stdin) if r['conclusion'] not in ('success','skipped','neutral')))")
  if [ -z "$bad" ]; then
    echo "CI GREEN (attempt $attempt)"
    echo "$out" | python3 -c "import json,sys; [print(' ',r['workflowName'],r['conclusion']) for r in json.load(sys.stdin)]"
    exit 0
  fi
  if [ "$attempt" = 1 ]; then
    echo "failed runs: $bad -> rerun once"
    for id in $bad; do gh run rerun "$id" --failed >/dev/null 2>&1; done
    sleep 30
  else
    echo "CI RED after retry: $bad"
    exit 1
  fi
done
