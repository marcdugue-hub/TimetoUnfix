# Design

## Context

See proposal.md (Why). The owner's decisions are in issue #198 (brief of 2026-11-22); this design follows them, builds on the design of `agent-commands` (archived change `2026-11-26-agent-commands`, decision 0093, referred to below as AC-D1 to AC-D16) and records the choices the brief leaves open.

What exists and shapes the approach:

- `crates/board-core/src/commands/` holds the language (`mod.rs`: `Command` with five variants, `CreateSpec`, `ChildSpec`, `ColorValue`, …), the outcome and its codes (`outcome.rs`), targeting (`target.rs`), placement inside a container (`place.rs`), the operations (`apply.rs`), `describe.rs`, `warnings.rs`, `kinds.rs` and `names.rs`. `creatable` (`mod.rs`) refuses the Note, Shape, Connector and Frame families except the legend, the card and the image.
- `run_command` (`apply.rs`) clones the document, runs the operation, restores the clone on error, and `record_command` records one entry of `Op::PageShapes` (the shape list of the current page) plus `Op::Groups` when the groups changed (AC-D3). It does not look at the presentation, the pages, the document colours, the text sizes or the properties: no command changed them so far.
- Every behavior the brief asks for exists as a gesture or a toolbar input, written for the selection or for a page id: `SetShapeStyle` and `SetConnectorStyle` (`editor_shape_style.rs`, `editor_connector_style.rs`), the connection gesture (`editor_connect.rs`, `connectors.rs`: anchors, routes), `GroupUnits` and `UngroupUnits` (`editor_groups.rs`), `Arrange` (`editor_stacking.rs`, `stacking::plan`), the page operations (`editor_pages.rs`: `create_page`, `rename_page`, `reorder_page`, `delete_page`, `duplicate_page`, `switch_page`, `set_page_background`), the frames (`editor_frames.rs`, `default_frame_name`), the slides (`editor_slides.rs`), `SetFrameRatio`, `SetTransition`, `SetDocumentProperties`, `SetDocumentLanguage`, `ApplyDocumentStyle` (colours and text sizes, `editor_document_style.rs`). Each of them records its own history entry.
- The history (`history.rs`) has page operations (`PageCreate`, `PageDelete`, `PageRename`, `PageMove`), applied by the editor because of the views of the pages, and document-level operations (`Slides`, `DocumentColors`, `TextSizes`) whose entry belongs to no page. Title, author, description, language, frame ratio and transition are settings: no operation holds them.
- The image pipeline (sniff, size limit, metadata stripped, SVG sanitized) is `board_file::image::prepare`; `board-wasm/src/file.rs` is the glue that adds the asset (`prepare_image`). The core may not depend on `board-file` (`tests/layering.rs`). AC-D12 already takes card pictures in before a command reaches the core; the core answers `missingPicture` without one.
- The Post-it palette (`POST_IT_COLORS`) lives in the page (`src/app/colors.ts`), the copy name of a page in the dictionaries (`pages.copyName`).

## Goals / Non-Goals

**Goals:**

- Every kind of the table that is not legacy can be created and styled by a command, under the rules of its gesture.
- Pages, the presentation and the document are reachable by commands with the same error model, atomicity and one step per command.
- One source of rules: every command reuses the body of the gesture or input it mirrors.

**Non-Goals:**

- Re-attaching the ends of an existing connector by `set`, or moving one end: an agent deletes and creates the connector again. `move` of a connector keeps the rule of `connectors` (its free ends only).
- Referencing a group by its own id in `move`, `delete` or `arrange`: they act on an element; a group is reached through one of its elements by `ungroup` only.
- The export settings, the switches of the rules (non-overlap, member scaling, shadows, grid, magnet, guides): not in the brief.
- The command line, the render, the skill, the MCP server (later changes). Reading image files from paths is `agent-cli`'s work.
- A layout engine beyond the row, column and grid of the brief.

## Decisions

### D1. Sixteen operations, flat members

`Command` gains eleven variants, each a struct variant with plain fields, camelCase, unknown members refused (as AC-D1): `CreateMany { items, layout, in, nextTo, at }`, `Group { targets }`, `Ungroup { target }`, `Arrange { target, to }`, `CreatePage { name, background }`, `SetPage { page, name, index, background }`, `DuplicatePage { page, name }`, `DeletePage { page }`, `SwitchPage { page }`, `SetPresentation { order, transition }`, `SetDocument { title, author, description, format, language, frameRatio, colors, textSizes }`.

