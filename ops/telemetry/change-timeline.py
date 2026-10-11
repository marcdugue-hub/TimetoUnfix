#!/usr/bin/env python3
"""Print the chronology of an OpenSpec change from the local OpenObserve telemetry.

Usage: ops/telemetry/change-timeline.py <change> [--hours N] [--api] [--json]
  <change>  value of openspec_change (branch change/<change>); 'none' for sessions outside a change
  --hours   look-back window, default 720 (30 days)
  --api     also list every api_request (noisy); the cost per prompt is always shown
  --json    raw events instead of the readable timeline

Groups events by prompt_id: the user prompt, the agent reply, the tools called, commits, and the cost.
Content (prompt text, commands, file paths, SHA) is only present for sessions launched with the content flags
of ADR 0006; older events show <REDACTED> or no detail. Credentials come from ops/telemetry/.env, never printed.
Read-only. Used to cross-check the pull request (git_commit_id <-> gh pr view --json commits).
"""
import base64, json, re, sys, time, urllib.request
from pathlib import Path

ENV = Path(__file__).resolve().parent / ".env"
BASE = "http://127.0.0.1:5080/api/default"


def creds():
    vals = {}
    for line in ENV.read_text().splitlines():
        m = re.match(r"^(\w+)=(.*)$", line.strip())
        if m:
            vals[m.group(1)] = m.group(2).strip("'\"")
    return vals["OPENOBSERVE_USER"], vals["OPENOBSERVE_PASSWORD"]


def search(sql, hours, size=5000):
    u, p = creds()
    now = int(time.time() * 1e6)
    body = {"query": {"sql": sql, "start_time": now - int(hours * 3600 * 1e6), "end_time": now,
                      "from": 0, "size": size}}
    req = urllib.request.Request(
        f"{BASE}/_search?type=logs", method="POST", data=json.dumps(body).encode(),
        headers={"Authorization": "Basic " + base64.b64encode(f"{u}:{p}".encode()).decode(),
                 "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read().decode()).get("hits", [])


def clip(s, n):
    s = " ".join(str(s).split())
    return s if len(s) <= n else s[: n - 1] + "…"


def params(ev):
    raw = ev.get("tool_parameters")
    if not raw:
        return ""
    try:
        d = json.loads(raw)
    except (TypeError, ValueError):
        return clip(raw, 140)
    for k in ("bash_command", "full_command", "file_path", "path", "pattern", "url", "skill"):
        if d.get(k):
            return clip(d[k], 140)
    return clip(json.dumps(d), 140)


def main(argv):
    args = [a for a in argv if not a.startswith("--")]
    flags = {a for a in argv if a.startswith("--")}
    hours = 720.0
    if "--hours" in argv:
        hours = float(argv[argv.index("--hours") + 1])
        args = [a for a in args if a != argv[argv.index("--hours") + 1]]
    if len(args) != 1 or not re.fullmatch(r"[A-Za-z0-9._-]+", args[0]):
        print(__doc__, file=sys.stderr)
        return 64
    change = args[0]

    kinds = ["user_prompt", "assistant_response", "tool_result", "skill_activated"]
    if "--api" in flags:
        kinds.append("api_request")
    in_list = ",".join(f"'{k}'" for k in kinds)
    events = search(f"select * from \"claude_code\" where openspec_change='{change}' "
                    f"and event_name in ({in_list}) order by _timestamp asc", hours)
    costs = {r["prompt_id"]: r for r in search(
        "select prompt_id, count(*) as requests, sum(cost_usd) as cost_usd, sum(output_tokens) as output_tokens "
        f"from \"claude_code\" where openspec_change='{change}' and event_name='api_request' group by prompt_id",
        hours)}

    if "--json" in flags:
        print(json.dumps(events, indent=1))
        return 0
    if not events:
        print(f"No event for change '{change}' in the last {hours:g} h.")
        return 0

    prompts, order = {}, []
    for ev in events:
        pid = ev.get("prompt_id") or "(no prompt_id)"
        if pid not in prompts:
            prompts[pid] = []
            order.append(pid)
        prompts[pid].append(ev)

    commits = []
    for pid in order:
        evs = prompts[pid]
        c = costs.get(pid, {})
        t0 = evs[0].get("event_timestamp", "")[:19].replace("T", " ")
        print(f"\n=== {t0}  prompt {pid[:8]}  {c.get('requests', 0)} API req, "
              f"{float(c.get('cost_usd') or 0):.3f} USD, {c.get('output_tokens', 0)} output tokens")
        for ev in evs:
            t = ev.get("event_timestamp", "")[11:19]
            name = ev["event_name"]
            if name == "user_prompt":
                txt = ev.get("prompt")
                print(f"  {t} USER   {clip(txt, 220) if txt and txt != '<REDACTED>' else '<content not recorded> (' + str(ev.get('prompt_length', '?')) + ' chars)'}")
            elif name == "assistant_response":
                txt = ev.get("response")
                print(f"  {t} AGENT  {clip(txt, 220) if txt and txt != '<REDACTED>' else '<content not recorded> (' + str(ev.get('response_length', '?')) + ' chars)'}")
            elif name == "tool_result":
                ok = "ok " if ev.get("success") == "true" else "ERR"
                who = ev.get("decision_source", "")
                extra = params(ev)
                print(f"  {t} TOOL   {ok} {ev.get('tool_name', '?'):<10} {ev.get('duration_ms', '?'):>6} ms  [{who}] {extra}")
                if ev.get("git_commit_id"):
                    commits.append((ev["git_commit_id"], ev.get("git_branch", "?")))
                    print(f"           COMMIT {ev['git_commit_id']} on {ev.get('git_branch', '?')}")
            elif name == "skill_activated":
                print(f"  {t} SKILL  {ev.get('skill_name', '?')}")
            elif name == "api_request":
                print(f"  {t} API    {ev.get('model', '?')} in={ev.get('input_tokens')} out={ev.get('output_tokens')} "
                      f"cost={float(ev.get('cost_usd') or 0):.4f}")
    if commits:
        print("\nCommits seen (compare with: gh pr view --json commits):")
        for sha, br in commits:
            print(f"  {sha}  {br}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
