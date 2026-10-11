# 0006 - Development telemetry

**Status**: Accepted (2026-10-11); mechanism and content logging revised the same day

## Context

The owner wants to supervise the development process with telemetry, and wants the receiving Docker stack verified before every LLM launch. Langfuse (found locally) only ingests OTLP traces, while Claude Code exports metrics and logs, so it does not fit. Claude Code also **ignores `OTEL_*` exporter variables set in a repository's `.claude/settings*.json`**; they must come from the shell or `~/.claude/settings.json`.

## Decision

- Receiver: OpenObserve (single container) defined in `ops/telemetry/compose.yml`, bound to localhost. Credentials are generated into `ops/telemetry/.env` (git-ignored).
- Mechanism: `ops/telemetry/launch.sh <claude|opencode> [args]` checks the receiver, starts Docker Desktop and the stack if needed, blocks if it stays unreachable, exports the OTLP variables, then runs the agent. No global configuration is touched.
- Signals: metrics and logs/events (tokens, cost, tool calls, durations). Traces are beta and off by default.
- Content logging is **on** (revised 2026-10-11; the first version kept prompts and responses out). `launch.sh` exports `OTEL_LOG_USER_PROMPTS=1`, `OTEL_LOG_ASSISTANT_RESPONSES=1`, `OTEL_LOG_TOOL_DETAILS=1` and `OTEL_METRICS_INCLUDE_REPOSITORY=1`. Goal: audit afterwards how a change was implemented, which choices the agent made, and cross-check them with the pull request (commit SHA and branch on `git commit`, `file_path` of edits, `prompt_id` / `session_id` / `message_uuid` as join keys).
- Not enabled: tool output contents (`OTEL_LOG_TOOL_CONTENT`, needs the beta traces), and raw API bodies (`OTEL_LOG_RAW_API_BODIES`). The session transcript under `~/.claude/projects/` already holds them and `message_uuid` links the two.
- The OpenSpec change name is derived from the branch `change/<name>` and attached as a resource attribute. It is read once at launch: a branch switch inside a session is not reflected. `git_branch` on commit events gives the real branch and can be used to re-attribute afterwards.
- Freshness: metrics export every 60 s (default), logs every 5 s. Cost and token panels are built on the `api_request` log events, not on metrics, and the dashboard auto-refreshes.
- A personal (git-ignored) `UserPromptSubmit` hook may call `ops/telemetry/ensure.sh` to block prompts when the receiver is down.

- Launch warning: `ops/telemetry/check-session.sh <claude|opencode>` reports when a session runs without telemetry and prints the launcher command. Claude Code calls it from a personal (git-ignored) `SessionStart` hook; OpenCode from the project plugin `.opencode/plugins/telemetry-check.js` (toast on session creation). Claude is checked on the real OTLP variables; OpenCode on a `TIMETOUNFIX_TELEMETRY=1` marker exported by `launch.sh`.

## Consequences

- Sessions started without the launcher export nothing, and now show a warning at start.
- OpenCode telemetry wiring (its own OpenTelemetry setting) is not verified yet; the launcher only checks the stack for it. Content logging applies to Claude Code only.
- Privacy: prompts, replies, bash commands and file paths are stored in clear in the local OpenObserve volume. A command that carries a secret (an `Authorization` header, a password) is stored with it. The receiver is bound to `127.0.0.1` and the volume is not in git, but anything that reads or exports that volume sees the content. Avoid putting secrets on a command line, and do not share an export of the stream without reviewing it.
- Content flags are read at launch: only sessions started through `launch.sh` after this revision record content.
- The reasoning (thinking) of the agent is not exported; decisions are read from reply texts, OpenSpec artifacts (`design.md`, `tasks.md`), commit messages and the transcript.
