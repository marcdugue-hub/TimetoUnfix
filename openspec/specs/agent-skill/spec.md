# agent-skill Specification

## Purpose

Teaches an agent (Claude Code, opencode or any other) to build unFIX diagrams, workshop boards and presentations with `ttufx` (`agent-cli`), through a skill shipped with the app, its tested recipes, and its installation from the top bar of the app with the paths of that app.

## Requirements

### Requirement: The skill is a folder of the repository

The system SHALL keep the skill in the folder `agent/skill/timetounfix/` of the repository: a `SKILL.md` that opens with a front matter giving `name: timetounfix` and a `description`, a folder `references/` and a folder `recipes/`. `SKILL.md` SHALL say what TimeToUnfix and a `.ttufx` file are, how to call `ttufx` and `ttufx render`, and SHALL hold a section "Live mode" that teaches the live mode of `agent-mcp` (see "The skill teaches the live mode").

#### Scenario: The skill has its front matter and its parts
- **WHEN** the folder `agent/skill/timetounfix/` is read
- **THEN** it holds `SKILL.md`, `references/` and `recipes/`, and `SKILL.md` begins with a front matter whose `name` is `timetounfix` and whose `description` is not empty

#### Scenario: The skill says what the app and its file are
- **WHEN** `SKILL.md` is read
- **THEN** it has a section that names TimeToUnfix and the `.ttufx` file, a section on calling `ttufx` that names `ttufx render`, and a section "Live mode" that names `ttufx mcp` and no longer says that the live mode is not available

### Requirement: The skill points to the vocabulary instead of copying it

`SKILL.md` SHALL send the agent to `ttufx schema` for the command language and to `ttufx kinds` for the kinds, and the files of the skill SHALL hold no copy of the JSON Schema of the language.

#### Scenario: The skill names the two sources of truth
- **WHEN** `SKILL.md` is read
- **THEN** it names `ttufx schema` and `ttufx kinds` as the sources of the language and of the kinds

#### Scenario: The skill holds no copy of the schema
- **WHEN** every file of the skill is read
- **THEN** none holds the members `$schema`, `$defs` or `oneOf` of a JSON Schema

### Requirement: The skill names only commands that exist

Every operation the files of the skill name (`"op"` in a command), every subcommand they call (`ttufx <subcommand>`) and every kind they name (`"kind"` in a command) SHALL exist in the `ttufx` of the same version, so that the skill never teaches a stale command.

#### Scenario: Every operation of the skill is in the schema
- **WHEN** the operations named in `SKILL.md`, in `references/` and in `recipes/` are compared with the operations of the schema of the language
- **THEN** each of them is an operation of the schema

#### Scenario: A stale operation is caught
- **WHEN** the check of the operations is given a text that names the operation `explode`
- **THEN** it reports `explode` as an operation the schema does not have

#### Scenario: Every subcommand and kind of the skill exists
- **WHEN** the subcommands called and the kinds named in the files of the skill are compared with the subcommands that `ttufx --help` lists and the kinds that `ttufx kinds --json` lists
- **THEN** each subcommand and each kind exists

### Requirement: The skill gives a working method

`SKILL.md` SHALL give the agent a working method, in this order: plan the diagram, create the file with `ttufx new`, apply the commands in small steps with `ttufx apply`, read the result and its warnings with `ttufx describe`, fix the warnings, draw it with `ttufx render` and look at the PNG, and iterate.

#### Scenario: The method names its steps in order
- **WHEN** the section "Working method" of `SKILL.md` is read
- **THEN** it names `ttufx new`, `ttufx apply`, `ttufx describe` and `ttufx render` in that order, and says to fix the warnings and to look at the PNG

### Requirement: The skill carries a short unFIX modelling guide

