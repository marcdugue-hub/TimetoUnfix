# Design

## Context

See proposal.md for the motivation. What exists:

- `ttufx` (`crates/board-cli`): `run(args, stdin, stdout, stderr) -> exit code` dispatches the subcommands `new`, `apply`, `describe`, `kinds`, `schema`, `validate`, `render`, `version`, each with a `--json` output of exactly one JSON value (`agent-cli`). `apply` reads an image by `path` through `prepare_elements` and refuses official cards; `render` resolves its target (`--page`, `--frame`, `--selection-of`, `--presentation`) in the document before it starts the app (`render.rs`), with the codes `unknownPage`, `unknownFrame`, `ambiguousFrame`, `nothingToExport`, `noSlide`. Dependencies: `serde`, `serde_json`, the board crates; no async runtime.
- The page applies a command through `BoardGateway.applyCommand(json)` (one recorded input, drawn at once, one undo step, `busy` while a text is open; the official cards resolved by the page), describes through `describe()`, and builds the files of an export through `buildRender(job)` (the render mode of `agent-render`, `src/app/render/run.ts`). The test hook offers `command` and `describe` on top of them.
- The shell (`electron/`): `registerIpc` in `electron/handlers.ts` checks the sender and the arguments of every channel (`electron/ipc.ts`); the preload (`electron/preload.ts`) exposes exactly the host functions, frozen, and listens to the shell's events through `onCommand`; `electron/main.ts` tracks windows (`registry.ts`) and the focus (`browser-window-focus`), keeps the recent files in the user data folder (`recent-files.json`) and runs a single instance. `electron/skill.ts` derives the absolute path of the `ttufx` of this app (`skillPaths`, packaged or checkout). `session.defaultSession` refuses every permission, so the page cannot write the clipboard through `navigator.clipboard`.
- The Agent skill dialog (`src/app/skill/AgentSkillDialog.tsx`) is opened by the Agent skill button of the top bar, only in the desktop app (`host.installSkill` exists); `SKILL.md` holds a placeholder section "Live mode".
- The desktop suite starts the app with `--user-data-dir=<temp>` (`e2e-desktop/helpers/app.ts`) and the built `ttufx` is `TTUFX` of `e2e/helpers/cli.ts` (`buildCli`).

## Goals / Non-Goals

**Goals:**

- One stdio MCP server, inside the binary already shipped, that offers both the file tools (no app needed) and the live tools (the open app), with the same command language and the same errors.
- Live access that is opt-in, local, token-checked, visible to the user, and revocable from the dialog.
- The agent's commands are the user's history: one command, one undo step, interleaved with the gestures.

**Non-Goals:**

- MCP resources, prompts, sampling, progress notifications, or an HTTP / SSE transport.
- Several tokens, per-agent permissions, a read-only mode, or an approval prompt per command.
- Opening, saving or closing documents from an agent (the live tools act on the windows already open; the agent asks the user to save).
- Pushing changes made by the user to the agent (the agent polls with `describe_window`).
- `ttufx` on the `PATH` or a configuration written into the agent's files by the app (the user pastes it).

## Decisions

### D1. A hand-written JSON-RPC layer, no MCP crate

`crates/board-cli/src/mcp.rs` reads stdin line by line (`BufRead::lines`), parses each line with `serde_json`, and writes one compact JSON line per response, flushing after each. The MCP surface used is small: `initialize`, `notifications/initialized` (and any notification: ignored), `ping`, `tools/list`, `tools/call`. Errors: `-32700` parse error (id `null`), `-32600` invalid request (not an object, no `method`, `jsonrpc` not `"2.0"`), `-32601` unknown method, `-32602` unknown tool or `params` not an object. A batch (a JSON array) is answered `-32600` (removed from MCP since 2025-06-18). Known protocol versions: `2024-11-05`, `2025-03-26`, `2025-06-18`, `2025-11-25`; the server answers the client's version when known, else the latest. Server info: name `ttufx`, version `VERSION` (from `package.json`). The loop takes the reader and the writer as parameters so the unit tests drive it in memory; the integration tests (`tests/mcp.rs`) spawn the binary.

Alternative: the `rmcp` crate (official Rust SDK). Rejected: it brings `tokio` and a macro-based server for five methods, grows the shipped binary and the audit surface of a security-sensitive change, and its API still moves; the hand-written layer is about 300 lines, synchronous like the rest of `ttufx`, and fully tested.

### D2. The file tools call the subcommands

