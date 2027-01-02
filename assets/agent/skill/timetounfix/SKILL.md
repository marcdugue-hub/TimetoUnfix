---
name: timetounfix
description: Build or change unFIX organization diagrams, workshop boards and presentations as TimeToUnfix documents (.ttufx files) with the `ttufx` command-line tool, and check them by describing and rendering them. Use when asked to draw an unFIX Base, its Crews, Turfs and Forums, to prepare a workshop board of Post-its, or to build a presentation step by step in TimeToUnfix.
---

# TimeToUnfix

In this skill, `ttufx` is the program at `{{TTUFX}}` and the app that draws is `{{APP}}`: run `"{{TTUFX}}"` by that path, and pass `--app "{{APP}}"` to `ttufx render` (or set `TTUFX_APP`).

## TimeToUnfix and .ttufx files

TimeToUnfix is a free, open-source desktop editor of unFIX organization diagrams: an infinite board with the unFIX shapes (Bases, Turfs, Crews, Forums, avatars, stars and badges), free Post-its, texts and shapes, several pages, and frames that are the slides of a presentation.

A TimeToUnfix document is a `.ttufx` file, a ZIP archive the app opens and saves. Never write it by hand: `ttufx` reads and writes it with the same core as the app, under the same rules (placement, containment, the unFIX norm). The user opens the file in TimeToUnfix to see and edit what you made. A file that is open in the app sees your changes only when it is opened again.

## Calling ttufx

Every subcommand prints one JSON value with `--json`; use it and read `ok`.

- `ttufx new <file> [--lang en|fr] [--title <t>]`: writes a new document of one empty page.
- `ttufx apply <file> <commands.json>` (or `-` to read the commands on the standard input): applies a JSON array of commands, or JSON Lines, in order. All or nothing: when one command fails, nothing is written and the error says which command, why (`code`, `message`, `pointer`) and, for a reference, the `candidates`.
- `ttufx describe <file>`: prints the document as a tree, page by page, with each element's id, kind, label and box, then the warnings on the unFIX norm. It reads only.
- `ttufx render <file> --page 1 --out page.png --app "{{APP}}"`: draws a page with the app, as its Export does. Other targets: `--frame <name>`, `--selection-of <ids>`, `--presentation` (one PNG per slide in the folder `--out`). `--format svg` or `--format pdf` for other formats.
- `ttufx validate <file>`: says why a file cannot be opened, or its warnings.
- `ttufx kinds` and `ttufx schema`: the vocabulary and the language (next section).
- `ttufx version`: the version of the app. `ttufx help` and `ttufx <subcommand> --help` give the details.

Exit codes: 0 success, 1 a command was refused (nothing written), 2 usage error, 3 a file could not be read or written, 4 the app could not render.

## The command language

The sources of truth are the tool itself, never this text:

- `ttufx schema` prints the JSON Schema of every command: its operations and their members.
- `ttufx kinds` (`ttufx kinds --json` for every detail) lists every kind of element, its family, its default size, the kinds it may be created in and the members `create` and `set` accept for it.

Read them before writing commands. `references/command-files.md` shows how a command file is shaped, with short examples, for instance:

```json
[
  { "op": "setDocument", "title": "Example" },
  { "op": "create", "kind": "base", "label": "Example Base" },
  { "op": "create", "kind": "crewPlatform", "label": "Payments", "in": "Example Base", "members": 3 }
]
```

## Modelling unFIX

`references/unfix-modelling.md` says which kind to use for which need, where each element goes and what each warning of `ttufx describe` means. Read it before drawing a Base.

## Working method

1. Plan the diagram: the Bases and their type, then for each Base its Governance, its streams (Turfs and Value Stream Crews), the Crews around them, the Forums and the people. Write the list of labels first.
2. Create the file with `ttufx new`.
3. Apply the commands in small steps with `ttufx apply`: the Base first, then one group of elements per run. Name elements by their label (`"in": "Example Base"`), or by a path of labels when a label is not unique.
4. Read the result and its warnings with `ttufx describe`, and fix the warnings: give `at` or `size`, move or resize the element, until the list is empty.
5. Draw it with `ttufx render` and look at the PNG: check that it reads as an unFIX diagram (streams across, Crews where the norm puts them, nothing cut or hidden).
6. Iterate: change what looks wrong with `set`, `move`, `resize` or `delete`, describe and render again.

