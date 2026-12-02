# 0098 — The live mode: `ttufx mcp`, a local socket and a token

- **Date**: 2026-12-02
- **Status**: Accepted pending the owner's review (owner's decisions of 2026-11-22, issue #202)
- **Change**: `agent-mcp` (issue #202, UI batch 2026-11-22), last change of the agent block, after
  `agent-commands` (0093), `agent-commands-board` (0094), `agent-cli` (0095), `agent-render`
  (0096) and `agent-skill` (0097).
- **Builds on** decision 0095 (the command line), 0096 (`ttufx render`), 0097 (the skill and its
  dialog), the desktop shell (0017, 0018) and the packaging (0019).

## Context

An agent could build a `.ttufx` file with `ttufx`, but the user could not watch it nor undo its
steps. The owner decided on a live mode: an MCP server in the `ttufx` binary that drives the open
app, opt-in, protected by a token, local only, visible to the user, and one undo step per command.

## Decisions

1. **A hand-written JSON-RPC layer** (D1): `ttufx mcp` serves MCP over stdio, one message per
   line, in `crates/board-cli/src/mcp.rs`: `initialize` (the known protocol versions
   `2024-11-05` to `2025-11-25`, the client's when known, else the latest), `ping`, `tools/list`,
   `tools/call`, notifications ignored, `-32700`, `-32600` (batches included), `-32601`,
   `-32602`. No MCP crate: `rmcp` brings `tokio` and a macro server for five methods, grows the
   shipped binary and the audit surface of a security-sensitive change.
2. **Ten tools** (D2, D8): the file tools `new`, `apply`, `describe`, `render`, `kinds`, `schema`
   run the subcommand of the same name with `--json` and in-memory streams (one behaviour, no
   second implementation), their arguments checked against their `inputSchema`
   (`invalidArguments` with a pointer); the live tools `list_windows`, `apply_commands`,
   `describe_window`, `render_window` reach the app.
3. **A local socket, never a TCP port** (D3): `<userData>/agent/agent.sock` on macOS and Linux
   (the folder 700, the socket 600, a stale socket replaced at start; a path over 100 bytes falls
   back to a folder of the temporary folder named after a hash of the user data folder), a named
   pipe named after a hash of the user data folder on Windows. Nothing listens while the
   preference is off.
4. **`TTUFX_SOCKET` beside `TTUFX_TOKEN`**: the configuration the app shows gives `ttufx` the
   address of the app, so that `ttufx` never guesses a user data folder per system, per dev launch
   or per test.
5. **The token** (D4, D5): 32 random bytes from the main process, in hexadecimal, stored with the
   preference in `<userData>/agent-access.json` (mode 600, written through a temporary file), never
   in a document. It travels in every request and is compared in constant time (SHA-256 of both,
   then `timingSafeEqual`); a wrong token answers `wrongToken` and opens no session. Regenerate
   closes the sessions (`tokenChanged`); turning the preference off forgets the token, closes the
   sessions (`liveModeOff`) and removes the socket; turning it on again gives a new token.
6. **The relay and the undo** (D4, D7): the main process sends a request to the page of the target
   window (by id, else the front document window), one at a time per window, and keeps an answer
   only from that window with that request id. The page applies each command through
   `BoardGateway.applyCommand`, one recorded input and one undo step each, interleaved with the
   user's gestures; a run stops at its first failing command and keeps the ones before it.
7. **Visible and revocable** (D7): a badge in the top bar while a session is open ("Agent
   connected · <client>"), which opens the Agent skill dialog; its Live mode section holds the
   switch (off by default), the token, the configuration, the client names and Disconnect, which
   closes every session (`disconnected`, final for that `ttufx mcp` process: `sessionClosed`).
8. **The skill** (D9): its section "Live mode" gives the Claude Code and opencode configurations,
   the tools, and when to prefer the live mode or the file mode.

## Consequences

- A local process of the same user can read `agent-access.json` and use the token: the same trust
  boundary as the user's own files; the preference is off by default and the badge shows a
  session.
- **Open point**: the Windows named pipe gets Node's default security descriptor, which other
  local users may be able to open. The token is still required for every request; an owner-only
  ACL needs a native module, left for a later change.
