#!/bin/bash
# Usage: gate.sh [--desktop] [--pkg] "<space separated e2e spec files>"
# The local gate (GitHub Actions are off), run in the batch worktree on the archived branch. Writes
# $STATE/gate-result.txt and ends it with GATE-DONE. Run it with run_in_background, then read the file.
#   always:      typecheck, lint, test:unit, lint:rust, test:core, the given e2e specs + replay-fixtures, fluidity
#   --desktop:   npm run build + npm run test:desktop (touchy changes only, see SKILL.md)
#   --pkg:       the packaging step (build:electron, build:cli, package --dir, test:packaged); implies --desktop
# The fluidity numbers are worth little when `sysctl -n vm.loadavg` is high (it is printed).
. "$(dirname "$0")/env.sh"
desktop=0; pkg=0
while [ "${1:-}" = "--desktop" ] || [ "${1:-}" = "--pkg" ]; do
  [ "$1" = "--pkg" ] && { pkg=1; desktop=1; }; [ "$1" = "--desktop" ] && desktop=1; shift
done
specs="${1:-}"
cd "$WORKTREE" || exit 1
export PATH="$(brew --prefix rustup)/bin:$PATH"
out="$STATE/gate-result.txt"; : > "$out"; tmp="$(mktemp)"
{
for c in "npm run typecheck" "npm run lint" "npm run test:unit" "npm run lint:rust" "npm run test:core"; do
  echo "== $c"; bash -c "$c" > "$tmp" 2>&1; echo "exit=$?"; tail -4 "$tmp"
done
echo "== e2e touched + replay"; TTUFX_PORT=5199 npx playwright test $specs e2e/replay-fixtures.spec.ts --project=chromium 2>&1 | grep -E "^\s+[0-9]+ (passed|failed|flaky|skipped)|✘"
echo "== fluidity"; sysctl -n vm.loadavg
TTUFX_PORT=5199 npx playwright test e2e/fluidity.spec.ts --project=chromium-fluidity --no-deps 2>&1 | grep -E "moveP95Ms|passed|failed" | sed -E 's/.*"scenario":"([^"]*)".*"moveP95Ms":([^,]*),.*/\1 p95=\2/'
if [ "$desktop" = 1 ]; then
  echo "== desktop"; npm run build >/dev/null 2>&1 || echo "BUILD FAILED"
  npm run test:desktop 2>&1 | grep -E "^\s+[0-9]+ (passed|failed|flaky|skipped)|✘|error"
fi
if [ "$pkg" = 1 ]; then
  echo "== packaged"; npm run build:electron >/dev/null 2>&1 || echo "BUILD ELECTRON FAILED"
  npm run build:cli >/dev/null 2>&1 || echo "BUILD CLI FAILED"
  npm run package -- --dir 2>&1 | tail -3
  TTUFX_APP="$PWD/release/mac-arm64/TimeToUnfix.app/Contents/MacOS/TimeToUnfix" npm run test:packaged 2>&1 | grep -E "^\s+[0-9]+ (passed|failed|flaky|skipped)|✘|error"
fi
echo GATE-DONE
} >> "$out" 2>&1
rm -f "$tmp"
