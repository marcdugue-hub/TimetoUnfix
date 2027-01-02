#!/usr/bin/env bash
# Serves the built web page with the board-server, as the online mode deploys it (change
# online-client, design D9): `vite build` into a folder of the temporary folder named by the port,
# then the board-server with that folder as `web_root`, a fresh data directory, on
# TTUFX_SERVED_PORT (7172 by default). Started after the dev server, whose `predev` has built
# apps/editor/src/core-pkg.
set -euo pipefail
cd "$(dirname "$0")/../../.."
port="${TTUFX_SERVED_PORT:-7172}"
web="${TMPDIR:-/tmp}/ttufx-e2e-web-$port"
config="${TMPDIR:-/tmp}/board-server-served-$port.toml"
data="$(mktemp -d "${TMPDIR:-/tmp}/board-server-served-data-$port.XXXXXX")"
npx vite build --logLevel warn --outDir "$web" --emptyOutDir
{
	printf 'listen = "127.0.0.1:%s"\n' "$port"
	printf 'data_dir = "%s"\n' "$data"
	printf 'web_root = "%s"\n' "$web"
	cat tests/e2e/live-sync/board-server.toml
} >"$config"
bash tooling/scripts/cargo.sh build -q -p board-server
exec target/debug/board-server --config "$config"
