#!/bin/bash
# Usage: tdd-check.sh [range]   (run in the batch worktree; default range origin/main..HEAD)
# Reads the commit history of the apply step and reports every break of the strict TDD protocol
# (scripts/tdd-protocol.md). Exit code 1 on a violation. Also prints each Red line for the coordinator.
. "$(dirname "$0")/env.sh"
cd "$WORKTREE" || exit 1
python3 - "${1:-origin/main..HEAD}" <<'PY'
import re, subprocess, sys
rng = sys.argv[1]
def git(*a): return subprocess.run(["git", *a], capture_output=True, text=True).stdout
raw = git("log", "--reverse", "--format=%H%x1f%s%x1f%b%x1e", rng)
commits = []
for rec in raw.split("\x1e"):
    rec = rec.strip("\n")
    if not rec: continue
    h, s, b = rec.split("\x1f", 2)
    files = [f for f in git("diff-tree", "--no-commit-id", "--name-only", "-r", "--root", h).splitlines() if f]
    commits.append(dict(h=h[:9], s=s, b=b, files=files))
TEST = re.compile(r"^(e2e/|e2e-desktop/|e2e-packaged/|crates/[^/]+/tests/)|\.(test|spec)\.tsx?$")
IMPL = re.compile(r"^(src/|electron/|crates/[^/]+/(src|Cargo\.toml)|crates/[^/]+/build)")
def kind(f): return "test" if TEST.search(f) else ("impl" if IMPL.search(f) else "other")
def typ(s):
    m = re.match(r"^(\w+)(\([^)]*\))?!?:", s); return m.group(1) if m else "?"
start = 0
for i, c in enumerate(commits):
    if c["s"].startswith("docs(openspec): propose"): start = i + 1
apply_commits = [c for c in commits[start:] if not c["s"].startswith("chore(openspec): archive")]
bad, review, rows = [], [], []
if not apply_commits:
    print("TDD: no apply commit in range", rng); sys.exit(0)
if typ(apply_commits[0]["s"]) != "test":
    bad.append(f'{apply_commits[0]["h"]} first apply commit is not a test commit: {apply_commits[0]["s"]}')
tested = False
for c in apply_commits:
    t = typ(c["s"]); kinds = {kind(f) for f in c["files"]}
    has_test, has_impl = "test" in kinds, "impl" in kinds
    red = re.search(r"^Red:\s*(.*)$", c["b"], re.M); green = re.search(r"^Green:\s*(.*)$", c["b"], re.M)
    stub = re.search(r"^(Stub|Inline):", c["b"], re.M)
    if t == "test":
        if not red: bad.append(f'{c["h"]} test commit without a "Red:" line: {c["s"]}')
        elif red.group(1).startswith("n/a"): review.append(f'{c["h"]} Red n/a: {red.group(1)[:120]}')
        elif not re.match(r"'.+'\s*->", red.group(1)): bad.append(f'{c["h"]} Red line not of the form Red: \'<command>\' -> <failure>')
        if has_impl and not stub: bad.append(f'{c["h"]} test commit touches implementation files without a Stub:/Inline: line')
        if has_impl and stub: review.append(f'{c["h"]} test commit with Stub/Inline touches: ' + ", ".join(f for f in c["files"] if kind(f) == "impl")[:160])
        # Inline Rust tests live in a source file: the protocol allows them with an "Inline:" line (listed above for review).
        inline = re.search(r"^Inline:", c["b"], re.M) and any(f.endswith(".rs") for f in c["files"])
        if not has_test and not inline: bad.append(f'{c["h"]} test commit that touches no test file: {c["s"]}')
        tested = True
        if red: rows.append((c["h"], red.group(1)[:150]))
    elif t in ("feat", "fix", "perf"):
        if has_impl:
            if not tested: bad.append(f'{c["h"]} implementation commit with no test commit since the previous one: {c["s"]}')
            if not green: bad.append(f'{c["h"]} implementation commit without a "Green:" line')
            tested = False
        if has_test: bad.append(f'{c["h"]} implementation commit also changes test files: ' + ", ".join(f for f in c["files"] if kind(f) == "test")[:160])
    elif t == "refactor":
        if has_test: bad.append(f'{c["h"]} refactor commit changes test files')
        if has_impl and not green: bad.append(f'{c["h"]} refactor commit without a "Green:" line')
    else:
        if has_impl: bad.append(f'{c["h"]} a "{t}" commit changes implementation files (hidden implementation?): {c["s"]}')
        if has_test and t not in ("docs", "chore", "style"): review.append(f'{c["h"]} "{t}" commit changes tests: {c["s"]}')
        if has_test and t in ("docs", "chore", "style"): review.append(f'{c["h"]} "{t}" commit changes tests, read it: {c["s"]}')
print(f"TDD check over {len(apply_commits)} apply commits ({rng}):")
for h, r in rows: print("  Red", h, r)
for r in review: print("  REVIEW", r)
for b in bad: print("  VIOLATION", b)
print("TDD:", "VIOLATIONS" if bad else "OK")
sys.exit(1 if bad else 0)
PY