Each file tool builds the argument vector of the subcommand with `--json` and calls `board_cli::run` with in-memory streams: `new` → `["new", file, (--lang), (--title)]`; `apply` → `["apply", file, "-"]` with the commands written as a JSON array on the in-memory stdin; `describe` → `["describe", file]`; `render` → `["render", file, <target>, "--out", out, (--format), (--scale), (--no-background when background is false), (--app)]`; `kinds`, `schema`. The answer is `{content:[{type:"text", text:<stdout>}], isError: exit != 0}` (when stdout is empty, the stderr text). This guarantees the same behaviour and output as the command line with no second implementation. The arguments are checked against the tool's `inputSchema` by hand-written checks (type of each member, required members, no unknown member) before the call: a mismatch gives `isError` with `{"ok":false,"error":{"code":"invalidArguments","message":...,"pointer":"/commands"}}`. Relative paths resolve against the working folder of `ttufx mcp` (the agent is told to give absolute paths).

### D3. The live channel between `ttufx` and the app

Transport: on macOS and Linux a Unix domain socket `<userData>/agent/agent.sock`; the folder is created with mode `0700` (and chmod-ed to `0700` when it already exists), the server listens, then the socket is chmod-ed to `0600` (the folder mode closes the window between `listen` and `chmod`). A path longer than 100 bytes (the `sun_path` limit is 104 on macOS) falls back to `<os.tmpdir()>/ttufx-agent-<first 12 hex of sha256(userData)>/agent.sock` with the same modes. On Windows a named pipe `\\.\pipe\timetounfix-agent-<first 16 hex of sha256(userData)>`. Never a TCP port. A stale socket file is unlinked before `listen` (the single-instance lock guarantees no other live app owns it). `ttufx` finds the address in `TTUFX_SOCKET`, written by the app in the configuration (D5): no OS-specific guessing in Rust, and the tests point it at their own user data folder. `ttufx` opens it with `std::os::unix::net::UnixStream` or, on Windows, `OpenOptions::new().read(true).write(true).open(pipe)`; no new crate.

Messages: one JSON object per line, both ways, at most 64 MiB per line (an image of 20 MiB in base64 fits; a longer line closes the connection with `tooLarge`).

- Request (`ttufx` → app): `{"id": <n>, "token": "<hex>", "client": "<name or empty>", "method": "listWindows" | "apply" | "describe" | "render", "params": {...}}`. `apply`: `{window?, commands}`; `describe`: `{window?}`; `render`: `{window?, target: {type:"page", pageId} | {type:"frame", frameId}, scale?}`.
- Response (app → `ttufx`): `{"id": <n>, "ok": true, "result": ...}` or `{"id": <n>, "ok": false, "error": {"code", "message", "candidates"?}}`.
- Event (app → `ttufx`): `{"event": "closed", "reason": "disconnected" | "tokenChanged" | "liveModeOff"}`, written just before the app closes the connection.

The token travels in every request (the brief: "every request with a wrong token"), so a connection never outlives a regeneration silently. `ttufx` connects lazily at the first live tool call and keeps the connection; on EOF or a write error it reads what is left for an event: after `disconnected` every later live call answers `sessionClosed` (final for this process, D8); otherwise the next call reconnects (the app restarted, or the token changed and the reconnection gets `wrongToken`). Timeout of a request: 60 s (`appTimeout`).

`ttufx` passes the client name it got from `initialize` (`clientInfo.name`).

### D4. The server in the main process (`electron/agent-server.ts`)

A `net.Server` started when the preference is on (at start, or when the user turns it on), closed when it is turned off. Per connection: a line reader with the 64 MiB cap; every request is checked by `parseAgentRequest` (`electron/agent.ts`, pure: exact keys, kinds, sizes); the token is checked by `tokenMatches(given, expected)`: both hashed with SHA-256 and compared with `crypto.timingSafeEqual`, so lengths never leak and a missing token is just a mismatch. A wrong token answers `wrongToken` ("The token is not the one of TimeToUnfix. Copy the configuration again from the Agent skill dialog (Live mode).") and the connection does not become a session. The first valid request makes the connection a session (`{id, client}`), broadcast to every window (D6). Closing a connection removes its session.

