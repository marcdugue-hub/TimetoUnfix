#!/usr/bin/env bash
# Builds board-wasm and generates the JavaScript package in apps/editor/src/core-pkg (git-ignored).
# The wasm-bindgen CLI version must equal the wasm-bindgen crate version (crates/board-wasm).
set -euo pipefail
cd "$(dirname "$0")/../.."

# Homebrew's rustup is keg-only: put it first so cargo honors rust-toolchain.toml.
if command -v brew >/dev/null 2>&1; then
	rustup_bin="$(brew --prefix rustup 2>/dev/null || true)/bin"
	[ -d "$rustup_bin" ] && PATH="$rustup_bin:$PATH"
fi

cargo build -p board-wasm --release --target wasm32-unknown-unknown
wasm-bindgen --target web --out-dir apps/editor/src/core-pkg --out-name board \
	target/wasm32-unknown-unknown/release/board_wasm.wasm
