#!/usr/bin/env bash
# Runs cargo with Homebrew's keg-only rustup first in PATH, so rust-toolchain.toml is honored.
set -euo pipefail
cd "$(dirname "$0")/../.."
if command -v brew >/dev/null 2>&1; then
	rustup_bin="$(brew --prefix rustup 2>/dev/null || true)/bin"
	[ -d "$rustup_bin" ] && PATH="$rustup_bin:$PATH"
fi
exec cargo "$@"
