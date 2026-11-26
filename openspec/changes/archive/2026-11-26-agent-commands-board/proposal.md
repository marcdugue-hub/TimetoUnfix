# Proposal

## Why

The command language of `agent-commands` lets an agent build unFIX diagrams, but a facilitator's board is more than a diagram: Post-its, free texts, shapes, connectors, images, several pages, slides and the properties of the document. The owner wants an agent to build any board the app can draw (issue #198, decisions of 2026-11-22), with the same framework and the same rules as `agent-commands`, so that the later channels (`agent-cli`, `agent-render`, `agent-skill`, `agent-mcp`) get the whole vocabulary from one tested source.

## What Changes

- **Workshop elements** in `create` and `set`: the Post-it (text, colour of its palette by name), the free text in its auto mode and as a text box (fit mode), the four free shapes with their style (stroke, fill, no fill, width, dash, corner radius, document colours), the connector between two elements (by id or label) or free points, with its anchors, route, arrowheads, dash, colour and label, the image from its bytes (base64 and a name), and the frame. Every kind of the table that is not legacy becomes creatable. **BREAKING** for agents only: `postIt` and the other workshop kinds are no longer refused with `unsupportedKind`; the legacy kinds still are.
- **Areas**: `in` may name a frame, and a Post-it (which is never contained) may be created inside the box of a container; the element lies inside the area, its parent still computed by the rules.
- **Layout helper** `createMany`: several elements in one command, laid out in a row, a column or a grid (gap and columns given or defaulted), inside a container or a frame, next to an element, at a point, or at the default place. One command, one undo step.
- **Groups and stacking**: `group` and `ungroup`; `arrange` (to the front, to the back, forward, backward) for the free elements.
- **Pages**: `createPage`, `setPage` (name, position, background), `duplicatePage`, `deletePage`, `switchPage`; pages are referenced by id or name.
- **Presentation**: a frame created with its name at the document's frame ratio, placed after the last slide of the page when no position is given; `setPresentation` (order of the slides, transition).
- **Document**: `setDocument` (title, author, description in plain text or Markdown, language, frame ratio, document colours, text size defaults).
- **One command, one undo step** extends to the page, presentation and document commands, settings included; `switchPage` changes no document and is no step.
- **New error codes**: `invalidImage`, `notConnectable`, `notFree`, `lastPage`.
- `describe` covers the new kinds and the document: frames with their slide number, connectors with their ends, groups, styles, pages with their background, and the properties, settings, colours and text sizes of the document. `kinds` marks every non-legacy kind creatable, lists the members each kind accepts and the palette of the Post-it. The JSON Schema describes the sixteen operations.
- The page applies the new commands through its gateway; an image's bytes are taken in by the image pipeline of `image-import` (in the glue between editor and codec) before the core sees the command.

## Capabilities

### New Capabilities

None: the commands are requirements of `agent-commands`.

### Modified Capabilities

- `agent-commands`: the operations, the workshop vocabulary, areas, the layout helper, groups, stacking, pages, presentation, document, the image pipeline, error codes, `describe`, `kinds` and the schema.
- `undo-redo`: a page, presentation or document command is one undo step, settings included; a command that switches the page is no step.

## Impact

- `crates/board-core/src/commands/`: new operations in `Command`, the workshop members of `CreateSpec`, `ChildSpec` and `Set`, the area and layout placement, the page and document operations, the Post-it palette table, `describe` and `kinds` extended, `outcome.rs` (new codes, `page` and `group` members), `schema/commands.schema.json`. `history.rs`: one new document-level operation for the properties and settings. No new dependency of `board-core`.
- `crates/board-wasm/src/file.rs`: the image of a command taken in (base64 decoded, `board_file::image::prepare`, the asset added) before the command is sent; a binding method for the page. Native `cargo test` in `crates/board-wasm/tests/`.
- `src/app/board/gateway.ts`: the image step before `send`, the measures after a text size change by command; `src/app/e2e-hook.ts` unchanged in shape. Vitest guards for the Post-it palette and the default copy name.
- `crates/board-core/tests/commands_*.rs`: new test files per command group; `e2e/agent-commands.spec.ts`: the workshop board scenario and the image scenario. Two existing tests change with their scenarios (the refused kind, the kinds entry of the Post-it).
- No HostAdapter, IPC, preload or file format change; the format version stays 1.
