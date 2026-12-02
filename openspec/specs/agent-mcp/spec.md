# agent-mcp Specification

## Purpose

Lets an agent drive the running app live through MCP: the server `ttufx mcp` (its protocol, its file tools and its live tools), the live channel between `ttufx` and the running app (the preference, the token, the local socket and the relay to the page), the connected-agent badge and the disconnection.

## Requirements

### Requirement: The MCP server speaks JSON-RPC over its standard streams

`ttufx mcp` SHALL be an MCP server that reads JSON-RPC 2.0 messages from its standard input, one per line, and writes one JSON-RPC message per line on its standard output, nothing else (diagnostics go to the standard error). It SHALL answer `initialize` with the protocol version the client asked for when it knows it, else the latest it knows, the server name `ttufx` with the version of `package.json`, and the capability `tools`; it SHALL answer `ping` with an empty result, ignore notifications, answer an unknown method with the error `-32601`, a line that is not JSON with the error `-32700` and the id `null`, and a message that is not a JSON-RPC request with the error `-32600`, and SHALL keep serving after an error. It SHALL exit with 0 when its standard input ends.

#### Scenario: Initialize names the server and its tools capability
- **WHEN** `ttufx mcp` receives an `initialize` request with the protocol version `2025-06-18` and the client name "test-agent", then the notification `notifications/initialized`
- **THEN** it answers the request with the protocol version `2025-06-18`, the server name `ttufx`, the version written in `package.json` and a `tools` capability, and writes nothing for the notification

#### Scenario: An unknown protocol version gets the latest known one
- **WHEN** `ttufx mcp` receives an `initialize` request with the protocol version `1999-01-01`
- **THEN** it answers with a protocol version it knows, the latest of them

#### Scenario: A malformed request is answered and the server goes on
- **WHEN** `ttufx mcp` receives the line `{"jsonrpc":"2.0","id":1,"method":` and then a `ping` with the id 2
- **THEN** it answers the first line with the error `-32700` and the id `null`, the `ping` with an empty result and the id 2, and is still running

#### Scenario: An unknown method is refused
- **WHEN** `ttufx mcp` receives a request whose method is `resources/explode`
- **THEN** it answers with the error `-32601` and the id of the request

#### Scenario: The end of the input ends the server
- **WHEN** the standard input of `ttufx mcp` is closed after an `initialize`
- **THEN** it exits with 0 and its standard output holds only JSON-RPC messages, one per line

### Requirement: The MCP server lists its file tools and its live tools

`tools/list` SHALL list exactly ten tools, each with a name, an English description and a JSON Schema of its arguments: the file tools `new`, `apply`, `describe`, `render`, `kinds` and `schema`, and the live tools `list_windows`, `apply_commands`, `describe_window` and `render_window`. The description of each live tool SHALL say that it acts on the open app and needs the live mode.

#### Scenario: Tools/list lists the ten tools
- **WHEN** `ttufx mcp` receives `tools/list` after `initialize`
- **THEN** the answer lists exactly the ten tools, each with a non-empty description and an `inputSchema` of type `object`, and the four live tools name the live mode in their description

### Requirement: The file tools behave as the subcommands of the same name

The file tools SHALL do what the subcommands of `agent-cli` of the same name do, on the paths they are given (a relative path read from the working folder of `ttufx mcp`): `new` (`file`, optional `lang` and `title`), `apply` (`file`, `commands`, an array of commands), `describe` (`file`), `render` (`file`, one target among `page`, `frame`, `selectionOf` and `presentation`, `out`, optional `format`, `scale`, `background` and `app`), `kinds` and `schema`. A tool SHALL answer with one text content holding the JSON output of the subcommand with `--json`, and SHALL set `isError` when the subcommand would exit with a code other than 0. An unknown tool SHALL be refused with the error `-32602`; arguments that do not match the schema of the tool SHALL give `isError` with the code `invalidArguments` and write nothing.

#### Scenario: New, apply and describe build a Base through the file tools
- **WHEN** `ttufx mcp` calls `new` on `plan.ttufx`, then `apply` on it with a command that creates the Base "Acme" holding a Platform Crew (`unfix/03-crews.md`), then `describe` on it
- **THEN** no answer sets `isError`, the answer of `apply` holds one result with two created ids, and the description holds the Base "Acme" with the Crew as its child under those ids

