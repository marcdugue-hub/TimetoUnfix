# 0093 — A command language in the core, for agents

- **Date**: 2026-11-26
- **Status**: Accepted pending the owner's review (owner's decisions of 2026-11-22, issue #197)
- **Change**: `agent-commands` (issue #197, UI batch 2026-11-22), first change of the agent block
  (`agent-commands-board`, `agent-cli`, `agent-render`, `agent-skill`, `agent-mcp` follow).
- **Builds on** the deterministic input log of the core (decision 0011), the placement, containment
  and non-overlap rules (`placement.rs`, `membership.rs`), the toolbars of the unFIX shapes, the
  document colours (decision 0088) and the imposed text size (decision 0091).

## Context

The owner wants an agent to build unFIX diagrams with TimeToUnfix through a skill and an API. Every
channel of the block needs one shared, tested way to say "a Platform Crew named Payments in the Base
Acme, with five members" and have the core build it under its own rules.

## Decisions

1. **Semantic commands with optional coordinates** (owner). `board_core::commands::Command`, JSON
   `{"op": ...}` in camelCase, five operations: `create`, `set`, `move`, `resize`, `delete`. The core
   places what it creates; `at` and `size` let the agent place it itself, under the same rules.
2. **One route, one step** (owner). A command is the recorded input `Input::Command` (boxed), so the
   log, the fixtures and the replay carry it; `Editor::apply_command` is the native entry point. A
   command that changed the page records one entry of `Op::PageShapes` (the whole shape list of the
   current page before and after, plus `Op::Groups` when the groups changed): undo and redo replace
   the list, ids, parents and paint order included, with no rule applied again. A command that
   changes nothing records nothing.
3. **Atomic failures** (owner). The document is cloned before a command and put back on any error,
   the counter of ids included; the redo stack is kept. The errors carry a code (`invalidCommand`,
   `unknownKind`, `unsupportedKind`, `notFound`, `ambiguous`, `notAContainer`, `notInside`,
   `outOfBounds`, `invalidValue`, `incompatibleKind`, `notResizable`, `unique`, `missingPicture`,
   `busy`), an English message that says what to change, a JSON Pointer and the candidates or the
   bounds. A command is refused with `busy` while a gesture runs or a text is open.
4. **Targeting** (owner). An id, a label (plain text, white space folded, any case) or a path of
   labels whose segments are ancestors in order (`Acme/Payments`); an ambiguous label lists its
   candidates with their paths.
5. **Placement** (design D4). At the top level: beside the content of the page (40 units right,
   aligned on its top) or at the origin; a Base then takes the place a click at that centre would
   give. Inside a container: the first place on a grid of 4 free of the elements of the same family
   there, nearest to the centre in a Crew or a Forum, row by row from the top in a Base or a Turf,
   else the centre; `at` is relative to the container. A Base made in a container is a Base marker
   (B4, `unfix/17-regles-implicites.md`). The canonical arrangements of the norm are not computed.
6. **The rules of the gestures, on one shape id** (design D7). The toolbar rules (fill, disc colour,
   text colour, text size, avatar data, badge number, kind) were extracted into functions on one id
   that the toolbars and the commands share; `move` runs the translation of a drag of the target
   alone (the non-overlap clamp for `to` and `by`, not for a place in a container); `resize` runs the
   bottom-right handle rule with no magnet and no guide; `delete` is the rule of the Delete key.
7. **Texts** (owner). Plain text by default, Markdown with `"format": "markdown"` through the reader
   of a pasted text.
8. **A hand-written JSON Schema** (design D9), `crates/board-core/schema/commands.schema.json`,
   embedded as `COMMAND_SCHEMA`: a generator would be a runtime dependency the layering forbids and
   would carry no descriptions. Every command a Rust test applies is validated against it first
   (dev-dependency `jsonschema`, MIT, no network resolver).
9. **`describe` and `kinds`** (owner). `describe` gives the pages and their elements as a tree (JSON
   and a short indented text) with four warnings for agents only, never shown in the interface:
   `outsideParent` (P3, A2), `orphan`, `basesOverlap` (B1, B2, B3) and `orientation` (V6). `kinds`
   lists every row of the table with its English and French names (a copy of the dictionaries in
   `commands/names.rs`, guarded by a Vitest test), its default size, its containers and whether
   `create` accepts it (the unFIX families, the legend and the cards in this version).
10. **Cards through the page** (design D12). The core needs a `picture` (an asset of the session);
    the gateway resolves `card: {deck, file}` from the catalog and the bundled files before it sends
    the command, in the language of the command, else of the document, else English.
11. **Texts no page measured** (design D15). The core lists in `Delta.fit` the Post-its and free
    texts whose text a command or an open set; the page measures them and sends `TextFitted`, which
    grows them (never shrinks) inside the step of the command, or with no step after an open.
12. **The page** (design D14). `BoardGateway.applyCommand` (the name `command` was taken by the
    menu commands of the shell), `describe`, `describeText`, `kinds`, `commandSchema`; the test hook
    exposes them. No HostAdapter, IPC or preload change, no interface text.

## Consequences

- The agent block builds on one tested language; the CLI and the MCP server parse JSON and call the
  same entry point.
- A command step holds two copies of the shapes of a page: fine at diagram sizes.
- `describe` warnings may flag a diagram drawn on purpose against the norm (B3): they never block.
