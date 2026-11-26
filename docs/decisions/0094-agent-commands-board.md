# 0094 — The board, page, presentation and document vocabulary of the command language

- **Date**: 2026-11-26
- **Status**: Accepted pending the owner's review (owner's decisions of 2026-11-22, issue #198)
- **Change**: `agent-commands-board` (issue #198, UI batch 2026-11-22), second change of the agent
  block, after `agent-commands` (decision 0093).
- **Builds on** decision 0093 (the command language, one input, one step, atomic failures), the
  pages (`pages`, `page-background`), the frames and the presentation, the document colours
  (decision 0088), the text sizes per family (decision 0092) and the image pipeline of
  `image-import`.

## Context

The command language of 0093 builds unFIX diagrams. A facilitator's board also holds Post-its,
free texts, shapes, connectors, images, several pages, slides and document properties. The owner
wants an agent to build any board the app can draw, with the same framework and rules.

## Decisions

1. **Sixteen operations, flat members** (owner: same framework). `Command` gains `createMany`,
   `group`, `ungroup`, `arrange`, `createPage`, `setPage`, `duplicatePage`, `deletePage`,
   `switchPage`, `setPresentation` and `setDocument`; `create`, its children and `set` gain the
   style members (`fill`, `stroke`, `noFill`, `strokeWidth`, `dash`, `radius`), `fit`, the connector
   members (`from`, `to`, `fromAnchor`, `toAnchor`, `startHead`, `endHead`, `route`) and `image`.
   The outcome gains `page` and `group`; new codes `invalidImage`, `notConnectable`, `notFree`,
   `lastPage`. The JSON Schema has one branch per operation.
2. **Every kind that is not legacy is creatable** under the rule of its gesture: the Post-it
   (colour by the name of its palette, `commands/palette.rs`, guarded against `POST_IT_COLORS`),
   the free text (auto mode, or a text box with `fit`), the four free shapes with their style
   (through the body of the shape style bar), the connector (ends by reference or point, facing
   anchors by default, through the construction of the connection gesture and the body of the
   connector style bar), the frame (named, at the frame ratio, after the last slide of the page),
   the image. `kinds` lists the members each kind takes and the palette of the Post-it.
3. **Areas**: `in` may name a frame, or a container for a kind that is never contained (the
   Post-it); the element lies inside the area, its parent still the rules'. The label of a frame is
   its name.
4. **`createMany`** lays 1 to 200 items out in a row, a column or a grid (gap 20, columns
   `ceil(sqrt(n))` by default) inside an area or a container, next to an element, at a point or at
   the default place; an item that leaves its area fails the whole command (`notInside` at
   `/items/<k>`). One command, one step.
5. **Groups and stacking** reuse the bodies of Group and Ungroup and `stacking::plan`; `arrange`
   refuses an element outside the free stack (`notFree`).
6. **Pages**: a page is named by its id or its name. `switchPage` is no step. `createPage`,
   `setPage`, `duplicatePage` and `deletePage` check every member first, then run the recording-free
   bodies of the page operations (`editor_pages.rs`) and record their operations as one step, on the
   page that was current before the command (so that its undo makes that page current again). The
   copy of a page is named by the template of the dictionaries in the language of the document.
7. **Presentation and document**: `setPresentation` puts the frames it lists first and sets the
   transition; `setDocument` sets title, author, description, language, frame ratio, colours (merged
   into the six slots through the body of the Apply) and text sizes (merged by family). A new history
   operation `Op::DocumentSettings` carries title, author, description, language, frame ratio and
   transition, so a command that sets them is one undo step (the dialog keeps them outside the
   history). `record_command` adds `Op::Slides` and `Op::DocumentSettings` when a command changed
   them; an entry holding `Op::DocumentSettings` belongs to no page.
8. **Images from their bytes** (owner: the core never reads a file): the channel takes the base64
   bytes in through `board_wasm::file::prepare_command_images` (decoder in the glue, no new
   dependency; `prepare_image` validates, strips, sanitizes and adds the asset) before the core sees
   the command, which then carries a `picture`; the binding offers `Board.prepare_command` and the
   gateway calls it after resolving the cards.
9. **`describe`** covers the document (properties, settings, colours, text sizes, presentation),
   the background of each page, and on each element its group, style, fit mode, asset, slide number
   (frames) and ends, route and heads (connectors); the text form opens with a `Document` line.

## Choices made without the owner

- Settings set by a command (title, author, description, language, frame ratio, transition) are
  part of its undo step, unlike the dialog: the brief says one command is one undo step.
- A created or duplicated page becomes current, as the gestures do; `switchPage` is no step.
- The copy name of a page follows the language of the document (English when none).
- A text box is a free text in its fit mode (`fit: true`).
- The image `name` is used in messages only.
- `setPresentation` lists the frames to put first; the others keep their order.
- A `createMany` that does not fit its area fails rather than overflowing.
- The undo scenario of a document command names the transition, which `setDocument` does not take
  (it belongs to `setPresentation`); its test uses the frame ratio, another setting.
- The Post-its and free texts of a family whose size a command changed are not listed for the page
  to measure (the dialog's Apply measures them; a command leaves their heights as they are).

## Consequences

- The later channels (`agent-cli`, `agent-render`, `agent-skill`, `agent-mcp`) get the whole board
  vocabulary from one tested source; `agent-cli` reads image files and sends their bytes.
- No file format change: commands write the fields that gestures already write; version 1 stays.
