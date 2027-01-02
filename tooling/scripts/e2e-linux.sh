#!/usr/bin/env bash
# Runs end-to-end tests in the Chromium of the GitHub Ubuntu runner (change ci-online, design D5):
#   npm run test:e2e:linux -- tests/e2e/<file>.spec.ts[:<line>] [more Playwright arguments]
# Builds the image of tooling/scripts/e2e-linux/Dockerfile, starts the dev server on the host (port
# TTUFX_PORT, default 5174, so that it does not collide with a running `npm run dev`), and runs
# `playwright test --project=chromium` in the container against it. The servers of the online tests
# are not started: run those with `npm run test:e2e`, or in CI. Needs Docker.
set -euo pipefail
cd "$(dirname "$0")/../.."
port="${TTUFX_PORT:-5174}"
version="$(node -p "require('@playwright/test/package.json').version")"
image="ttufx-e2e-linux:$version"
docker build -q --build-arg "PLAYWRIGHT_VERSION=$version" -t "$image" tooling/scripts/e2e-linux >/dev/null

log="$(mktemp "${TMPDIR:-/tmp}/ttufx-e2e-linux-vite.XXXXXX")"
npm run dev -- --port "$port" --strictPort --host 0.0.0.0 >"$log" 2>&1 &
vite=$!
trap 'kill "$vite" 2>/dev/null || true; pkill -P "$vite" 2>/dev/null || true' EXIT
until curl -sf "http://localhost:$port" >/dev/null; do
	kill -0 "$vite" 2>/dev/null || { cat "$log"; exit 1; }
	sleep 1
done

# Only expose the inputs used by Playwright. Keep reports on the host.
mkdir -p temp/test-results
mounts=()
for input in package.json playwright.config.ts tsconfig.json node_modules tooling tests assets apps/editor/src crates; do
	mounts+=(-v "$PWD/$input:/work/$input:ro")
done
docker run --rm --ipc=host -e TTUFX_PORT="$port" "${mounts[@]}" -v "$PWD/temp/test-results:/work/temp/test-results" -w /work "$image" \
	bash -c 'node tooling/scripts/e2e-linux/proxy.mjs & sleep 1; npx playwright test --project=chromium "$@"' \
	_ "$@"
