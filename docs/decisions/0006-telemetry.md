# 0006 - Development telemetry

**Status**: Accepted (2026-10-11); mechanism revised the same day

## Context

The owner wants to supervise the development process with telemetry, and wants the receiving Docker stack verified before every LLM launch. Langfuse (found locally) only ingests OTLP traces, while Claude Code exports metrics and logs, so it does not fit. Claude Code also **ignores `OTEL_*` exporter variables set in a repository's `.claude/settings*.json`**; they must come from the shell or `~/.claude/settings.json`.

## Decision

- Receiver: OpenObserve (single container) defined in `ops/telemetry/compose.yml`, bound to localhost. Credentials are generated into `ops/telemetry/.env` (git-ignored).
- Mechanism: `ops/telemetry/launch.sh <claude|opencode> [args]` checks the receiver, starts Docker Desktop and the stack if needed, blocks if it stays unreachable, exports the OTLP variables, then runs the agent. No global configuration is touched.
- Signals: metrics and logs/events (tokens, cost, tool calls, durations). Traces are beta and off by default.
- Prompt and response contents are never exported (the default).
- The OpenSpec change name is derived from the branch `change/<name>` and attached as a resource attribute.
- A personal (git-ignored) `UserPromptSubmit` hook may call `ops/telemetry/ensure.sh` to block prompts when the receiver is down.

## Consequences

- Sessions started without the launcher export nothing.
- OpenCode telemetry wiring (its own OpenTelemetry setting) is not verified yet; the launcher only checks the stack for it.
