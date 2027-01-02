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

# Keep any missing or mismatched CLI installation private to this checkout.
export PATH="$PWD/.cache/wasm-bindgen/bin:$PATH"
CARGO_INSTALL_ROOT="$PWD/.cache/wasm-bindgen" bash tooling/scripts/install-wasm-bindgen.sh
cargo build -p board-wasm --release --target wasm32-unknown-unknown
node tooling/scripts/bindings.ts