#### Scenario: A failing apply of the file tool leaves the file as it was
- **WHEN** the tool `apply` is called on a file with three commands whose second creates a Crew in a Post-it
- **THEN** the answer sets `isError`, its JSON names the index 1 and the code `notAContainer`, and the file is byte-identical to what it was

#### Scenario: Kinds and schema answer the vocabulary and the language
- **WHEN** the tools `kinds` and `schema` are called
- **THEN** the first answers the JSON list that `ttufx kinds --json` prints and the second the JSON Schema that `ttufx schema` prints

#### Scenario: The render tool writes its output
- **WHEN** the tool `render` is called on a file holding a Post-it with `page` 1, `format` `svg`, `out` `page.svg` and `app` the checkout of the project
- **THEN** the answer does not set `isError`, names `page.svg`, and `page.svg` is an SVG that draws the Post-it

#### Scenario: An unknown tool is refused
- **WHEN** `tools/call` names the tool `explode`
- **THEN** the answer is the error `-32602` with a message naming the ten tools

#### Scenario: Arguments of the wrong shape are refused
- **WHEN** the tool `apply` is called with `commands` a string instead of an array
- **THEN** the answer sets `isError` with the code `invalidArguments` naming `commands`, and no file is written

#### Scenario: File tools need no app and no token
- **WHEN** `ttufx mcp` runs with no `TTUFX_TOKEN` and no `TTUFX_SOCKET` in its environment and the tools `new` and `describe` are called
- **THEN** neither answer sets `isError`

### Requirement: The live tools need the token and the running app

A live tool SHALL read the token from the environment variable `TTUFX_TOKEN` and the address of the app from `TTUFX_SOCKET`, both given by the configuration the app shows. With either missing, it SHALL answer `isError` with the code `liveModeNotConfigured` and a message saying to turn on "Allow agents to control TimeToUnfix" in the Agent skill dialog of the app and to copy its configuration. When nothing answers at that address, it SHALL answer `isError` with the code `appUnreachable` and a message saying to open TimeToUnfix and to turn the preference on. The answers of the app SHALL reach the agent with their code and message unchanged.

#### Scenario: A live tool with no token says how to configure it
- **WHEN** `ttufx mcp` runs with no `TTUFX_TOKEN` and the tool `list_windows` is called
- **THEN** the answer sets `isError` with the code `liveModeNotConfigured` and a message naming "Allow agents to control TimeToUnfix" and the Agent skill dialog

#### Scenario: A live tool with no app says to open it
- **WHEN** `ttufx mcp` runs with a token and a `TTUFX_SOCKET` where nothing listens, and the tool `apply_commands` is called
- **THEN** the answer sets `isError` with the code `appUnreachable` and a message naming TimeToUnfix and the preference

### Requirement: The live mode is off by default

The app SHALL keep the preference "Allow agents to control TimeToUnfix" off until the user turns it on, and SHALL then listen for no agent: no socket and no named pipe exist, and a live tool gets `appUnreachable`.

#### Scenario: Desktop: the live mode is off and a live tool is refused
- **WHEN** the desktop app starts on a new user data folder, the user opens the Agent skill dialog, and `ttufx mcp` started with a token and the socket path of that user data folder calls `apply_commands` with a command that creates a Base
- **THEN** the preference is shown off with no token and no configuration, the socket file does not exist, the tool answers `isError` with the code `appUnreachable`, and the window holds no Base and its history is empty

### Requirement: Turning the live mode on gives a token and a configuration

Turning the preference on SHALL make the main process generate a token of 32 random bytes written as 64 lowercase hexadecimal characters, store the preference and the token in a file of the user data folder readable by its owner only, start listening, and show in the dialog the token and the MCP configuration: a JSON object `mcpServers.timetounfix` whose `command` is the absolute path of the `ttufx` of this app (the one of `agent-skill`, "The installed skill names the tools of this app"), whose `args` are `["mcp"]` and whose `env` holds `TTUFX_TOKEN` and `TTUFX_SOCKET`. The Copy buttons SHALL put the token and the configuration on the clipboard of the system. Turning the preference off SHALL close every session and stop listening; turning it on again SHALL generate a new token. The preference and the token SHALL never be written in a document.

#### Scenario: Desktop: turning the live mode on shows the token and the configuration
- **WHEN** in the desktop app the user opens the Agent skill dialog and turns on "Allow agents to control TimeToUnfix"
- **THEN** the dialog shows a token of 64 hexadecimal characters and a configuration that parses as JSON, whose `command` is the absolute path of the `ttufx` of the app, whose `args` are `["mcp"]` and whose `env` holds that token and the path of the socket, and the socket exists

