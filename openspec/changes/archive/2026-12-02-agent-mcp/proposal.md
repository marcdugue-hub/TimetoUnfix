# Proposal

## Why

`ttufx` (changes `agent-cli` and `agent-render`) and its skill (`agent-skill`) let an agent build `.ttufx` files, but only behind the user's back: the app does not see a file changed until it is opened again, and the user cannot undo what the agent did. The owner decided (issue #202, 2026-11-22) that an agent shall **drive the open app live** through MCP, on the same commands as the command line, so that the user watches the diagram being built and can undo each command. It is the last change of the agent block.

## What Changes

- A new subcommand **`ttufx mcp`**: an MCP server over stdio (newline-delimited JSON-RPC 2.0), written by hand on `serde_json` in `crates/board-cli` (no new dependency). It answers `initialize`, `ping`, `tools/list` and `tools/call`, and offers:
  - **file tools**, which need no running app: `new`, `apply`, `describe`, `render`, `kinds`, `schema`, with the behaviour and the JSON output of the subcommands of the same name;
  - **live tools**, which act on the open app: `list_windows`, `apply_commands`, `describe_window`, `render_window` (a PNG of a page or a frame of the live document, returned as MCP image content).
- An app preference **"Allow agents to control TimeToUnfix"** (fr "Autoriser les agents à piloter TimeToUnfix"), **off by default**, in a new "Live mode" section of the Agent skill dialog. Turning it on generates a random **token** in the main process, shown with Copy and Regenerate buttons, and a ready-to-paste MCP configuration (the absolute path of `ttufx`, the argument `mcp`, the environment `TTUFX_TOKEN` and `TTUFX_SOCKET`) with a Copy button. The preference and the token live in the user data folder of the app, never in a document.
- **Local only, token-checked**: while the preference is on, the main process listens on a **Unix domain socket** in the user data folder (owner-only permissions) on macOS and Linux, on a **named pipe** on Windows, never on a TCP port. Every request carries the token, compared in constant time; a wrong token is refused with a message that tells the agent what to do. The main process relays a command to the page of the target window (a window id, or the front document window), which applies it through the gateway like any input.
- **One command = one undo step** in the target window, interleaved with the user's own gestures.
- A **badge** in the top bar while an agent is connected ("Agent connected" / "Agent connecté", with the client name of the MCP handshake); a click opens the dialog, where the user can disconnect the agent or turn the preference off.
- The skill's "Live mode" section is filled: how to enable it, the configuration for Claude Code and for opencode, when to prefer live or file mode.

## Capabilities

### New Capabilities

- `agent-mcp`: the MCP server `ttufx mcp` (protocol, file tools, live tools), the live channel between `ttufx` and the running app (preference, token, local socket, relay to the page), the connected-agent badge and the disconnection.

### Modified Capabilities

- `agent-cli`: the command line gains the subcommand `mcp` (nine subcommands in the help).
- `agent-skill`: the skill's "Live mode" section is written; the Agent skill dialog gains its "Live mode" section (preference, token, configuration, disconnection).
- `desktop-shell`: the host adapter gains the functions of the live mode (read and change the preference, regenerate the token, copy the token or the configuration, disconnect the agents, receive the agent's requests and the state of the sessions); the isolation requirement names the configuration snippet as the second place where the page shows a path.
- `undo-redo`: a command of an agent is one undo step in its window, interleaved with the user's gestures.
- `i18n`: the words of the live mode (section, preference, buttons, badge) in both languages.

## Impact

- Rust: `crates/board-cli` (new modules `mcp.rs` for the JSON-RPC layer and the tools, `live.rs` for the client of the local socket; `lib.rs` gains the subcommand and its help), new tests `crates/board-cli/tests/mcp.rs`. No new crate: the Unix socket is `std::os::unix::net`, the named pipe is opened as a file.
- Shell: new `electron/agent.ts` (preference store, token, constant-time check, socket path, configuration snippet, request parsing; pure and unit-tested) and `electron/agent-server.ts` (the `net` server, the sessions, the relay to windows), new IPC channels in `electron/ipc.ts`, `electron/handlers.ts`, `electron/preload.ts`, start in `electron/main.ts`.
- Page: `src/host/index.ts`, `src/host/electron.ts` (new optional host functions), `src/app/skill/AgentSkillDialog.tsx` (Live mode section), a new badge in the top bar (`src/app/Toolbar.tsx`), a request handler that applies, describes and renders through `BoardGateway`; `src/i18n/en.ts` and `fr.ts`.
- Skill: `agent/skill/timetounfix/SKILL.md` (Live mode section).
- Tests: `crates/board-cli/tests/mcp.rs`, Vitest in `electron/agent.test.ts` and the host tests, a new desktop suite `e2e-desktop/agent-mcp.spec.ts` with a helper `e2e-desktop/helpers/mcp.ts`, and the existing skill and help tests extended.
- Security-sensitive and cross-process: reviewed closely; touchy (final gate `gate.sh --desktop --pkg`).
- Decision record `docs/decisions/NNNN-agent-mcp.md` written during apply.
