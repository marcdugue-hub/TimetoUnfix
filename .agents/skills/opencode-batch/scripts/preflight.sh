#!/bin/bash
# Usage: preflight.sh   -> checks that the batch can run; prints OK/FAIL lines, exits 1 on a FAIL.
# Read-only.
. "$(dirname "$0")/env.sh"
fail=0
ok()  { echo "OK   $1"; }
bad() { echo "FAIL $1"; fail=1; }

[ -d "$WORKTREE/.git" ] || [ -f "$WORKTREE/.git" ] && ok "worktree exists: $WORKTREE" || bad "worktree missing: create it (SKILL.md, Setup)"
git -C "$WORKTREE" status -sb >/dev/null 2>&1 && ok "git works in the worktree" || bad "git fails in the worktree (iCloud-evicted .git file? run: brctl download on the file)"
[ -d "$WORKTREE/node_modules" ] && ok "node_modules installed" || bad "run npm ci in the worktree"
[ -d "$WORKTREE/src/core-pkg" ] && ok "WASM core built" || bad "run npm run build:core in the worktree (rustup on PATH)"
n=$(find "$REPO_ROOT" -path "$REPO_ROOT/node_modules" -prune -o -flags +dataless -type f -print 2>/dev/null | wc -l | tr -d ' ')
[ "$n" = 0 ] && ok "no iCloud-evicted file in the main checkout" || bad "$n iCloud-evicted files in the main checkout (find ... -flags +dataless | xargs brctl download)"
gh auth status >/dev/null 2>&1 && ok "gh is authenticated" || bad "gh is not authenticated"
if lsof -i :5173 -sTCP:LISTEN >/dev/null 2>&1; then echo "WARN a process listens on :5173 (a dev server of the owner?). Playwright reuses it and would test the wrong checkout: do not kill it, run the tests on another port."; fi
exit $fail