#### Scenario: Desktop: the copy buttons fill the clipboard
- **WHEN** in the desktop app the live mode is on and the user presses the Copy button of the token, then the Copy button of the configuration
- **THEN** the clipboard of the system holds the token, then the configuration as shown

#### Scenario: Desktop: the preference outlives a restart and stays out of the document
- **WHEN** in the desktop app the user turns the live mode on, saves the document as `plan.ttufx`, quits and starts the app again on the same user data folder
- **THEN** the dialog shows the preference on with the same token, and no entry of `plan.ttufx` holds the token

#### Scenario: Desktop: turning the live mode off and on again changes the token
- **WHEN** in the desktop app the user turns the live mode on, off and on again
- **THEN** the second token differs from the first, and between the two the socket did not exist

### Requirement: The app listens for agents on a local socket only

While the live mode is on, the app SHALL listen on a Unix domain socket `agent.sock` in a folder `agent` of its user data folder on macOS and Linux, the folder readable by its owner only (mode 700) and the socket too (mode 600), and on a named pipe on Windows, and on no TCP port. A socket left by an earlier run SHALL be replaced at start.

#### Scenario: Desktop: the socket has owner-only permissions
- **WHEN** on macOS or Linux the desktop app has the live mode on
- **THEN** the folder of the socket has the mode 700 and the socket the mode 600, and both belong to the user who runs the app

#### Scenario: Desktop: a stale socket is replaced
- **WHEN** on macOS or Linux a file `agent.sock` is left in the folder of the socket, and the app starts with the live mode on and `list_windows` is called
- **THEN** the tool answers the windows of the app

### Requirement: The app refuses a request with a wrong token

The app SHALL check the token of every request against its own in constant time, and SHALL refuse a request with a wrong or missing token with the code `wrongToken` and a message saying to copy the configuration again from the Agent skill dialog, applying nothing and counting the connection as no session. Regenerating the token SHALL refuse the old token from then on and SHALL close the sessions opened with it.

#### Scenario: Desktop: a wrong token is refused
- **WHEN** the live mode is on and `ttufx mcp` started with a token that is not the app's calls `apply_commands` with a command that creates a Base
- **THEN** the answer sets `isError` with the code `wrongToken` and a message naming the Agent skill dialog, the window holds no Base, its history is empty and no badge is shown

#### Scenario: Desktop: regenerating the token refuses the old one
- **WHEN** an agent with the app's token has called `list_windows`, the user presses Regenerate in the dialog, and the agent calls `list_windows` again
- **THEN** the dialog shows a new token, the second call answers `isError` with the code `wrongToken`, and the badge is gone

### Requirement: List windows names the open documents

`list_windows` SHALL answer the document windows of the app, each with its id (a string the app gives the window for its life), the title of its window without the mark of a modified document, whether it is modified, and whether it is the front document window: the document window that had the focus last.

#### Scenario: Desktop: two windows are listed with the front one
- **WHEN** the app holds a window of `plan.ttufx` and a window of a new document, the window of `plan.ttufx` focused last, and `list_windows` is called
- **THEN** the answer lists two windows with distinct ids, one titled `plan.ttufx` and marked front, the other not

### Requirement: Apply commands drives a window of the app

`apply_commands` SHALL take `commands`, an array of commands of `agent-commands`, and an optional `window` id (the front document window by default), and the app SHALL apply them in order to that window through its gateway, each as one recorded input drawn at once, under the rules of `agent-commands`; an image may be given by `path` as for `ttufx apply`, read by `ttufx`, and an official card by its deck and file, resolved by the page. It SHALL stop at the first command that fails: the commands before it stay applied, and the answer sets `isError` and holds their results, the index of the failing command and its error. An unknown window SHALL be refused with the code `unknownWindow` and the open windows as candidates, applying nothing; with no document window it SHALL be refused with the code `noWindow`.

#### Scenario: Desktop: an agent creates a Base in the front window
- **WHEN** the live mode is on, the app shows one window, and `ttufx mcp` with the app's token calls `apply_commands` with no window and a command that creates the Base "Acme" holding a Platform Crew
- **THEN** the answer does not set `isError` and holds one result with two created ids, and the window draws the Base "Acme" with the Crew at once, the document marked modified

