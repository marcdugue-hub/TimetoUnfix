#!/bin/bash
# Usage: preflight.sh   -> checks that the batch can run; prints OK/FAIL lines, exits 1 on a FAIL.
# Read-only except for copying the git-ignored telemetry .env into the worktree.
. "$(dirname "$0")/env.sh"
fail=0
ok()  { echo "OK   $1"; }
bad() { echo "FAIL $1"; fail=1; }

orca status --json >/dev/null 2>&1 && ok "Orca is running" || bad "Orca is not reachable (orca open --json)"
[ -d "$WORKTREE/.git" ] || [ -f "$WORKTREE/.git" ] && ok "worktree exists: $WORKTREE" || bad "worktree missing: create it (SKILL.md, Setup)"
git -C "$WORKTREE" status -sb >/dev/null 2>&1 && ok "git works in the worktree" || bad "git fails in the worktree (iCloud-evicted .git file? run: brctl download on the file)"
[ -d "$WORKTREE/node_modules" ] && ok "node_modules installed" || bad "run npm ci in the worktree"
[ -d "$WORKTREE/src/core-pkg" ] && ok "WASM core built" || bad "run npm run build:core in the worktree (rustup on PATH)"
if [ ! -f "$WORKTREE/ops/telemetry/.env" ] && [ -f "$REPO_ROOT/ops/telemetry/.env" ]; then
  cp "$REPO_ROOT/ops/telemetry/.env" "$WORKTREE/ops/telemetry/.env" && chmod 600 "$WORKTREE/ops/telemetry/.env"
fi
[ -f "$WORKTREE/ops/telemetry/.env" ] && ok "telemetry .env present in the worktree" || bad "ops/telemetry/.env missing"
"$REPO_ROOT/ops/telemetry/ensure.sh" >/dev/null 2>&1 && ok "telemetry receiver is up" || bad "telemetry receiver is down (ops/telemetry/ensure.sh)"
opencode models 2>/dev/null | grep -qx "$MODEL" && ok "model $MODEL is known to OpenCode" || bad "model $MODEL unknown to OpenCode"
n=$(find "$REPO_ROOT" -path "$REPO_ROOT/node_modules" -prune -o -flags +dataless -type f -print 2>/dev/null | wc -l | tr -d ' ')
[ "$n" = 0 ] && ok "no iCloud-evicted file in the main checkout" || bad "$n iCloud-evicted files in the main checkout (find ... -flags +dataless | xargs brctl download)"
gh auth status >/dev/null 2>&1 && ok "gh is authenticated" || bad "gh is not authenticated"
if lsof -i :5173 -sTCP:LISTEN >/dev/null 2>&1; then echo "WARN a process listens on :5173 (a dev server of the owner?). Playwright reuses it and would test the wrong checkout: do not kill it, run the tests on another port."; fi
exit $fail
