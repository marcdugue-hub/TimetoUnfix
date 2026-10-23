#!/bin/bash
# Usage: log-report.sh <change> <step> <issue> "<verdict of the coordinator>"
# Appends the final report of the agent (what follows its last "> build" line in the step log)
# and the verdict to the owner's report file.
. "$(dirname "$0")/env.sh"
change="$1"; step="$2"; issue="$3"; verdict="$4"
mkdir -p "$(dirname "$REPORT")"
[ -f "$REPORT" ] || printf '# Batch UI 2026-10-22: rapports des sous-agents OpenCode (%s)\n\nCoordinateur: Claude. Un bloc par étape; verdict du coordinateur après relecture.\n' "$MODEL" > "$REPORT"
log="$STATE/runs/${change}-${step}.log"
{
  printf '\n---\n\n## %s / %s (issue #%s) — %s\n\n' "$change" "$step" "$issue" "$(date '+%Y-%m-%d %H:%M')"
  printf '**Verdict du coordinateur:** %s\n\n**Rapport de l agent:**\n\n' "$verdict"
  awk '/^> build · /{buf=""; next} {buf=buf $0 "\n"} END{printf "%s", buf}' "$log" | sed '/^\[[0-9:]*\] END/d'
} >> "$REPORT"