The skill SHALL carry `references/unfix-modelling.md`, a guide of at most 200 lines, in its own words, of what an agent needs to build a correct unFIX diagram at the Base level: which kind for which need, orientation and placement, Base types, free labels. It SHALL name its sources (unfix.com and the `unfix-model` skill of the TimeToUnfix repository) and SHALL name the key of every creatable kind of the Base, Turf, Crew and Forum families.

#### Scenario: The guide is short and cites its source
- **WHEN** `references/unfix-modelling.md` is read
- **THEN** it has at most 200 lines and names unfix.com and the `unfix-model` skill as its sources

#### Scenario: The guide names every unFIX kind
- **WHEN** the kinds of the families Base, Turf, Crew and Forum that `ttufx kinds --json` marks creatable are compared with the guide
- **THEN** the guide names the key of each of them

### Requirement: Every recipe builds without error and without warning

The folder `recipes/` SHALL hold exactly six command files, each a JSON array of commands: `base-fully-integrated.json`, `base-strongly-aligned.json`, `base-loosely-aligned.json`, `base-fully-segregated.json`, `workshop-board.json` and `progressive-presentation.json`. Each SHALL apply whole to a file written by `ttufx new`, and the document it gives SHALL be described with no warning.

#### Scenario: The recipes are the six of the skill
- **WHEN** the folder `recipes/` is listed
- **THEN** it holds exactly the six files, each a JSON array

#### Scenario: Every recipe applies without error
- **WHEN** each recipe is applied by `ttufx apply --json` to its own file written by `ttufx new`
- **THEN** each run exits with 0 and writes the file

#### Scenario: Every recipe is described without warning
- **WHEN** the file of each recipe is described by `ttufx describe --json`
- **THEN** its warnings are empty

### Requirement: A recipe draws a diagram of each Base type

Each of the four Base recipes SHALL draw one Base of its type at the top level of its page, with the members of the example of that type in the kit (`unfix/15-kit-visuel-et-exemples.md` §3) laid out after the visual norm (`unfix/02-lire-le-schema.md`), under names invented for the recipes.

#### Scenario: The Fully Integrated recipe
- **WHEN** the file of `base-fully-integrated.json` is described
- **THEN** its page holds one Base of the kind `base` holding a Governance Crew, a Turf holding at least three Value Stream Crews, two Functional Forums and two Facilitation Crews

#### Scenario: The Strongly Aligned recipe
- **WHEN** the file of `base-strongly-aligned.json` is described
- **THEN** its page holds one Base of the kind `baseStronglyAligned` holding a Governance Crew, two Turfs that each hold at least one Value Stream Crew, a Partnership Crew, an Experience Crew and a Platform Crew

#### Scenario: The Loosely Aligned recipe
- **WHEN** the file of `base-loosely-aligned.json` is described
- **THEN** its page holds one Base of the kind `baseLooselyAligned` holding a Governance Crew, at least three Value Stream Crews, a Capability Crew, two Technological Forums, a Facilitation Crew and an Experience Crew

#### Scenario: The Fully Segregated recipe
- **WHEN** the file of `base-fully-segregated.json` is described
- **THEN** its page holds one Base of the kind `baseFullySegregated` holding a Governance Crew, at least two Value Stream Crews, two Market Forums, two Capability Crews, an Experience Crew and a Platform Crew

### Requirement: The workshop board recipe lays out columns of Post-its

`workshop-board.json` SHALL draw a page of at least three frames side by side, from left to right, each a column holding a title, an instruction and at least two Post-its inside its box, the frames being the slides of the presentation in their order from left to right.

#### Scenario: Each column holds a title, an instruction and Post-its
- **WHEN** the file of `workshop-board.json` is described
- **THEN** its page holds at least three frames whose boxes do not overlap and whose left edges grow from the first to the last, and inside the box of each frame two texts and at least two Post-its

#### Scenario: The columns are the slides in their order
- **WHEN** the presentation of the file of `workshop-board.json` is read
- **THEN** its slides are the frames of the page from left to right

