# Proposal

## Why

`ttufx` (changes `agent-cli` and `agent-render`) lets an agent build and look at `.ttufx` files, but an agent does not know it exists, where the binary is, what the command language looks like, or what a correct unFIX diagram is. The owner decided (issue #201, 2026-11-22) to ship a **skill** that teaches an agent (Claude Code, opencode or any other) to build unFIX diagrams, workshop boards and presentations with `ttufx`, with **tested recipes**, and a **button of the top bar** that installs it with the paths of the app that installs it.

## What Changes

- A new folder of the repository, `agent/skill/timetounfix/`: `SKILL.md` (front matter `name` and `description`; what TimeToUnfix and a `.ttufx` file are; how to call `ttufx` and `ttufx render`, whose absolute paths an install writes in place of two placeholders; the command language by pointing to `ttufx schema` and `ttufx kinds`, never by copying them; a working method: plan, apply in small steps, `describe`, fix the warnings, `render` and look at the PNG, iterate; a placeholder section for the live mode of `agent-mcp`), `references/` (a short unFIX modelling guide derived from the project's `unfix-model` skill, citing its source, and a short guide of the command file) and `recipes/` (six complete command files).
- Six **recipes**, each a JSON command file applied to a file made by `ttufx new`: one unFIX diagram per Base type (four, after the four examples of the kit, `unfix/15-kit-visuel-et-exemples.md` §3, with neutral names invented for the recipes), a workshop board (frames as columns, each with a title, an instruction and Post-its), and a progressive presentation (one page and one slide per step, from an empty Base to the full diagram).
- Tests of the skill: a cargo test runs every recipe through `ttufx` (no error, no warning from `describe`, the structure each recipe promises); a Vitest test checks that the skill names only operations of the schema of the language; a cargo test checks that it names only subcommands and kinds that exist; the desktop suite renders one recipe and checks it draws.
- The skill is **shipped inside the app** as the extra resource `skill/timetounfix/`, so that it always matches the app's version; the packaged smoke checks it is there.
- An **Agent skill** button ("Skill pour agent" in French), first button of the Display group at the top right of the top bar, with an open-license pictogram of `assets/pictos/`. It opens a modal dialog that says in two sentences what the skill is for and offers **Install for Claude Code** (into `~/.claude/skills/timetounfix/`) and **Copy to a folder…** (the system folder chooser, then `<folder>/timetounfix/`), with a native confirmation before replacing an existing copy and a success message that shows the path. The install writes into the installed `SKILL.md` the absolute paths of the `ttufx` the app ships (in development, the `ttufx` built in the checkout) and of the app.
- The copy runs in the main process behind a new optional `HostAdapter` method, `installSkill`; the page sends only which destination was chosen and receives only the path of the folder written, which it displays. In the web build (a dev bench) the button is shown disabled (`aria-disabled`) with a tooltip saying it needs the desktop app.
- The Display group holds three buttons (Agent skill, Presentation, settings): the one-row width of the top bar, the wrap and the keyboard path change accordingly.
- README (the skill, the button, development paths), a decision record.

## Capabilities

### New Capabilities

- `agent-skill`: the skill that teaches an agent to use `ttufx` (its files, its content rules, its recipes and their tests), and its installation from the app (the Agent skill button, its dialog, the two destinations, the replacement question, the paths written).

### Modified Capabilities

- `desktop-shell`: a new requirement for the host function that installs the skill (folder chooser, replacement question, copy, the path it answers); the requirement "The page is isolated from the system" gains its one exception, the path of the installed skill shown to the user.
- `desktop-packaging`: every package carries the skill as a resource.
- `icon-toolbar`: the Display group holds the Agent skill button before the Presentation button (requirement "The top bar is split into a File group and a Display group": its contents, its one-row width, its keyboard path).
- `i18n`: the Agent skill button, its dialog and the shell's folder chooser and question are named in both languages.

## Impact

- New: `agent/skill/timetounfix/` (`SKILL.md`, `references/`, `recipes/`), `crates/board-cli/tests/recipes.rs` and `skill.rs`, `scripts/agent-skill.test.ts`, `electron/skill.ts` (+ test), `src/app/skill/` (the dialog), `assets/pictos/ui-agent-skill.svg`, `e2e/agent-skill.spec.ts`, `e2e-desktop/agent-skill.spec.ts`, a packaged smoke test, `docs/decisions/0097-agent-skill.md`.
- Changed: `src/host/index.ts`, `src/host/electron.ts` (`installSkill`), `electron/preload.ts`, `electron/ipc.ts`, `electron/handlers.ts`, `electron/labels.ts`, `src/app/topBar.ts`, `src/app/Toolbar.tsx`, `src/i18n/en.ts`, `fr.ts`, `electron-builder.yml` (extra resource), `assets/pictos/README.md`, `README.md`, and the tests of the top bar whose expectations change with the spec (`e2e/icon-toolbar.spec.ts`, `electron/preload.test.ts`).
- No change to the core, the command language, the file format or `ttufx` itself. No new dependency.
