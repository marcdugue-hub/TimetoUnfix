#!/usr/bin/env bash
# Starts the board-server of the live-sync e2e tests (collab-spike, design D8) on
# TTUFX_SERVER_PORT (7171 by default): the configuration of tests/e2e/live-sync/board-server.toml with
# the listening address of that port and a fresh data directory of the temporary folder (change
# sync-server, design D12), written to a file of the temporary folder named by the port.
set -euo pipefail
cd "$(dirname "$0")/../../.."
port="${TTUFX_SERVER_PORT:-7171}"
config="${TMPDIR:-/tmp}/board-server-e2e-$port.toml"
data="$(mktemp -d "${TMPDIR:-/tmp}/board-server-e2e-data-$port.XXXXXX")"
{
	printf 'listen = "127.0.0.1:%s"\n' "$port"
	printf 'data_dir = "%s"\n' "$data"
	cat tests/e2e/live-sync/board-server.toml
} >"$config"
# The fake OpenID Connect provider of tests/e2e/owner-auth.spec.ts is built with it (change owner-auth).
bash tooling/scripts/cargo.sh build -q -p board-server -p board-oidc-fake
exec temp/target/debug/board-server --config "$config"
