#!/usr/bin/env bash
# Warn when a coding agent session runs without development telemetry.
# Usage: ops/telemetry/check-session.sh <claude|opencode>
# - claude:   SessionStart hook. Prints {"systemMessage": ...} (shown to the user) when telemetry is off.
# - opencode: read by .opencode/plugins/telemetry-check.js. Prints a plain message when telemetry is off.
# Prints nothing when telemetry is on. Always exits 0: a warning must never block the session.
set -u

agent="${1:-}"

case "$agent" in
  claude)
    # launch.sh exports these; Claude Code ignores them in repo settings files, so they only come from the launcher.
    if [ "${CLAUDE_CODE_ENABLE_TELEMETRY:-}" = "1" ] && [ -n "${OTEL_EXPORTER_OTLP_ENDPOINT:-}" ]; then exit 0; fi
    ;;
  opencode)
    # OpenCode has no OTLP variables set by the launcher yet; launch.sh marks its sessions instead.
    if [ "${TIMETOUNFIX_TELEMETRY:-}" = "1" ]; then exit 0; fi
    ;;
  *)
    echo "usage: $0 <claude|opencode>" >&2
    exit 0
    ;;
esac

msg="Telemetry is OFF for this $agent session. Quit and relaunch from the project root with: ops/telemetry/launch.sh $agent"

if [ "$agent" = "claude" ]; then
  printf '{"systemMessage": "%s"}\n' "$msg"
else
  printf '%s\n' "$msg"
fi