Routing: `listWindows` is answered by the main process from the registry (document windows only: id = a counter given at creation, `w1`, `w2`, …; title = the window title without the modified dot; `modified`; `front`). The front window is the document window that last received `browser-window-focus` and is not destroyed, else the most recently created one; with no document window, `noWindow`. `apply`, `describe` and `render` go to the page of the target window: the main process sends `ttufx:agent-request` with `{id, request}` (an id of its own, a counter) to that window's `webContents`, and waits for `ttufx:agent-reply` from that same `webContents` with that id (a reply from another sender or with an unknown id is dropped, scenario "An answer to no request is ignored"). A window closed while a request waits answers `windowClosed`. Requests to one window are queued, so two agents never interleave inside one `apply` run.

Regenerate: new token stored, then every session gets `closed`/`tokenChanged` and is closed. Off: every session gets `closed`/`liveModeOff`, the server closes, the socket is unlinked. Disconnect: every session gets `closed`/`disconnected`.

### D5. The preference, the token and the configuration (`electron/agent.ts`)

`<userData>/agent-access.json`, written with mode `0600` through a temporary file and a rename: `{"enabled": boolean, "token": string | null}`. A missing, unreadable or invalid file is "off" (never an error shown). Turning on: `crypto.randomBytes(32).toString('hex')`, stored, server started. Turning off: stored `{enabled:false, token:null}`. Turning on again: a new token. The configuration shown is built by `agentConfig(ttufx, token, socket)`:

```json
{
  "mcpServers": {
    "timetounfix": {
      "command": "<absolute path of ttufx>",
      "args": ["mcp"],
      "env": { "TTUFX_TOKEN": "<token>", "TTUFX_SOCKET": "<socket or pipe>" }
    }
  }
}
```

the shape of Claude Code's `.mcp.json` (and of Claude Desktop); the skill gives the opencode variant (D9). The path of `ttufx` is `skillPaths(...).ttufx` of `electron/skill.ts`, so the dialog and the installed skill always agree.

### D6. The host adapter (shell-dependent parts)

Everything that touches the system goes through the host adapter (`src/host/index.ts`), as optional methods absent from the web host:

- `agentLive?(): Promise<AgentLiveState>` with `AgentLiveState = { enabled: boolean; token: string | null; config: string | null; sessions: string[] }` (client names, `''` for a client with no name);
- `setAgentLive?(enabled: boolean): Promise<AgentLiveState>`, `regenerateAgentToken?(): Promise<AgentLiveState>`, `disconnectAgents?(): Promise<AgentLiveState>`;
- `copyAgentText?(what: 'token' | 'config'): Promise<void>`: the shell writes with Electron's `clipboard.writeText` (the page has no clipboard permission, and copying a secret should not need one);
- `onAgentLive?(listener): () => void`: the state pushed to every window on each change (preference, token, sessions), channel `ttufx:agent-live`;
- `onAgentRequest?(handler: (request: AgentPageRequest) => Promise<AgentPageReply>): () => void`: the preload listens to `ttufx:agent-request` and invokes `ttufx:agent-reply` with the id and the handler's answer; the page never sees the id.

Channels in `electron/ipc.ts` with their parsers (`parseAgentLiveSwitch`: one boolean; `parseAgentCopy`: `'token' | 'config'`; `parseAgentReply`), handled in `electron/handlers.ts` with the sender check of every channel. The modified isolation requirement names the configuration as the second place where the page shows a path.

### D7. The page side (`src/app/agent/`)

- `liveRequests.ts`: `handleAgentRequest(gateway, request)`: `apply` runs `gateway.applyCommand` on each command in order (awaiting each, since a card is loaded first) and stops at the first `ok: false`, answering `{results, failed?: {index, error}}`; `describe` answers `gateway.describe()` (the shape of `ttufx describe --json`); `render` waits for the fonts and two frames as `runRender` does, then `gateway.buildRender({target, format: 'png', scale})` and answers the bytes (base64 in the shell, D3) with the size read from the PNG header. A request is applied whatever dialog is open (as the test hook does); the core's `busy` protects an open text. Imports types only from `src/core-pkg` (layering).
- `AgentBadge.tsx`: in the top bar after the Display group, shown when `sessions.length > 0`, text `t('agent.connected')` + `' · ' + name` of the last session when not empty, test id `agent-badge`; pressing it ends a text edit and opens the Agent skill dialog scrolled to the Live mode section; focus returns to the badge on close. The badge may wrap the bar to a second row in a narrow window (as the Display group already does); it is shown only while an agent is connected.
- `AgentSkillDialog.tsx`: section "Live mode" (`agent-live-section`): the sentence, the switch (`<input type="checkbox" role="switch">`, `agent-live-switch`), and while on the token field (`agent-live-token`, read-only), Copy (`agent-live-copy-token`), Regenerate (`agent-live-regenerate`), the configuration (`agent-live-config`, read-only textarea), Copy (`agent-live-copy-config`), and while connected the client names and Disconnect (`agent-live-disconnect`). Its state follows `onAgentLive`.

