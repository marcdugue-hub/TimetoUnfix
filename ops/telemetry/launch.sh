#!/usr/bin/env bash
# Launch a coding agent with development telemetry.
# Usage: ops/telemetry/launch.sh <claude|opencode> [agent args...]
# 1. verifies (or starts) the OpenObserve receiver and refuses to launch if it stays down;
# 2. exports the OTLP variables (Claude Code ignores them in repo settings files);
# 3. execs the agent.
set -eu

DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$DIR/../.." && pwd)"

agent="${1:-}"
[ -n "$agent" ] || { echo "usage: $0 <claude|opencode> [args...]" >&2; exit 64; }
shift

"$DIR/ensure.sh" || { echo "telemetry: refusing to launch '$agent' without a working receiver." >&2; exit 1; }

# shellcheck disable=SC1091
. "$DIR/.env"
auth="$(printf '%s:%s' "$OPENOBSERVE_USER" "$OPENOBSERVE_PASSWORD" | base64 | tr -d '\n')"

branch="$(git -C "$ROOT" rev-parse --abbrev-ref HEAD 2>/dev/null || echo none)"
case "$branch" in
  change/*) change="${branch#change/}" ;;
  *)        change="none" ;;
esac

# Marks the session as launched through this script (read by check-session.sh).
export TIMETOUNFIX_TELEMETRY=1

case "$agent" in
  claude)
    export CLAUDE_CODE_ENABLE_TELEMETRY=1
    export OTEL_METRICS_EXPORTER=otlp
    export OTEL_LOGS_EXPORTER=otlp
    export OTEL_EXPORTER_OTLP_PROTOCOL=http/protobuf
    export OTEL_EXPORTER_OTLP_ENDPOINT=http://127.0.0.1:5080/api/default
    export OTEL_EXPORTER_OTLP_HEADERS="Authorization=Basic ${auth},stream-name=claude_code"
    export OTEL_RESOURCE_ATTRIBUTES="project=timetounfix,openspec.change=${change}"
    # Content logging (ADR 0006): lets a change be audited afterwards. Data stays on this machine.
    export OTEL_LOG_USER_PROMPTS=1            # prompt text
    export OTEL_LOG_ASSISTANT_RESPONSES=1     # agent reply text (where choices are explained)
    export OTEL_LOG_TOOL_DETAILS=1            # bash commands, file paths, commit SHA and branch
    export OTEL_METRICS_INCLUDE_REPOSITORY=1  # vcs.* repository attributes
    ;;
  opencode)
    # OpenCode telemetry has its own setting; only the receiver check applies for now.
    ;;
  *)
    echo "telemetry: unknown agent '$agent' (expected claude or opencode)." >&2
    exit 64
    ;;
esac

cd "$ROOT"
exec "$agent" "$@"
