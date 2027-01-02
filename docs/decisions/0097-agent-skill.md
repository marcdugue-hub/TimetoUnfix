# 0097 — The agent skill, its recipes and its install from the top bar

- **Date**: 2026-12-01
- **Status**: Accepted pending the owner's review (owner's decisions of 2026-11-22, issue #201)
- **Change**: `agent-skill` (issue #201, UI batch 2026-11-22), fifth change of the agent block,
  after `agent-commands` (0093), `agent-commands-board` (0094), `agent-cli` (0095) and
  `agent-render` (0096).
- **Builds on** decision 0095 (the command line), 0096 (`ttufx render`), the desktop shell (0017,
  0018) and the packaging (0019).

## Context

`ttufx` lets an agent build and look at a document, but an agent needs to know where it is, how to
drive it, what a correct unFIX diagram is and how to check its work. The owner decided on a skill
kept in the repository, shipped inside the app, with tested recipes, and installed from a button of
the top bar with the paths of that app.

## Decisions

1. **The skill folder** (D1): `agent/skill/timetounfix/` holds `SKILL.md` (front matter `name:
   timetounfix` and a `description`; the app and its file, calling `ttufx`, the command language
   pointing to `ttufx schema` and `ttufx kinds`, the modelling guide, the working method, the recipes
   and a "Live mode" placeholder for `agent-mcp`), `references/command-files.md` and
   `references/unfix-modelling.md`, and `recipes/`. `SKILL.md` names `ttufx` and the app through two
   placeholders, `{{TTUFX}}` and `{{APP}}`, replaced at install in `SKILL.md` only.
2. **The modelling guide** (D2): at most 200 lines, in our own words, from the project's
   `unfix-model` skill and unfix.com, naming every creatable kind of the Base, Turf, Crew and Forum
   families and the meaning and fix of each `describe` warning; nothing of the CC BY-NC-SA French
   pattern library, no colors or proportions (the kinds carry them).
3. **The recipes** (D3): six JSON arrays, one per Base type after the kit's examples (unfix/15 §3)
   under invented names, a workshop board of three frames as columns, and a progressive presentation
   of one page and one slide per step (`duplicatePage`). The core makes the container in front under
   the centre of an element its parent, so the Base recipes give `at` and `size` and put every
   vertical Crew and Capability Crew between two stream bars.
4. **The checks** (D4): Vitest (`scripts/agent-skill.test.ts`) for the parts of the skill and the
   operations it names against the schema; cargo (`crates/board-cli/tests/skill.rs`) for the
   subcommands and kinds against the real binary and the guide; cargo
   (`crates/board-cli/tests/recipes.rs`) applies and describes every recipe (no error, no warning)
   and checks the scenarios of each; the desktop suite renders one recipe.
5. **Packaging** (D5): `extraResources` copies the folder to `skill/timetounfix` on every system;
   the packaged smoke compares it byte for byte; `package-smoke.yml` runs on a change of the skill.
6. **The install in the shell** (D6): pure functions in `electron/skill.ts` (`skillPaths`,
   `fillSkill` with literal replacement, `claudeSkillsFolder`); the handler of
   `ttufx:install-skill` takes `~/.claude/skills` or the folder chooser, asks with a native question
   before replacing an existing `timetounfix`, copies to a temporary sibling, fills `SKILL.md`, swaps
   it in through an `.old` folder, and on any error removes the temporary folder and rejects. In a
   package the paths are `<resources>/bin/ttufx[.exe]` and the executable; unpackaged, the output of
   `npm run build:cli`, else `target/release/ttufx`, and the checkout.
7. **The host adapter** (D7): an optional `installSkill(destination)` answering `{ path }` or
   `null`; the web host has none, which disables the button. The answer's path is the one exception to
   "the page never receives a path" (decision 0018): the page only shows it.
8. **The button and the dialog** (D8, D9, D10): the Agent skill button (Lucide `bot`, ISC) is the
   first of the Display group; `aria-disabled` with its reason in the web build; in the desktop app
   it ends a text edit and opens a modal dialog of two sentences and three buttons, whose result is
   a status with the path or an alert. The dialog sends nothing to the board. The one-row width of
   the bar is 412 pixels.
9. **Documentation** (D11): the "Agent skill" section of the README (destinations, files, development
   paths, the AppImage limit).

## Choices made during apply

The agent button fitted on one row from 412 pixels in the original Chromium measurement.
The web tooltip gives the reason the action is unavailable. Development installs use
the checkout as the application location.

Recipes set coordinates and sizes because the frontmost container under the centre
determines parentage. Adding a container later can adopt existing elements. Keep
badges centred on their intended bar and avoid placements that would attach an avatar
to a different symbol. Short labels and omitting a left-hand Crew from the progressive
presentation keep the stream labels legible. Workshop titles are fitted text boxes
with distinct question labels so an `in` reference resolves to the frame unambiguously.

## Consequences

- An installed skill goes stale when the app is updated or moved: the user installs again, safely.
- A change of the command language, of the subcommands or of the kinds that the skill or a recipe
  uses breaks a test, so the skill is updated with it.
