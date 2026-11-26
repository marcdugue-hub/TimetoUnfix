# Proposal

## Why

The owner wants an agent (Claude Code, opencode, …) to build unFIX diagrams with TimeToUnfix through a skill and an API (issue #197, architecture validated on 2026-11-22). Every later channel of that block (`agent-cli`, `agent-render`, `agent-skill`, `agent-mcp`) needs one shared, tested way to say "a Platform Crew named Payments in the Base Acme, with five members" and have the core build it under its own rules. Today the core only understands raw gestures (pointer, keys, toolbar inputs on the selection), which an agent cannot drive reliably.

## What Changes

- A **command language** in the Rust core: a `Command` value, serialized as JSON (`{"op": "...", ...}`, camelCase like `document.json`), with five operations: `create`, `set`, `move`, `resize`, `delete`. Commands are **semantic with optional coordinates**: the core places what it creates with its existing placement, containment and non-overlap rules, and an agent may give `at` and `size` to place it itself.
- **One command is one undo step**, even when it creates a whole subtree (a Base with its Crews and their avatars). A command travels as one recorded input, so it is logged, replayed and undone like a gesture.
- **An error model**: a failed command changes nothing and returns an explicit error (`invalidCommand`, `unknownKind`, `unsupportedKind`, `notFound`, `ambiguous` with its candidates, `notAContainer`, `notInside`, `outOfBounds` with the bounds, `invalidValue`, `incompatibleKind`, `notResizable`, `unique`, `missingPicture`, `busy`). It never panics.
- **Targeting** an element by its id or by its label, or by a path of labels (`Acme/Payments`) when a label alone is ambiguous.
- The **unFIX vocabulary**: Bases (each type, and the Base marker), Turfs, Crews and Forums (each type), avatars (member, lead, face), Investment Horizon stars, lifecycle badges, Teaming Options, the legend and the official unFIX cards (EN, FR). Generic `set` (label, text, type change, colours with document colour references, font size, avatar and badge data), `move`, `resize`, `delete`. Texts accept plain text or Markdown.
- **Two queries**: `describe` (the document as a tree, in JSON and as a short indented text, with **warnings** for what breaks the unFIX norm structurally) and `kinds` (the vocabulary from the definitions table: kind, role, family, English and French names, default size, accepted parents, whether `create` accepts it).
- A **JSON Schema** of the commands, shipped with the core and checked by the tests against every command they apply.
- **Parity with the page**: the gateway applies commands (resolving official card pictures first), the e2e hook gains `command`, `describe`, `kinds` and `commandSchema`, and the board draws what a command did.
- **Text layout of documents written without the page**: the core cannot measure text; the page measures the Post-its and free texts whose text a command or a file set, and grows them, as part of the command's step, or with no step after an open.

## Capabilities

### New Capabilities

- `agent-commands`: the command language of the core (operations, targeting, placement of what it creates, error model, results), the `describe` and `kinds` queries, the JSON Schema, the application of commands to the open board, and the layout of texts that no page measured.

### Modified Capabilities

- `undo-redo`: a command is one undo step, a command that fails or changes nothing adds none.
- `board-core`: commands are recorded inputs and replay identically, natively and in Chromium.

## Impact

- `crates/board-core`: new modules for the commands (language, targeting, placement inside a container, application, describe, kinds, warnings), a new `Input::Command` variant and a command result in the `Delta`, a hand-written `schema/commands.schema.json` embedded with `include_str!`. No new runtime dependency (layering unchanged); one open-licensed dev-dependency to validate the schema in tests (design D9).
- `crates/board-wasm`: `Board.describe`, `Board.describe_text`, free functions `kinds` and `command_schema`; `Input::Command` passes through the existing `handle`.
- `src/app/board/gateway.ts`: `command(json)` (card resolution, result, text fitting), `describe`, `kinds`; `src/app/e2e-hook.ts`: the four hook methods. No new user interface, no new dictionary key, no HostAdapter, IPC or preload change.
- `crates/board-core/tests/`: new test files for the commands; one new parity fixture recorded through the hook.
- Later changes (`agent-commands-board`, `agent-cli`, `agent-render`, `agent-skill`, `agent-mcp`) build on this language; none of their work is done here.