`CreateSpec`, `ChildSpec` and `Set` gain flat members: `fill` (now `ColorValue`, whose `Hex` variant also carries a palette name, checked by the operation), `stroke`, `noFill`, `strokeWidth`, `dash`, `radius`, `fit`, `from`, `to` (`EndRef`: a reference string or a `Point`), `fromAnchor`, `toAnchor`, `startHead`, `endHead`, `route`, and on `create` `image` (`ImageBytes { name, data }`). `label` on a frame is its name.

Alternatives: one `page` operation with an `action` member, one `style` object. Rejected: distinct operations give the schema one branch each with its own required members and descriptions, which an agent reads best, and the flat members match the existing `fill`, `textColor` and `iconFill`.

The outcome gains `page: Option<String>` (the page created, duplicated, switched to or changed) and `group: Option<String>` (the group made), both skipped when absent. New codes: `invalidImage`, `notConnectable`, `notFree`, `lastPage`.

### D2. Creatable kinds

`creatable(def)` becomes `!def.legacy`. Each family keeps the rules of its gesture:

- **Post-it**: placed by the top-level rule of AC-D4, inserted on top of the free stack, no parent, never opened for editing (a command never sets `editing`). `fill` takes a hex, a slot, `null` or a palette name.
- **Free text**: auto mode by default (`text_fit` false, width from `size.w` or the kind, the height left to the page through AC-D15's `fit`); `fit: true` gives the fit mode with the box of `size` or of the kind, as a drag-created free text.
- **Free shapes**: the default size of the kind; style through D5.
- **Connector**: D6. `at`, `size`, `in`, `children` and `members` on a connector are `invalidValue`.
- **Image**: D9. **Card**: unchanged (AC-D12).
- **Frame**: D8.

`unsupportedKind` stays for the legacy kinds (`turf`, `avatarSmiling`); its message lists the creatable keys.

### D3. The Post-it palette in the core

`commands/palette.rs` holds the six names and hexes of `POST_IT_COLORS` (`yellow` → no fill). `kinds` lists them on the entry of `postIt` (`palette: [{ name, hex? }]`). A Vitest test (`src/app/board/agent-kinds.test.ts`) checks that the list equals `POST_IT_COLORS`, as the names of AC-D13 are guarded. A name on a kind whose fill source is not the shape's, or a name outside the six, is `invalidValue` with the six names in the message.

Alternative: accept hexes only. Rejected by the brief ("colour from the Post-it palette").

### D4. Areas: `in` naming a frame, or a container for a free kind

`command_container` becomes `command_area`, which resolves `in` to either a container (AC-D5: an element whose effective role contains) or an area: a frame, or any container when the created kind is never contained (`role.contained` false: the Post-it). Placement in an area:

- With `at`: the box at the area's top-left plus `at`. The centre must lie in the area's box, else `notInside` at `/at`.
- Without `at`: candidate top-left corners row by row from the top of the area's box inset by 20 units, on a grid of 4 units, left to right; the first whose box, grown by 4 units, overlaps no shape of the same family whose centre lies in the area. When none is free, the area's top-left inset by 20.
- The parent is then computed by `parent_for` as a click does; a frame is never a parent (`frames`). An element of a containable kind whose centre lands in a container of the frame gets that container as parent, as a click would.

A containable kind with `in` naming a container keeps AC-D4 unchanged. A frame with `in`, or anything with `in` naming an element that is neither a container nor a frame, keeps `notAContainer`, except the frame itself, which gets `invalidValue` at `/in` (a frame is never contained).

### D5. Style of free shapes and connectors

The bodies of `SetShapeStyle` and `SetConnectorStyle` are extracted into functions on one shape id (refactor tasks, existing tests as guard), called by the toolbars and by `create` and `set`. Values: `stroke` and `fill` as `ColorValue` with the slot rules of AC-D7 (`document_colors::set_reference`); `strokeWidth` from 0.5 to 20 (`outOfBounds`), stored as given (the three levels of the bar are only presets; medium 3 removes the field as the bar does); `dash` `solid`, `dashed`, `dotted` (solid removes the field as the bar does); `radius` 0 to 32 on a kind whose primitive draws a corner radius (`DrawSpec.corner_radius`), `invalidValue` elsewhere; `noFill` on a free shape. On a connector: `stroke`, `dash`, `startHead`, `endHead` (`none`, `arrow`, `triangle`, `circle`, `diamond`), `route` (`elbow`, `straight`, `curve`). A member that the kind does not take is `invalidValue` (AC-D7, choices of apply).

### D6. Connectors

`from` and `to` are each an `EndRef`: a reference resolved by AC-D5 on the current page, which must have a `connectable` definition and not be a small marker (a Base drawn as a marker, an avatar, a star, a badge, a Teaming Option: `notConnectable`), or a point (a free end). Anchors: `fromAnchor`/`toAnchor` when given; otherwise, for two attached ends, the pair of anchors (one per element, from `connectors::anchor_point`) whose points are nearest, ties broken in the order top, right, bottom, left of the start, then of the end; for one attached end, the anchor of that element nearest to the other end's point. The connector is built as the connection gesture builds it on release (`editor_connect.rs`: route computed with `connectors::route`, box from `route_bounds`, inserted on top of the free stack), then its style (D5) and its label (`label`/`text`, D8 of AC, stored as the label of a connector). A missing `from` or `to` is `invalidValue` at the missing member.

### D7. `createMany`

`items`: 1 to 200 `ChildSpec` (`outOfBounds` otherwise, pointer `/items`). `layout`: `{ type: "row" | "column" | "grid", gap?: number (0 to 1000, default 20), columns?: integer (1 to 200, grid only) }`, default `{ type: "grid" }`; `columns` defaults to `ceil(sqrt(n))`.

The items are sized first (their `size` or the default size of their kind; a frame's height from the ratio). Offsets inside the block: row: each item `gap` right of the previous one, tops at 0; column: each `gap` below the previous one, lefts at 0; grid: cells of the largest width and the largest height of the items, item `k` at column `k mod columns`, row `⌊k / columns⌋`, top-left of its cell. The block's top-left:

- `in` (an area or a container, D4): the area's box (for a Base, its box, not the inscribed rectangle) top-left plus `gap` on both axes, or plus `at` when given;
- `nextTo`: the element's right edge plus `gap`, its top (turned bounds);
- `at` alone: that point; nothing: the top-level rule of AC-D4 for the block's box.

Each item is then created at its computed top-left exactly like a child with `at` (AC-D4: parent by `parent_for`, a Base through the non-overlap placement); inside `in`, an item whose centre leaves the area, or whose parent is not the container (for a containable kind in a container), fails with `notInside` at `/items/<k>`. Items keep their own `children` and `members`. One command: one entry (AC-D3), `created` in item order, each subtree parents first. `in` and `nextTo` together is `invalidValue`.

### D8. Frames and the presentation

A frame: name from `label` (trimmed, cut at 80, as `RenameFrame`) or `default_frame_name` in the language of the document; width `size.w` (at least 160) or the default width of the ratio (1280 or 960), height `width / ratio`. Without `at`: 40 units right of the right edge and on the top of the frame of the current page that comes last in `doc.presentation`; with no frame on the page, the top-level rule of AC-D4. Inserted after the frames, before every other shape (`frames`), appended to `doc.presentation`.

`setPresentation`: `order` entries resolve by id on every page (a frame of any page), else by label on the current page; each must be a frame (`invalidValue` at `/order/<k>`), none twice. The new sequence is the listed frames, then the others in their former order. `transition`: `animated` or `cut`.

### D9. Images: the channel takes the bytes in

The core never decodes nor sniffs. `crates/board-wasm/src/file.rs` gains `prepare_command_images(editor, &mut Command) -> Result<Vec<String>, CommandOutcome>`: it walks every `create` element, child and `createMany` item of kind `image` that carries `image`, decodes `data` (standard base64 with padding, whitespace ignored, a small hand-written decoder: no new dependency; an invalid text is `invalidValue` at `<pointer>/image/data`), calls `prepare_image` (`ImageError::Unsupported` and `Unsafe` → `invalidImage` with the `name` in the message, `TooLarge` → `outOfBounds` with `max` 20 971 520), writes `picture { asset, w, h }` and removes `image`, and returns the assets it added fresh so that the caller discards them if the command then fails (as AC-D12). The binding gains `Board.prepare_command(command) -> { command?, outcome?, fresh }`; the gateway calls it after `resolveCards` and before `send`. The recorded input holds the `picture`, never the bytes, as `PlaceImages` keeps bytes out of the log.

The core keeps `missingPicture` for an `image` element with no `picture` (a channel that did not take the bytes in). The native tests of D9 live in `crates/board-wasm/tests/command_images.rs` (`cargo test`, run by `npm run test:core`).

Alternative: base64 decoded and the asset added in the core with no sniffing. Rejected: the bytes would bypass the size limit, the metadata stripping and the SVG sanitizing of `image-import`, which the brief's error "an image that is not an image" needs.

### D10. Groups and stacking

`group`: resolve each target (`/targets/<k>`), take the outermost unit of each (`groups::unit_of_outermost`), and run the body of `GroupUnits` on them (extracted into a function on a list of units, refactor task); fewer than two distinct units is `invalidValue` at `/targets`. The new group's id is the outcome's `group`. `ungroup`: the outermost group of the target (`groups::outermost`), removed one level as `UngroupUnits` does; none is `invalidValue` at `/target`. `arrange`: the target must be a free element (`stacking::free_start` rank), else `notFree`; `stacking::plan` with the target alone as selection, `to` mapped to `BringToFront`, `SendToBack`, `BringForward`, `SendBackward`. Both record through AC-D3 (the shape list and the groups).

### D11. Pages

A page reference resolves on `doc.pages`: an id, else names compared as labels are (AC-D5), `notFound` with every page (id and name) as candidates, `ambiguous` with the matches. The page operations of `editor_pages.rs` are split into a recording-free body that returns its history operations and the existing input arm that records them (refactor task, the page tests as guard). The commands call the bodies:

- `createPage`: `create_page` body with `name`, then the background (D12) when given, else the inherited one; becomes current.
- `duplicatePage`: name `name`, else the template of the dictionaries in the language of the document (`{name} copy`, `{name} (copie)` for `fr`), held by `commands/names.rs` and guarded against `pages.copyName` by a Vitest test; becomes current.
- `deletePage`: `lastPage` when it is the only page; the deleted shape ids are the outcome's `deleted`.
- `setPage`: `page` defaults to the current page; `name`, `index` (clamped), `background` applied in that order in one entry.
- `switchPage`: `switch_page`, no entry; `changed` empty, `page` the new current page.

Every member is validated before any change, so a failing page command never needs to restore the views of the pages; the clone of AC-D3 still guards the document.

### D12. Backgrounds and colour values

`background` (and the `fill`, `stroke`, `textColor`, `iconFill` of D5) is a `ColorValue`: a hex (`normalized_hex`, `invalidValue` otherwise), `{ "slot": n }` (filled slot, its hex referenced), or `null` (the default). A page background goes through the body of `set_page_background`.

### D13. `setDocument` and the new history operation

`Op::DocumentSettings { before: DocumentSettings, after: DocumentSettings }`, where `DocumentSettings` holds `title`, `author` (from `doc.meta`), `description`, `language`, `frame_ratio` and `transition`. An entry that holds it belongs to no page (`History::record` extended like `DocumentColors`). `setDocument` validates every member first, then: `title` and `author` trimmed, an empty string removing the field (the rule of the dialog); `description` stored as AC-D8 stores a text (plain or Markdown, canonical), empty removing it; `language` `en`/`fr`; `frameRatio` re-fits every frame of every page through the body of `SetFrameRatio` (page-addressed `PageShape` operations); `colors` (`[{ slot, hex | null, name? }]`, slots 1 to 6, each at most once) merged into the six current slots and applied through the body of `ApplyDocumentStyle` (recoloured shapes and backgrounds of every page); `textSizes` (`{ <family>: 6..200 | null }`, the camelCase families of `TextSizes`) merged likewise. The Post-its and free texts of a changed family are listed in `Delta.fit` (AC-D15) for the current page; those of other pages follow the rule of AC-D15 when their page is entered. Heights only grow (AC-D15).

### D14. Recording a command that reaches beyond the current page

`record_command(before)` compares the whole document with the clone and builds one entry: `PageShapes` and `Groups` as before; `Slides` when `presentation` changed; `DocumentColors`, `TextSizes` and `DocumentSettings` when they changed; one `PageShape` per changed shape of a parked page; one `PageBackground` per changed background; then the page operations that the page commands returned (D11), which the editor applies with the views. Page affinity: an entry with page-list operations or document-level operations only belongs to no page; an entry whose only page-addressed change is the background of one page belongs to that page (`record_on`); otherwise the current page, as before. `created`, `changed`, `deleted` read the shapes of every page.

### D15. `describe` and `kinds`

`Description` gains `document { title?, author?, description?, language?, frameRatio, transition, colors: [{slot, hex, name?}], textSizes: {family: size}, presentation: [frame ids] }`; `PageDescription` gains `background { hex, slot? }`; `Element` gains `group`, `stroke`, `strokeWidth`, `dash`, `radius`, `noFill`, `fit`, `asset`, `slide` (1-based position in the presentation, frames only), and for a connector `from` and `to` (`{ id?, anchor?, x, y }`), `route`, `startHead`, `endHead`. The label of a frame is its name. The text form adds `background=…` on page lines, `slide=n`, `from=<id>.<anchor> to=…`, `group=…` and the style attributes, and a first `Document …` line. `kinds`: `creatable` per D2, `members` per kind (the members `create` and `set` accept, read from the parts of the definition: text, fill source, style of a free shape, connector, frame, image, avatar, numbered), `palette` on `postIt`.

### D16. Schema, gateway, hook

The JSON Schema gets one branch per operation (16), `$defs` for `endRef`, `anchor`, `head`, `route`, `dash`, `layout`, `imageBytes`, `pageRef`, `documentColor`, `textSizes`, and `color` extended with the palette names; every new test command goes through `tests/common/commands.rs` (AC-D9). The gateway's `applyCommand` adds the image step (D9) and draws what page commands change through the existing delta (pages, current page, background). The hook keeps `command`, `describe`, `kinds`, `commandSchema`. No new interface text, no dictionary key.

No part of this change depends on the shell: no HostAdapter, IPC or preload change. Images arrive as bytes in the command; reading a file is a channel's work (`agent-cli`).

### D17. How the scenarios are verified

As AC-D16: every scenario that does not name the board, the page or the hook gets a `cargo test` in `crates/board-core/tests/commands_*.rs` (new files `commands_workshop.rs`, `commands_connectors.rs`, `commands_layout.rs`, `commands_pages.rs`, `commands_document.rs`; existing files for the modified requirements), the image scenarios a `cargo test` in `crates/board-wasm/tests/command_images.rs`, the palette and copy-name guards a Vitest test, and the scenarios that name the board or the hook a Playwright test in `e2e/agent-commands.spec.ts`. No parity fixture is recorded or regenerated: the existing ones must replay unchanged.

## Choices made without the owner (simplest reading of the brief)

- Settings set by a command (title, author, description, language, frame ratio, transition) are part of the command's undo step, unlike the dialog: the brief says one command is one undo step. The `undo-redo` requirement on settings names the exception.
- `switchPage` is no step and changes no document, as the page control.
- A created or duplicated page becomes current, as the gestures do, so that the next commands build on it.
- The copy name of a page follows the language of the document (English when none), since the core has no interface language.
- A text box is a free text in its fit mode (`fit: true`).
- The image `name` is used in messages only; the file format stores no image name.
- `setPresentation` lists the frames to put first; the rest keep their order. The brief did not say whether `order` must be complete.
- A `createMany` inside an area that does not hold it fails (`notInside`) rather than overflowing, so that a slide never silently loses an element.
- A smaller text size set by a command does not shrink Post-its (AC-D15 grows only).
- (apply) The undo scenario "A document command is one undo step" names the transition, which `setDocument` does not take (it belongs to `setPresentation`); its test uses the frame ratio, another setting, in its place.
- (apply) A page command records its step on the page current before the command, so that its undo makes that page current again ("Undo of a page created by a command"); `History::record_unpaged` when that page no longer exists (a deleted current page).
- (apply) `setDocument` runs, like the page commands, before the clone of `run_command`: the colours' body makes page-addressed operations, which a comparison of the current page would record twice. The Post-its and free texts of a family whose size it changes are not listed in `Delta.fit`.
- (apply) The palette of a kind is read from its parts: a fill of its own or of its kind (`ShapeOrKind`) and no `draw` part (the free shapes share that fill source).
- New error codes only where an agent needs to tell the cause apart (`invalidImage`, `notConnectable`, `notFree`, `lastPage`); the rest is `invalidValue` with a pointer.

## Risks / Trade-offs

- [`record_command` comparing the whole document costs a full clone per command] → Already the case since AC-D3 (the clone is of the whole document); the comparison is linear in the shapes.
- [A replay of a log with an image command needs the asset in the session, as `PlaceImages`] → No fixture of this change holds an image; the risk is the one of `PlaceImages`.
- [The palette and the copy name are duplicated in the core] → Vitest guards fail on any drift.
- [Post-its of a parked page whose family size a command changed grow only when their page is entered] → AC-D15's rule; recorded, and `describe` reports the stored heights.
- [Sixteen operations make the schema long] → Each branch has descriptions; `kinds` lists members per kind so that an agent need not read all of it.

## Migration Plan

No file format change: commands write the fields that gestures already write; the format version stays 1. The new history operation is session state, never written. The decision record `docs/decisions/0094-agent-commands-board.md` (next free number) is written during apply, with its row in `docs/decisions/README.md`.