## Recipes

Complete command files that are known to build without error and without warning, each applied to a file made by `ttufx new`:

- `recipes/base-fully-integrated.json`: a Fully Integrated Base, its streams in one Turf, Functional Forums and Facilitation Crews.
- `recipes/base-strongly-aligned.json`: a Strongly Aligned Base, two Turfs, Partnership, Experience and Platform Crews.
- `recipes/base-loosely-aligned.json`: a Loosely Aligned Base, its streams, a Capability Crew and Technological Forums.
- `recipes/base-fully-segregated.json`: a Fully Segregated Base, ventures with Disruption stars, Market Forums and shared Crews.
- `recipes/workshop-board.json`: a workshop board, frames as columns, each with a title, an instruction and Post-its.
- `recipes/progressive-presentation.json`: a presentation that builds a Base step by step, one page and one slide per step.

Start from the recipe closest to the request and change its labels and contents.

## Live mode

In live mode you drive the windows open in TimeToUnfix through MCP, with `ttufx mcp` as a local MCP server: the user watches the diagram being built, and each command you send is one undo step in that window (Cmd/Ctrl+Z takes it back).

Turning it on (the user does it): in TimeToUnfix, open the Agent skill dialog, turn on "Allow agents to control TimeToUnfix" in its Live mode section, and copy the configuration it shows. It holds the token (TTUFX_TOKEN) and the address of the app (TTUFX_SOCKET); the token changes when the user regenerates it or turns the live mode off and on, and then the configuration must be copied again.

Claude Code: paste the configuration into `.mcp.json` at the root of the project (or run `claude mcp add timetounfix --env TTUFX_TOKEN=<token> --env TTUFX_SOCKET=<socket> -- "{{TTUFX}}" mcp`):

```json
{
  "mcpServers": {
    "timetounfix": {
      "command": "{{TTUFX}}",
      "args": ["mcp"],
      "env": {
        "TTUFX_TOKEN": "<paste the token from the Agent skill dialog>",
        "TTUFX_SOCKET": "<paste the socket from the configuration the app shows>"
      }
    }
  }
}
```

opencode: add an entry to `opencode.json`:

```json
{
  "mcp": {
    "timetounfix": {
      "type": "local",
      "command": ["{{TTUFX}}", "mcp"],
      "environment": {
        "TTUFX_TOKEN": "<paste the token from the Agent skill dialog>",
        "TTUFX_SOCKET": "<paste the socket from the configuration the app shows>"
      }
    }
  }
}
```

The live tools act on the open app:

- `list_windows`: the open document windows, with their ids, titles and the front one.
- `apply_commands`: commands of the language (as `ttufx apply` takes them) applied to a window, the front one by default; it stops at the first failing command and keeps the ones before it.
- `describe_window`: the description of the document of a window, as `ttufx describe --json` gives it.
- `render_window`: a PNG of a page or a frame of a window, to look at your work.

The same server also offers the file tools, which need no app: `new`, `apply`, `describe`, `render`, `kinds` and `schema`, as the subcommands of the same name.

Prefer the live mode when the user watches the diagram being built and wants to undo a step, and the file is open in the app. Prefer the file mode (the command line on a file) when the app is closed, for a batch of files, or for a file the user did not open.

Working method: call `describe_window` first, send small `apply_commands` runs of meaningful commands, and call `render_window` to check the result. An error `liveModeNotConfigured` or `appUnreachable` means the live mode is off or the app is closed: ask the user to turn it on. `wrongToken` means the configuration must be copied again; `sessionClosed` means the user disconnected you; the code "busy" means the user is typing a text: wait and send the command again.
