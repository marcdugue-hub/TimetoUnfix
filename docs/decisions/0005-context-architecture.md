# 0005 - Context architecture

**Status**: Accepted (2026-10-11)

## Context

Agents must work with a clear context that pollutes as little as possible. Several agents are used (Claude Code, OpenCode), so files must follow cross-agent conventions.

## Decision

- Always-on: `AGENTS.md` only (no `CLAUDE.md`; Claude Code falls back to `AGENTS.md`). About 60 lines: identity, collaboration rules, SDD+TDD workflow, git rules, pointers. No unFIX knowledge, no product specs, no decision rationale.
- On demand: skills in `.agents/skills/` (OpenCode reads it natively), exposed to Claude Code through the symlink `.claude/skills -> ../.agents/skills`. `unfix-model` is a router to `unfix/*.md`; it copies nothing.
- Decisions live here in `docs/decisions/`; product intent in `docs/prd.md`; open product questions in `docs/open-questions.md`. None are loaded by default.
- OpenSpec: `openspec init --tools agents --profile core`; `openspec/config.yaml` `context` stays short, TDD rules sit in `rules.*` and `operations.apply.guidance` so they cost nothing until needed.
- `unfix/` is read-only for this project; it is maintained by a separate agent.

## Consequences

- On Windows a clone without `core.symlinks` turns the symlink into a text file; this only affects Claude Code on Windows. Switch to a generated copy if Windows contributors appear.
- OpenSpec skills are named `openspec-explore`, `openspec-propose`, `openspec-apply-change`, `openspec-archive-change`, `openspec-sync-specs`, `openspec-update-change`.
