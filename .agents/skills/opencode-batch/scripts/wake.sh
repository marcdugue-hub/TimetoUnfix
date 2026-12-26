#!/bin/bash
# Usage: wake.sh   -> the precheck of the batch automation (SKILL.md, section 2). Orca runs it outside any terminal.
# Exit 1, Orca skips the fire (no new session): the deadline is past, STOP exists, Orca did not answer, or the
#   coordinator recorded in $STATE/coordinator.terminal is alive; it is then mailed $STATE/wake-prompt.md, unless an
#   earlier wake is still unread (a busy coordinator gets one wake, not one per fire).
# Exit 0, Orca starts a fresh coordinator with the automation's prompt: no coordinator is recorded, or its terminal is
#   closed or no longer holds an agent.
. "$(dirname "$0")/env.sh"
ORCA="${ORCA_CLI_COMMAND:-$(command -v orca || echo /Applications/Orca.app/Contents/Resources/bin/orca)}"
PY="$(command -v python3 || echo /usr/bin/python3)"

[ "$(date +%s)" -lt "$(cat "$STATE/deadline" 2>/dev/null || echo 0)" ] || { echo "deadline past: skip"; exit 1; }
[ ! -e "$STATE/STOP" ] || { echo "STOP present: skip"; exit 1; }

h="$(cat "$STATE/coordinator.terminal" 2>/dev/null)"
[ -n "$h" ] || { echo "no coordinator recorded: fresh session"; exit 0; }

# alive, gone, or error (Orca busy or restarting: skip rather than start a second coordinator).
state="$("$ORCA" terminal show --terminal "$h" --json 2>/dev/null | "$PY" -c '
import json, sys
try:
    d = json.load(sys.stdin)
except ValueError:
    print("error"); sys.exit()
if not d.get("ok"):
    # A handle this Orca does not know (closed long ago, or Orca restarted) is gone.
    print("gone" if d.get("error", {}).get("code") == "terminal_handle_stale" else "error"); sys.exit()
t = d["result"]["terminal"]
print("alive" if t.get("connected") and t.get("agentIdentity") else "gone")')"
case "$state" in
  gone) echo "coordinator $h gone: fresh session"; exit 0 ;;
  alive) ;;
  *) echo "Orca did not answer for $h: skip"; exit 1 ;;
esac

unread="$("$ORCA" orchestration inbox --terminal "$h" --limit 20 --json 2>/dev/null | "$PY" -c '
import json, sys
try:
    m = json.load(sys.stdin)["result"]["messages"]
except (ValueError, KeyError):
    print(1); sys.exit()
print(sum(1 for x in m if x.get("subject") == "Batch wake" and not x.get("handled")))')"
[ "$unread" = 0 ] || { echo "an earlier wake of $h is unread: skip"; exit 1; }

# A terminal mailbox needs a sender terminal; the coordinator's own handle is the only one the precheck knows.
if "$ORCA" orchestration send --from "$h" --to "$h" --type handoff --subject "Batch wake" \
  --body-file "$STATE/wake-prompt.md" --json >/dev/null 2>&1; then
  echo "wake mailed to $h"
else
  echo "mail to $h failed: skip"
fi
exit 1