### Requirement: The progressive presentation builds a Base step by step

`progressive-presentation.json` SHALL draw one page per step, each with one frame around its diagram, the frames being the slides in the order of the steps: the first step an empty Base, each next step everything of the previous step and more, the last step the full diagram, as a facilitator builds it in front of a group (`unfix/14-presentation-atelier-client.md`).

#### Scenario: One slide per step, in order
- **WHEN** the file of `progressive-presentation.json` is described
- **THEN** it holds at least four pages, each holding exactly one frame, and the slides of the presentation are those frames in the order of the pages

#### Scenario: The first slide is an empty Base
- **WHEN** the first page of the file is described
- **THEN** it holds the frame and one Base with no child

#### Scenario: Each slide adds to the previous one
- **WHEN** the pages of the file are compared two by two in their order
- **THEN** each page holds more elements than the page before it, and every label of an element of the page before it, its frame excepted, is found on it

### Requirement: A recipe draws in the app

A recipe applied by `ttufx` SHALL be drawn by the app: a render of its page holds its Base, its Crews and their labels.

#### Scenario: Desktop: a rendered recipe draws its diagram
- **WHEN** the recipe `base-fully-integrated.json` is applied to a new file and its first page is rendered by `ttufx render --page 1 --format svg` with the app of the checkout
- **THEN** it exits with 0, and the SVG holds the label of the Base, the labels of its Value Stream Crews and the fill `#fad45a` of a Value Stream Crew (V2, `unfix/02-lire-le-schema.md`)

### Requirement: The Agent skill button opens the Agent skill dialog

The system SHALL show an Agent skill button as the first button of the Display group of the top bar (see `icon-toolbar`): an icon button with an open-license pictogram of `assets/pictos/`, no visible word, an accessible name and a tooltip in the language of the interface (see `i18n`), the test id `agent-skill-button`. Pressing it in the desktop app SHALL open the Agent skill dialog.

#### Scenario: Desktop: the button opens the dialog
- **WHEN** in the desktop app the user presses the Agent skill button
- **THEN** the Agent skill dialog is shown and has the focus

#### Scenario: Desktop: the button ends a text edit
- **WHEN** in the desktop app a Post-it is open for editing with the text "Plan" and the user presses the Agent skill button
- **THEN** the edit is closed, the Post-it keeps "Plan", and the Agent skill dialog is shown

### Requirement: The Agent skill button needs the desktop app

In the web build the Agent skill button SHALL stay in its place and in the keyboard path, marked `aria-disabled="true"`, with a tooltip that says the skill needs the desktop app; pressing it SHALL open nothing and change nothing.

#### Scenario: The button is disabled in the web build
- **WHEN** the board is opened in the web build and the pointer rests on the Agent skill button
- **THEN** the button carries `aria-disabled="true"`, its tooltip says "The agent skill needs the desktop app.", and its accessible name is "Agent skill"

#### Scenario: A press in the web build opens nothing
- **WHEN** in the web build the user presses the Agent skill button, with the mouse and then with Enter
- **THEN** no dialog is shown, and the document, the selection and the history are unchanged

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

### Requirement: Install for Claude Code copies the skill into the skills of Claude Code

"Install for Claude Code" SHALL copy the skill into the folder `.claude/skills/timetounfix/` of the home folder of the user, creating the folders that are missing, and SHALL then show in the dialog a success message that holds the path of that folder.

#### Scenario: Desktop: the skill is installed for Claude Code
- **WHEN** in the desktop app, whose home folder is an empty temporary folder, the user presses "Install for Claude Code"
- **THEN** the home folder holds `.claude/skills/timetounfix/SKILL.md`, `references/` and the six recipes, and the dialog says "The skill is installed in" followed by the path of `.claude/skills/timetounfix`

### Requirement: Copy to a folder copies the skill into the chosen folder