### D8. Live tools in `ttufx` (`crates/board-cli/src/live.rs`)

- `list_windows {}` → `listWindows`.
- `apply_commands {window?, commands}`: each command goes through `prepare_elements` (images by `path`, relative to the working folder) but not through the card refusal of `ttufx apply` (the page resolves cards); one `apply` request; the answer text is `{"ok":…, "results":[…], "failed":{index, error}?}` with the shape of `ttufx apply --json`; `isError` when a command failed.
- `describe_window {window?}` → `describe`.
- `render_window {window?, page?, frame?, scale?}`: `ttufx` first asks `describe`, resolves `page` (a number from 1 as position, otherwise a name) and `frame` (an id, otherwise a unique name) on the description with the codes and messages of `ttufx render` (shared helpers extracted from `render.rs` where they apply to names and ids), defaults to the current page, then sends `render` and answers `[{type:"image", data, mimeType:"image/png"}, {type:"text", text:"{\"width\":…,\"height\":…}"}]`.
- `TTUFX_TOKEN` or `TTUFX_SOCKET` missing → `liveModeNotConfigured`; connection refused or no socket → `appUnreachable` ("TimeToUnfix is not running or does not allow agents. Open TimeToUnfix, then in the Agent skill dialog turn on \"Allow agents to control TimeToUnfix\"."); `sessionClosed` after a `disconnected` event ("The user disconnected this agent in TimeToUnfix. Ask the user to reconnect it (restart the MCP server)."). The app's error codes and messages are passed unchanged.

### D9. The skill

`SKILL.md` "Live mode": what it is (the user watches, each command is one undo step); how to turn it on and where the configuration is; the Claude Code configuration (`.mcp.json` as D5, or `claude mcp add timetounfix --env TTUFX_TOKEN=<token> --env TTUFX_SOCKET=<socket> -- "{{TTUFX}}" mcp`); the opencode configuration (`opencode.json`: `"mcp": {"timetounfix": {"type": "local", "command": ["{{TTUFX}}", "mcp"], "environment": {"TTUFX_TOKEN": "<token>", "TTUFX_SOCKET": "<socket>"}}}`); the tools; when to prefer live mode (the user watches, wants to undo, the file is open) and file mode (app closed, batch of files, a file not open); the working method (`describe_window` first, small `apply_commands`, `render_window` to look). `<token>` and `<socket>` are placeholders the user fills from the app; `{{TTUFX}}` is filled by the install as today. The test `Every tool of the skill exists` reads the backticked words of the section that look like tool names (`[a-z_]+`) and compares them with `tools/list`.

### D10. Tests

- Rust `crates/board-cli/tests/mcp.rs`: spawns `ttufx mcp` and drives it line by line (a helper in `tests/common/` that writes a request and reads one line); the live-tool tests that need an app use a stand-in Unix listener in the test (Linux and macOS only, `#[cfg(unix)]`) to check what `ttufx` sends (token, client, method) and how it relays an answer and an event (`wrongToken`, `disconnected` → `sessionClosed`). These are tests of the `ttufx` side; the desktop suite covers the app side.
- Vitest `electron/agent.test.ts`: `tokenMatches`, `parseAgentRequest`, `agentConfig`, `agentSocketPath` (the three systems and the long-path fallback), the store (read of missing / invalid / valid files, mode of the written file on POSIX).
- Desktop `e2e-desktop/agent-mcp.spec.ts` with `e2e-desktop/helpers/mcp.ts` (spawns `TTUFX` with `mcp`, `TTUFX_TOKEN`, `TTUFX_SOCKET`, sends `initialize` with `clientInfo.name` "test-agent", then calls tools; always kills its own child in `afterEach`). The socket path is read from the configuration shown in the dialog. The clipboard is read with `electronApp.evaluate(({clipboard}) => clipboard.readText())`.

## Risks / Trade-offs

