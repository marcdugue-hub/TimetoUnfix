#!/usr/bin/env bash
# Starts the board-server of the live-sync e2e tests (collab-spike, design D8) on
# TTUFX_SERVER_PORT (7171 by default): the configuration of e2e/live-sync/board-server.toml with
# the listening address of that port, written to a file of the temporary folder named by the port.
set -euo pipefail
cd "$(dirname "$0")/../.."
port="${TTUFX_SERVER_PORT:-7171}"
config="${TMPDIR:-/tmp}/board-server-e2e-$port.toml"
{
	printf 'listen = "127.0.0.1:%s"\n' "$port"
	cat e2e/live-sync/board-server.toml
} >"$config"
bash scripts/cargo.sh build -q -p board-server
exec target/debug/board-server --config "$config"
