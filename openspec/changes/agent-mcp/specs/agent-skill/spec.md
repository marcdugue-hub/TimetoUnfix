# Spec Delta

## MODIFIED Requirements

### Requirement: The skill is a folder of the repository

The system SHALL keep the skill in the folder `agent/skill/timetounfix/` of the repository: a `SKILL.md` that opens with a front matter giving `name: timetounfix` and a `description`, a folder `references/` and a folder `recipes/`. `SKILL.md` SHALL say what TimeToUnfix and a `.ttufx` file are, how to call `ttufx` and `ttufx render`, and SHALL hold a section "Live mode" that teaches the live mode of `agent-mcp` (see "The skill teaches the live mode").

#### Scenario: The skill has its front matter and its parts
- **WHEN** the folder `agent/skill/timetounfix/` is read
- **THEN** it holds `SKILL.md`, `references/` and `recipes/`, and `SKILL.md` begins with a front matter whose `name` is `timetounfix` and whose `description` is not empty

#### Scenario: The skill says what the app and its file are
- **WHEN** `SKILL.md` is read
- **THEN** it has a section that names TimeToUnfix and the `.ttufx` file, a section on calling `ttufx` that names `ttufx render`, and a section "Live mode" that names `ttufx mcp` and no longer says that the live mode is not available

### Requirement: The Agent skill dialog says what the skill is for

The Agent skill dialog SHALL be modal, named "Agent skill", and SHALL say in two sentences what the skill is for. It SHALL offer the buttons "Install for Claude Code", "Copy to a folder…" and "Close", and below them the section "Live mode" of "The Agent skill dialog holds the live mode". Close and Escape SHALL close it and give the focus back to the Agent skill button, or to the agent badge when the badge opened it. Opening it, installing, changing the live mode and closing it SHALL change nothing in the document, the selection or the history.

#### Scenario: Desktop: the dialog explains and offers two installs
- **WHEN** in the desktop app the Agent skill dialog is open
- **THEN** it is modal, named "Agent skill", holds two sentences that name an agent, unFIX diagrams and `ttufx`, offers the buttons "Install for Claude Code", "Copy to a folder…" and "Close", and holds the section "Live mode"

#### Scenario: Desktop: Escape closes the dialog
- **WHEN** in the desktop app the Agent skill dialog is open and the user presses Escape
- **THEN** the dialog is closed and the focus is on the Agent skill button

#### Scenario: Desktop: installing is no undo step
- **WHEN** in the desktop app the user creates a Post-it, opens the Agent skill dialog, copies the skill to a folder, closes the dialog and presses undo, then redo
- **THEN** the undo removes the Post-it and the redo brings it back, and the installed skill is still in the folder

## ADDED Requirements

### Requirement: The skill teaches the live mode

The section "Live mode" of `SKILL.md` SHALL say how to turn on "Allow agents to control TimeToUnfix" in the Agent skill dialog and copy the configuration the app shows; SHALL give a configuration for Claude Code (a `.mcp.json` entry, or `claude mcp add`) and one for opencode (an `mcp` entry of `opencode.json` of type `local`), each starting `"{{TTUFX}}"` with the argument `mcp` and the environment `TTUFX_TOKEN` and `TTUFX_SOCKET`, with a placeholder for the token that says to paste it from the app; SHALL name the live tools and the file tools; and SHALL say when to prefer each mode: live when the user watches and wants to undo, file when the app is closed, for a batch of files, or for a file the user did not open. Every tool the files of the skill name SHALL be a tool that `ttufx mcp` lists.

#### Scenario: The live mode section gives both configurations
- **WHEN** the section "Live mode" of `SKILL.md` is read
- **THEN** it names "Allow agents to control TimeToUnfix", `ttufx mcp`, `TTUFX_TOKEN`, `TTUFX_SOCKET`, Claude Code and opencode, holds two configurations that each run `{{TTUFX}}` with `mcp`, and says when to prefer the live mode and when the file mode

#### Scenario: Every tool of the skill exists
- **WHEN** the tool names written in backticks in the section "Live mode" are compared with the tools that `tools/list` of `ttufx mcp` answers
- **THEN** the section names the four live tools, and each name it gives is a tool of the list

### Requirement: The Agent skill dialog holds the live mode

The section "Live mode" of the Agent skill dialog SHALL hold one sentence saying that the live mode lets an agent drive the open windows through MCP, and the switch "Allow agents to control TimeToUnfix" (a checkbox with the role `switch`, test id `agent-live-switch`), off by default. While it is on, the section SHALL show the token in a read-only field with the buttons "Copy" and "Regenerate", the configuration of `agent-mcp` in a read-only text area with the button "Copy", and, while a session is open, the client names of the open sessions and the button "Disconnect". While it is off, it SHALL show neither the token nor the configuration. In the web build the dialog does not open (see "The Agent skill button needs the desktop app").

#### Scenario: Desktop: the section shows the token only when the switch is on
- **WHEN** in the desktop app the user opens the Agent skill dialog, turns the switch on, then off
- **THEN** the switch is off with no token and no configuration shown, then on with the token, its two buttons, the configuration and its button, then off again with neither

#### Scenario: Desktop: changing the live mode is no undo step
- **WHEN** in the desktop app the user creates a Post-it, opens the Agent skill dialog, turns the live mode on, presses Regenerate, closes the dialog and presses undo, then redo
- **THEN** the undo removes the Post-it and the redo brings it back, the history held no other step, and the live mode is still on

#### Scenario: Desktop: the switch follows every window
- **WHEN** the app holds two windows, the user turns the live mode on in the dialog of the first, and opens the dialog of the second
- **THEN** the second dialog shows the switch on with the same token