- [A local process of the same user can read `agent-access.json` and use the token] → Same trust boundary as the user's files; owner-only modes reduce exposure to other users; the preference is off by default and visible through the badge. Documented in the decision record.
- [The Windows named pipe gets Node's default security descriptor, which other local users may open] → The token is still required for every request and compared in constant time; owner-only ACLs need a native module, out of scope. Recorded as an open point of the decision record; the permission scenario is macOS and Linux only, as the brief says.
- [An agent floods the history with tiny steps] → The owner's decision (one command = one step); the agent is told in the skill to send meaningful commands.
- [The user edits while the agent sends] → Commands are queued per window and the core refuses with `busy` while a text is open; the agent retries.
- [A huge render or image] → 64 MiB per line, and the page's own export limits (`tooLarge`).
- [Protocol drift of MCP] → Only the stable core of MCP is used, and the version is negotiated; new versions are one line in the known list.
- [The unix socket path limit] → Fallback folder in the temporary folder with the same modes (D3).

## Migration Plan

None: the preference is off by default and no file format changes. Rollback is removing the subcommand and the dialog section.

## Choices made while proposing (no owner available)

- **`TTUFX_SOCKET` in the configuration** besides the `TTUFX_TOKEN` of the brief: `ttufx` would otherwise have to guess the user data folder of the app per system (and of the dev launch, and of the tests). Without it, the live tools say how to configure them.
- **No socket while the preference is off** (rather than a socket that refuses): nothing listens when nothing is allowed; the agent gets `appUnreachable`, whose message says to turn the preference on. This satisfies "the app refuses every connection when the preference is off".
- **Turning the preference on again generates a new token** (turning it off forgets the token): the simplest reading of "Turning it on generates a token".
- **The token travels in every request**, not only in a handshake, matching "every request with a wrong token".
- **Connection is lazy**: a `ttufx mcp` used only for file tools never shows the badge.
- **Disconnect is final for that `ttufx mcp` process** (`sessionClosed` until it is restarted); otherwise the next call would reconnect at once and the button would mean nothing. Regenerating or turning off is not final: a reconnection simply meets the new state (`wrongToken`, `appUnreachable`).
- **`apply_commands` stops at the first failing command and keeps the commands before it**: each command is already its own undo step in the live history, unlike the all-or-nothing file of `ttufx apply`.
- **Live `apply_commands` accepts official cards** (the page resolves them, `agent-commands`), unlike `ttufx apply`.
- **One Disconnect button closes every session**, and the badge names the client of the last session opened.
- **Commands apply whatever dialog is open** in the window, as the test hook does; only an open text (`busy`) refuses them.
- **The agent's messages are in English**, as the errors of `agent-commands`.
- **The badge's separator is ` · `** ("Agent connected · test-agent").

## Choices made during apply

- **Channel names**: the state of the live mode is read on `ttufx:agent-live-state` and pushed on
  `ttufx:agent-live` (design D6 names the push channel only); the other calls are
  `ttufx:agent-live-set`, `ttufx:agent-token-regenerate`, `ttufx:agent-disconnect`,
  `ttufx:agent-copy`, and the relay `ttufx:agent-request` / `ttufx:agent-reply`.
- **The shell's modules**: `electron/agent.ts` (pure functions and the store), `electron/agent-live.ts`
  (the live-mode service: preference, token, state), `electron/agent-server.ts` (the socket server),
  `electron/agent-relay.ts` (the relay to the pages), `electron/agent-windows.ts` (the window ids
  and the front window). The render mode has no live mode (the handlers refuse).
- **The window title** of `list_windows` is the title of the window without the modified dot, so
  "plan.ttufx - TimeToUnfix" (design D4); the tests check that it contains the file name.
- **A malformed request** on the socket (not a request of the live mode, or a line over 64 MiB)
  answers `invalidRequest` (or `tooLarge`) with the id when one is readable.
- **A connection the app closed** (Disconnect, Regenerate, Off) is no longer read: a request an
  agent sends after the event never reaches a window.
- **The client side of the render target** lives in `crates/board-cli/src/live.rs` on the JSON of
  the description, with the codes and messages of `ttufx render`; it does not share code with
  `render.rs`, which resolves on the model (no common type to share without moving `render.rs`).
- **A closed connection without an event** is opened again once for the same call (the app
  restarted, or a reconnection meets `wrongToken`); a second failure answers `appUnreachable`.
- **"An answer to no request is ignored"** moved from the Red commit of group 6 to the one of
  group 9: it needs the relay. The test sends a request id the relay never sent and checks that a
  later call of an agent answers normally.
- **The switch follows the click at once** (the page sets the state before the shell answers), so
  that the checkbox never lags; the shell's answer then brings the token.
- **Error codes of the live tools in the skill** are written in quotes or camel case, so that the
  test "Every tool of the skill exists" reads only tool names between backticks.

## Open Questions

- Owner-only ACL of the Windows named pipe (see Risks).
