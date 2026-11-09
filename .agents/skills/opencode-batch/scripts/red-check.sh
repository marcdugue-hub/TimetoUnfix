#!/bin/bash
# Usage: red-check.sh <test-commit> [<test-commit> ...]   (run in the batch worktree, clean tree, on the change branch)
# Replays the Red command of each test commit on the code as it was at that commit (implementation not yet written)
# and reports whether it really fails. Rebuilds the WASM core at that commit when crates/ differs from the branch
# head, and again at the end. Restores the branch. Exit 1 if any Red command passes ("NOT RED").
. "$(dirname "$0")/env.sh"
cd "$WORKTREE" || exit 1
export PATH="$(brew --prefix rustup)/bin:$PATH"
[ -z "$(git status --porcelain)" ] || { echo "dirty worktree, stop"; exit 2; }
branch=$(git branch --show-current); head=$(git rev-parse HEAD); rc=0
rebuild=0
for c in "$@"; do
  # A Red line may hold several commands: "Red: '<cmd1>' -> <failure>; '<cmd2>' -> <failure>".
  # Every quoted segment directly followed by "->" is a command (a quote inside a failure text is not).
  cmds=$(git log -1 --format=%B "$c" | python3 -c '
import re, sys
line = next((l for l in sys.stdin if l.startswith("Red:")), "")
for m in re.finditer(r"'"'"'([^'"'"']+)'"'"'\s*->", line): print(m.group(1))')
  if [ -z "$cmds" ]; then echo "$c: no replayable Red command"; rc=1; continue; fi
  git checkout -q --detach "$c" || exit 2
  if ! git diff --quiet "$c" "$head" -- crates; then npm run build:core >/dev/null 2>&1; rebuild=1; fi
  red=0; green=0
  while IFS= read -r cmd; do
    echo "== $c  Red: $cmd"
    bash -c "$cmd" >"$STATE/runs/red-check.out" 2>&1 </dev/null; status=$?
    tail -n 6 "$STATE/runs/red-check.out" | cut -c1-200
    if [ $status -eq 0 ]; then green=$((green + 1)); echo "   passes (exit 0)"; else red=$((red + 1)); echo "   fails (exit $status)"; fi
  done <<< "$cmds"
  if [ $red -eq 0 ]; then echo "$c: NOT RED (the commands pass before the implementation)"; rc=1
  elif [ $green -gt 0 ]; then echo "$c: PARTLY RED ($red failing, $green passing: read the commit, a guard may be declared)"
  else echo "$c: RED CONFIRMED ($red command(s))"; fi
done
git checkout -q "$branch"
[ $rebuild -eq 1 ] && npm run build:core >/dev/null 2>&1
exit $rc