#### Scenario: Desktop: a window is chosen by its id
- **WHEN** the app holds two windows and `apply_commands` names the id of the window that is not the front one
- **THEN** that window draws the Base and the front window is unchanged

#### Scenario: Desktop: a failing command stops the run and keeps the commands before it
- **WHEN** `apply_commands` sends three commands whose second creates a Crew in a Post-it
- **THEN** the answer sets `isError`, holds the result of the first command, the index 1 and the code `notAContainer`, the window draws what the first command created, and the third command was not applied

#### Scenario: Desktop: an unknown window is refused
- **WHEN** `apply_commands` names the window id `nowhere`
- **THEN** the answer sets `isError` with the code `unknownWindow` whose candidates hold the id and the title of each open window, and no window changed

#### Scenario: Desktop: a command waits for no open text
- **WHEN** a Post-it of the front window is open for editing and `apply_commands` sends a command that creates a Base
- **THEN** the answer sets `isError` with the code `busy`, the open text is unchanged and no Base is drawn

### Requirement: Describe window gives the live document

`describe_window` SHALL answer, for a window id or the front document window, the description of `agent-commands` of the document of that window as the JSON of `ttufx describe --json`, warnings included, and SHALL change nothing.

#### Scenario: Desktop: an agent reads what the user drew
- **WHEN** the user creates a Base from the palette in the front window and `describe_window` is called
- **THEN** the description holds that Base on the current page, and the history and the selection of the window are unchanged

### Requirement: Render window returns a PNG of the live document

`render_window` SHALL take an optional `window` id, one optional target, `page` (a number from 1 or a name) or `frame` (a name or an id), the current page by default, and an optional `scale` (1 to 4, the default of the Export dialog otherwise), and SHALL answer an MCP image content of type `image/png` built by the Export of that window, with a text content giving its width and height. A target the document does not have SHALL be refused with the codes of `ttufx render` (`unknownPage`, `unknownFrame`, `nothingToExport`). Rendering SHALL change nothing in the window.

#### Scenario: Desktop: render window returns a PNG
- **WHEN** the front window holds a Base and `render_window` is called with no target and the scale 1
- **THEN** the answer holds an image content of type `image/png` whose data, decoded from base64, begins with the PNG signature and has the size the text content gives, and the history and the selection of the window are unchanged

#### Scenario: Desktop: an unknown frame is refused
- **WHEN** `render_window` is called with the frame `Outro` on a document that holds no frame of that name
- **THEN** the answer sets `isError` with the code `unknownFrame`

### Requirement: A badge shows that an agent is connected

While at least one session is open (a connection that passed a request with the right token), every document window SHALL show in its top bar a badge "Agent connected" followed by the client name of the MCP handshake of the last session opened when the agent gave one, with the test id `agent-badge`. Pressing the badge SHALL open the Agent skill dialog. The badge SHALL go away when the last session closes.

#### Scenario: Desktop: the badge appears with the client name
- **WHEN** an agent that named itself "test-agent" in its `initialize` calls `list_windows` with the app's token
- **THEN** the top bar of the window shows the badge "Agent connected · test-agent"

#### Scenario: Desktop: the badge opens the dialog
- **WHEN** the badge is shown and the user presses it
- **THEN** the Agent skill dialog is shown with its Live mode section, and the document and the history are unchanged

#### Scenario: Desktop: the badge goes when the agent leaves
- **WHEN** the badge is shown and the standard input of `ttufx mcp` is closed
- **THEN** the badge is gone

### Requirement: The user disconnects an agent from the dialog

While a session is open, the Live mode section SHALL offer a button "Disconnect" that closes every session. A `ttufx mcp` whose session the app closed SHALL answer every later live tool with `isError` and the code `sessionClosed`, saying that the user disconnected the agent, until it is started again.

#### Scenario: Desktop: disconnecting from the dialog closes the session
- **WHEN** an agent has created a Base with `apply_commands`, the user presses Disconnect in the dialog, and the agent calls `apply_commands` with a command that creates a second Base
- **THEN** the badge is gone, the answer sets `isError` with the code `sessionClosed`, and the window holds one Base

#### Scenario: Desktop: turning the preference off closes the session
- **WHEN** an agent is connected and the user turns the live mode off in the dialog
- **THEN** the badge is gone, the socket does not exist, and the next `list_windows` of the agent answers `isError`
