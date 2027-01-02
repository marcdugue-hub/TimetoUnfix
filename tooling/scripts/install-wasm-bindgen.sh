#!/usr/bin/env bash
# Installs the wasm-bindgen CLI at the exact version of the wasm-bindgen crate locked in
# Cargo.lock (the two must match). Used by CI; on a developer machine see AGENTS.md.
set -euo pipefail
cd "$(dirname "$0")/../.."
version="$(awk '/^name = "wasm-bindgen"$/ { getline; gsub(/version = |"/, ""); print; exit }' Cargo.lock)"
if [ -z "$version" ]; then echo "wasm-bindgen not found in Cargo.lock" >&2; exit 1; fi
if command -v wasm-bindgen >/dev/null 2>&1 && [ "$(wasm-bindgen --version | awk '{print $2}')" = "$version" ]; then
	echo "wasm-bindgen $version already installed"
	exit 0
fi
cargo install wasm-bindgen-cli --version "$version" --locked