"Copy to a folder…" SHALL show the native folder chooser of the system (see `desktop-shell`), SHALL copy the skill into `<chosen folder>/timetounfix/`, and SHALL show the success message with that path. A canceled chooser SHALL copy nothing and show no message.

#### Scenario: Desktop: the skill is copied to a folder
- **WHEN** in the desktop app the user presses "Copy to a folder…" and the stubbed folder chooser answers an empty folder
- **THEN** the folder holds `timetounfix/SKILL.md`, `timetounfix/references/` and `timetounfix/recipes/` with the six recipes, and the dialog shows the path of `timetounfix`

#### Scenario: Desktop: a canceled folder chooser copies nothing
- **WHEN** in the desktop app the user presses "Copy to a folder…" and cancels the folder chooser
- **THEN** nothing is written, no message is shown, and the dialog stays open

### Requirement: Replacing an installed skill asks first

When the folder `timetounfix` already exists at the destination, the system SHALL ask with a native question, attached to the window, before replacing it. Replace SHALL put the new skill in its place, keeping none of the old files; Cancel SHALL leave it byte-identical and show no message.

#### Scenario: Desktop: replacing asks first
- **WHEN** in the desktop app the chosen folder already holds `timetounfix/SKILL.md` with the text "old" and a file `timetounfix/notes.txt`, the user copies the skill to that folder and answers Replace
- **THEN** one question was asked, attached to the window, naming the path of `timetounfix`, and afterwards `timetounfix/SKILL.md` is the new skill and `timetounfix/notes.txt` is gone

#### Scenario: Desktop: a declined replacement changes nothing
- **WHEN** in the desktop app the chosen folder already holds `timetounfix/SKILL.md` with the text "old", the user copies the skill to that folder and answers Cancel
- **THEN** `timetounfix/SKILL.md` still holds "old", and no message is shown

### Requirement: The installed skill names the tools of this app

The installed `SKILL.md` SHALL hold, in place of its placeholders, the absolute path of the `ttufx` of this app and the absolute path of the app that `ttufx render --app` takes: in a package, `bin/ttufx` (`bin/ttufx.exe` on Windows) of its resources and the executable of the app; unpackaged, the `ttufx` built in the checkout and the checkout folder. No placeholder SHALL remain, and the other files SHALL be copied unchanged.

#### Scenario: Desktop: the copy names the ttufx of the checkout
- **WHEN** in the unpackaged desktop app the user copies the skill to a folder
- **THEN** the installed `SKILL.md` holds the absolute path of the `ttufx` built in the checkout and the absolute path of the checkout, holds no placeholder, and every file of `references/` and `recipes/` is byte-identical to the repository's

#### Scenario: The paths of a package
- **WHEN** the paths of the skill are derived for a packaged app on macOS, Windows and Linux from its resources folder and its executable
- **THEN** the `ttufx` is `<resources>/bin/ttufx` (`<resources>\bin\ttufx.exe` on Windows) and the app is the executable

#### Scenario: The paths of a checkout
- **WHEN** the paths of the skill are derived for an unpackaged app, with a `ttufx` built by `npm run build:cli`, with only `target/release/ttufx`, and with none
- **THEN** the `ttufx` is the output of `npm run build:cli`, then `target/release/ttufx`, then the output of `npm run build:cli` again, and the app is the checkout folder

#### Scenario: A path is written literally
- **WHEN** the placeholders are filled with a path that holds spaces, backslashes and `$&`
- **THEN** the filled text holds that path exactly, at every place of a placeholder

### Requirement: An install that fails is reported

An install that cannot write its destination SHALL leave the destination as it was, and the dialog SHALL say "The skill could not be installed." in an alert.

#### Scenario: Desktop: a folder that cannot be written is reported
- **WHEN** in the desktop app, on Linux or macOS, the user copies the skill to a folder that cannot be written
- **THEN** the dialog shows the alert "The skill could not be installed.", and the folder holds nothing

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
