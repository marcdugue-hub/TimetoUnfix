#!/bin/bash
# Usage: review-gate.sh <change-name>   (run in the batch worktree, after apply, before archive)
# Prints what the coordinator reads after an apply step: commits, stat, added skip/only/fixme, removed test
# lines, package/electron/fixture changes, and the delta-spec scenarios that have no test of the same title.
# Read the output yourself; scenarios already missing on main (an old, untested title) are not the change's fault.
. "$(dirname "$0")/env.sh"
change="$1"; cd "$WORKTREE" || exit 1
git status --short | head -3
echo "--- strict TDD history check (tdd-check.sh; a VIOLATION fails the gate):"
"$SKILL_DIR/scripts/tdd-check.sh"; tdd=$?
git log --oneline origin/main..HEAD
git diff --stat origin/main..HEAD | grep -v openspec/changes | tail -45
echo "--- skip/only/fixme added (a Rust .skip(1) iterator is harmless):"
git diff origin/main..HEAD -U0 -- e2e e2e-desktop crates src | grep -E '^\+.*(\.skip|\.only|fixme|#\[ignore\]|test\.fail)'
echo "--- removed test lines:"
git diff origin/main..HEAD -U0 -- 'e2e/*.spec.ts' 'e2e-desktop/*.ts' 'crates/*/tests/*.rs' 'src/**/*.test.ts' | grep -E '^-' | grep -v '^---' | cut -c1-190
echo "--- package.json / electron / host / fixtures touched:"
git diff origin/main..HEAD --stat -- package.json package-lock.json electron src/host crates/board-core/tests/fixtures | tail -3
echo "--- scenarios without a test of the same title:"
python3 - "$change" <<'PY'
import re,glob,sys
change=sys.argv[1]
txt=""
for f in glob.glob("e2e/**/*.ts",recursive=True)+glob.glob("e2e-desktop/*.ts")+glob.glob("e2e-packaged/*.ts")+glob.glob("src/**/*.test.ts",recursive=True)+glob.glob("electron/*.test.ts")+glob.glob("scripts/**/*.test.ts",recursive=True)+glob.glob("crates/**/*.rs",recursive=True): txt+=open(f).read()
# A Rust test names its scenario in a doc comment that may wrap: join the continuation lines.
txt+=re.sub(r"\n\s*///\s*"," ",txt)
tot=0;missing=[]
for f in glob.glob(f"openspec/changes/{change}/specs/*/spec.md"):
    for m in re.finditer(r"^#### Scenario: (.+)$",open(f).read(),re.M):
        tot+=1
        if m.group(1).strip() not in txt: missing.append((f.split('/')[-2],m.group(1).strip()))
print("scenarios",tot,"missing",len(missing))
for x in missing: print(x)
PY
echo
if [ "${tdd:-0}" -ne 0 ]; then echo "REVIEW GATE: TDD VIOLATION -> failed attempt: reset the branch to the propose commit and rerun apply (SKILL.md, strict TDD)"; fi
echo "Next: red-check.sh on sampled test commits (first, middle, last; all of them for a risky change)."
