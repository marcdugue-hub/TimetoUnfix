#!/bin/bash
# Usage: clean-worktree.sh [--full]   -> frees disk space taken by the build caches of the batch worktree.
# Run it at the start of every batch session (SKILL.md, "Start of a session"), never while an agent, a gate or a
# test runs in the worktree: it refuses when a cargo, rustc, playwright or vite process works there.
# Default: deletes target/*/incremental (regenerable; the next build is a little slower). --full: cargo clean
# (the next build:core and test:core rebuild everything, about 10 minutes).
# Why (2026-12-08): target/ of the worktree reached 77 GB, the disk fell under 10 GB free and the server tests
# answered 507 disk-low, which looked like a failure of the change.
. "$(dirname "$0")/env.sh"
busy=$(ps -eo command | grep -E "cargo|rustc|playwright|vite" | grep -v grep | grep -c "$WORKTREE")
if [ "$busy" != 0 ]; then echo "REFUSED: $busy build or test processes work in $WORKTREE; clean later."; exit 1; fi
echo "before: $(df -h / | awk 'NR==2 {print $4}') free, target $(du -sh "$WORKTREE/target" 2>/dev/null | cut -f1)"
if [ "${1:-}" = --full ]; then
  (cd "$WORKTREE" && export PATH="$(brew --prefix rustup)/bin:$PATH" && cargo clean -q)
else
  rm -rf "$WORKTREE"/target/*/incremental "$WORKTREE"/target/*/*/incremental
fi
echo "after:  $(df -h / | awk 'NR==2 {print $4}') free, target $(du -sh "$WORKTREE/target" 2>/dev/null | cut -f1)"
