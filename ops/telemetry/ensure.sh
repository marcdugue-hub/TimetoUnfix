#!/usr/bin/env bash
# Make sure the local OpenObserve receiver is up. Exit 0 when healthy, 1 otherwise.
# Starts Docker Desktop (macOS) and the compose stack when needed.
# Used by launch.sh, and usable as a UserPromptSubmit hook (exit 2 blocks the prompt: see --hook).
set -u

DIR="$(cd "$(dirname "$0")" && pwd)"
HEALTH_URL="http://127.0.0.1:5080/healthz"
HOOK_MODE=0
[ "${1:-}" = "--hook" ] && HOOK_MODE=1

log() { echo "telemetry: $*" >&2; }
healthy() { curl -fsS -m 2 -o /dev/null "$HEALTH_URL" 2>/dev/null; }
fail() {
  log "$1"
  if [ "$HOOK_MODE" -eq 1 ]; then exit 2; fi
  exit 1
}

if [ ! -f "$DIR/.env" ]; then
  # OpenObserve requires upper, lower, digit and special characters.
  pw="Aa1!$(openssl rand -hex 16)"
  printf "OPENOBSERVE_USER=dev@timetounfix.local\nOPENOBSERVE_PASSWORD='%s'\n" "$pw" > "$DIR/.env"
  chmod 600 "$DIR/.env"
  log "generated $DIR/.env"
fi

healthy && exit 0

command -v docker >/dev/null 2>&1 || fail "docker is not installed; telemetry receiver unavailable."

if ! docker info >/dev/null 2>&1; then
  if [ "$(uname)" = "Darwin" ]; then
    log "Docker daemon not running; starting Docker Desktop..."
    open -a Docker >/dev/null 2>&1 || true
  fi
  for _ in $(seq 1 60); do
    docker info >/dev/null 2>&1 && break
    sleep 2
  done
  docker info >/dev/null 2>&1 || fail "Docker daemon did not start within 2 minutes."
fi

log "starting OpenObserve..."
if ! out="$(docker compose -f "$DIR/compose.yml" --env-file "$DIR/.env" up -d --quiet-pull 2>&1)"; then
  echo "$out" >&2
  fail "docker compose up failed."
fi

for _ in $(seq 1 45); do
  healthy && { log "receiver is up."; exit 0; }
  sleep 2
done
fail "OpenObserve did not become healthy at $HEALTH_URL."
