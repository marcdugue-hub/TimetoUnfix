# Design

## Context

See proposal.md (issue #345 and the additional decisions of the overnight batch). The state this change builds on:

- **A page** is `Page { id, name, shapes, groups, background, background_ref }` in `crates/board-model/src/lib.rs`; optional members are written only when set (`skip_serializing_if`) and read leniently (`lenient_hex`, `slot_ref`), so `document.json` grows without a format version change (precedent: change `page-background`).
- **Page operations** live in `crates/board-core/src/editor_pages.rs`. `History` (`history.rs`) stamps an entry with no page when it holds only page ops (`is_page_op`), except `Op::PageBackground`, which belongs to its page so that its undo switches to it; `Key::PageBackground` lets an online undo skip a step another participant changed since. `createPage` copies the background of the current page; `duplicatePage` copies the original's.
- **Patches**: `PatchOp` in `crates/board-model/src/patch.rs` (`PageCreate`, `PageDelete`, `PageRename`, `PageMove`, `PageBackground`), applied by `apply`, and `replacing` builds the patch of a version restore. The server refuses every page op from a guest (`crates/board-server/src/rights.rs`, the `=> false` arm) and filters ops by shared page for guests and readers (`view.rs`).
- **The armed tool** is `Editor::tool` (`set_tool`, `Input::SetTool`), armed only from the palette and the tablet's Post-it button; no keyboard shortcut arms a tool. **Connection handles** are computed in the core (`connectors.rs`, drawn from the delta).
- **The palette** is built by `paletteGroups(definitions)` (`src/app/paletteGroups.ts`, pure, Vitest) from `ShapeDef.family`: groups `baseTurf`, `crew`, `forum`, `person`, `annotation` (+ `teaming`), `facilitation` (`note`: Post-it and Text; `frame`; commands `legend`, `cards`, `importImage`), `shapes`. The Presentation button is in `src/app/Toolbar.tsx` (Display group); the tablet's Post-it button in `src/app/touch/TouchToolbar.tsx`.
- **The page list** (`src/app/pages/PageControl.tsx`) already hides the "..." buttons, the create row, the rename by double click and the drag when `pageOps` is false; `BoardPage.tsx` passes `pageOps={!exportRefused}`, which is **true while an online join awaits its role** and true on a phone. The menu of actions is `ACTIONS` in `src/app/pages/navigation.ts`, drawn by `ActionsMenu.tsx`; `BackgroundDialog.tsx` is the model of a modal page dialog.
- The role of an online page is known in `BoardPage.tsx` from `OnlineClient.role()` (`null` until the welcome); a phone is `device === 'phone'` and sets the core read-only (`setDeviceViewOnly`).

## Goals / Non-Goals

**Goals:**
- One source of truth for "which families does this session see on this page": the core, so that the armed tool, the connection handles, undo, remote patches and page switches all follow without the page duplicating the rule.
- Old files and old pages unchanged byte for byte; no format version change; no protocol version change.
- Page management derived from confirmed capabilities only.

**Non-Goals:**
- No permission: the tool set is never checked by the server against shape operations, and paste, duplicate and drop of files still create elements of a hidden family (brief: "Treat these settings as visibility preferences and keep the existing permissions").
- No agent command (`ttufx`, MCP) to read or set a tool set in this change; `describe` and `apply` keep their vocabulary. A later change may add one.
- No tool family for the laser pointer, the Hand tool, the zoom cluster, the Share and Lead buttons, the settings panel or the context menu.
- Drop and paste of images stay available with Common hidden: they are not visible tools.

## Decisions

### D1. The model stores the hidden families, per column

`Page.hidden_tools: HiddenTools`, `HiddenTools { owner: Vec<ToolFamily>, participants: Vec<ToolFamily> }`, `ToolFamily` = `Unfix | Common | Diagram | Presentation` (serde `unfix`, `common`, `diagram`, `presentation`), written as the page member `hiddenTools` only when a column hides something, each column only when non-empty, each list sorted in the enum order without duplicates (a constructor normalises). Reading is lenient with a custom deserializer (anything not an object reads as empty; a column not a list reads as empty; unknown names and non-strings are skipped; duplicates collapse). Storing the **hidden** set rather than the shown one makes absence mean "everything shown" (old pages, the decision "every family starts enabled in both columns") and makes a family added later shown by default on every existing page. Alternative rejected: a `tools: { owner: [...shown] }` list, whose absence and whose future families need special cases.

`ToolFamily::of(family: Family)` in `crates/board-model/src/definitions.rs` maps the definition family: `Base`, `Turf`, `Crew`, `Forum`, `Person`, `Annotation`, `Teaming` → `Unfix`; `Note` → `Common`; `Shape` → `Diagram`; `Frame` → `Presentation`. Rules read the family, never the key (AGENTS.md, Layers). The TypeScript type comes through Tsify.

### D2. One switch is one input and one operation of its page

Input `SetPageTools { page, column, family, shown, t }` (recorded, so a replay reproduces it) changes one cell. It records `Op::PageTools { id, before: HiddenTools, after: HiddenTools }`; a press that changes nothing records nothing. Like `Op::PageBackground`, the op **belongs to its page**: `History::record` stamps it with the page it changes, so undo and redo switch to that page (spec `undo-redo`); `Key::PageTools(id)` joins the keys of the online undo skip. `createPage` copies `hidden_tools` of the current page and `duplicatePage` copies the original's, inside their existing single step. Alternative rejected: one input carrying the whole tool set — two quick presses from the dialog would then race on a stale copy, and the gesture of the user is one cell.

### D3. The session column and the offered families live in the core

Input `SetToolColumn { column: Option<ToolColumn>, t }` (`Owner`, `Participants`, or none for no family) is session state like `SetReadOnly`: not a step, not in the document. The gateway sends it from `BoardPage.tsx`: a local document not on a phone → `Owner`; online, `role() === 'owner'` → `Owner`, `'guest'` → `Participants`, `'reader'`, `null` (awaiting) or a phone → none. The core computes `offered(&self) -> Vec<ToolFamily>` for the current page and the column, and after every input (in `take_delta`, before the delta is built) disarms `self.tool` when the family of the armed kind is not offered — so a switch, an undo, a redo, a remote patch, a switch of page and a change of column all disarm through one rule. `set_tool` refuses a kind whose family is not offered. A running gesture is not cut: the check only touches the armed tool. Connection handles are computed only when `Diagram` is offered, and a press on the place of a handle falls through to the ordinary hit test. The delta carries `tools: Vec<ToolFamily>` (the offered families, in order) on every delta, like `pages` and `tool` (the delta is full session state, not a diff: an empty list means no family, never "unchanged"); the palette, the Display group and the touch toolbar read it from the gateway.

Alternative rejected: computing the offered families in TypeScript. The disarm, the connection handles and the replay would then need the page to mirror core state, and a remote patch would disarm one frame late.

### D4. The page filters by the delta

`paletteGroups(definitions, offered)` (pure, Vitest) keeps the tiles whose `ToolFamily` is offered and the commands of offered families (`legend`, `cards` → unFIX; `importImage` → Common), and drops groups left empty; `Palette.tsx` draws nothing when no group remains. A confirmed reader (coordinator decision of 2026-12-23) passes `{ reader: true }`: `paletteGroups` then gives the Facilitation tools group alone with the `legend` and `cards` commands and no tile, whatever the tool set, so that the Legend button still finds the legend and the Cards button still opens the cards dialog to browse, as today; a phone still draws no palette. `Toolbar.tsx` shows the Presentation button only with `presentation` offered (in addition to the online owner rule). `TouchToolbar.tsx` takes a `postIt` visibility prop. `BoardPage.tsx` closes the cards dialog when unFIX stops being offered and the Presentation panel when Presentation stops being offered (an effect on the offered families). The presentation itself (`present`, the shortcut, the View menu through the shell) is not gated by the tool set.

### D5. The Tools dialog

`ACTIONS` gains `tools` after `background` (`navigation.ts`), with the label key `pages.tools`. `src/app/pages/ToolsDialog.tsx` follows `BackgroundDialog.tsx`: modal, named after the page, focus trapped, the focus on `page-tools-unfix-owner` at open, eight `button role="switch"` with `aria-checked`, a Close button; Escape and Close give the focus back to the row of the page in the still-open list. A press calls `gateway.setPageTools(page, column, family, shown)`, and the dialog reads its state from `PageInfo.hiddenTools` of the next delta (so undo and remote changes show in it). `PageInfo` (`delta.rs`) gains `hidden_tools` (written only when not empty).

### D6. Page management from confirmed capabilities

`pageOps` becomes `device !== 'phone' && (onlineAddress ? role === 'owner' : true)`, derived from `OnlineClient.role()` (null while awaiting) instead of `!exportRefused`. `PageControl` already removes every page command when `pageOps` is false; Page Up and Page Down and choosing a row are untouched.

### D7. Patch and server

`PatchOp::PageTools { id, hidden: HiddenTools }` holds the state after (last writer wins, idempotent) and is applied by `patch::apply` on the page of that id; the core emits it from `Op::PageTools` and applies a remote one like a remote background (no switch of page, then the disarm of D3). `replacing` pushes one `PageTools` per page of the target, so a version restore brings the tool sets back. In the server, `rights.rs` adds `PatchOp::PageTools` to the arm that answers `false` for a guest (a reader never writes); `view.rs` relays it when the page is seen, like `PageBackground`, and the welcome view keeps `hidden_tools` of every shared page (it clones the page today; a test pins it). `validate.rs` needs nothing more: `HiddenTools` has the lenient deserializer of D1 everywhere it is read (the file, a `pageTools` op, the page of a `pageCreate`), so an unreadable `hidden` or `hiddenTools` reads as hiding nothing, an unknown name is dropped and the patch applies — the rule the server follows for the `path` and `waypoints` of a connector (spec `sharing`, tests in `crates/board-server/tests/relay.rs` next to `waypoints_dropped`). A `pageTools` naming an unknown page changes nothing, like a `pageBackground` today.

### D8. HostAdapter and shells

Nothing goes through the HostAdapter: the dialog is in the page, the file member is written by the Rust codec, and the View menu entries of the desktop shell that start a presentation are unchanged. No IPC, preload or `electron/` change.

## Risks / Trade-offs

- [The delta gains a field and the session a new input] → Parity fixtures are replayed, not re-recorded: `crates/board-core/tests/replay.rs` compares the document, the history, the selection and the camera, never the delta; the document of every fixture holds no `hiddenTools` (written only when not empty) and `SetToolColumn`/`SetPageTools` never appear in old fixtures, and the core defaults to the Owner column, so every fixture keeps every family.
- [The palette is empty for a moment while an online join awaits its role] → Acceptable and intended: no tool is offered before the role is confirmed (brief: "Derive page management visibility from confirmed capabilities").
- [Changing `ACTIONS` shifts the keyboard path of the menu of actions] → Every e2e test that walks the menu by arrow keys to Delete, Move up or Move down is rerun (`e2e/pages-ui.spec.ts`), and the existing Vitest of `navigation.ts` is updated in its own Red commit.
- [A guest drawing a connector when the owner hides Diagram] → The gesture ends normally (D3); only the next one is without handles. Recorded as a choice.
- [Readers lose a palette that did nothing for them] → Intended by the brief ("Readers … are offered no creation tools"), except two read-only uses kept by the coordinator's decision of 2026-12-23: the Legend button selects and centres an existing legend (`show_legend` runs on the read-only copy, the camera and the selection survive), and the Cards button lets it browse the cards (adding is refused). Owner flag 3.

## Migration Plan

None: the member is optional and additive. An older build opening a newer file ignores `hiddenTools`, shows every family, and **drops the tool sets at its next save** (serde ignores the unknown member and the page is written without it): a documented loss of a preference, never of an element, written in the `document-file` requirement. Rollback is a revert.

## Owner flags

Choices made beyond the brief, to confirm or overturn at review:

1. **Stored as the hidden set** (`hiddenTools`), so that a family added later is shown on every existing page (D1).
2. **No agent command**: `ttufx` and the MCP server neither read nor set a tool set in this change (a later change may add one).
3. **Readers keep the Legend and Cards buttons** (coordinator decision of 2026-12-23, D4): a reader gets no tile and no Import image button, but its palette keeps the Facilitation tools group with the Legend button (finds an existing legend) and the Cards button (browses the cards), whatever the tool set, since neither creates anything for a reader; a phone still shows no palette.
4. **Not a permission**: paste, duplicate, Alt-drag duplicate, drop and paste of images still create elements of a hidden family (brief: "keep the existing permissions"); the Common family hides the Import image button only, not drop or paste of images.
5. **Family of each tool**: Legend, Cards, teaming options, stars and lifecycle badges in unFIX; Text and the tablet's Post-it button in Common; the Frame tile in Presentation (the frames themselves, the sequence and playback by shortcut and View menu are untouched).
6. **Side effects of hiding**: the cards dialog closes with unFIX, the Presentation panel closes with Presentation, connection handles go with Diagram (end handles of a connector stay); a running gesture is never cut.
7. **Columns by role**: co-owners use the Owner column; a guest led by the facilitator to a page gets that page's Participants column; a reader and a phone get no family.
8. **Confirmed capability**: the palette and page management are empty while an online join awaits its role; the lost-connection read-only state is not a view-only mode (the list keeps its commands, which change nothing while it reconnects).
9. **Undo**: a press that changes nothing records nothing; an online undo of a tool-set step is skipped when another owner changed either column of that page since.
10. **Screens**: the four Tools screens are captured online, so each also has a themed picture.
11. **Choices of the apply, Part A** (2026-12-23):
    - `ToolFamily::of` maps the `Connector` definition family to Diagram (the connector is drawn from the connection handles); no tile has that family, so the palette is unchanged by it.
    - The connection handles go with Diagram as the handles of the connection source (and their press); while the end of an existing connector is dragged, the handles of the elements it may attach to still light up, so that editing an existing connector stays as it is.
    - `HiddenTools` lives in `board-model` with `ToolColumn`; `Page.hidden_tools` was first added as a `#[serde(skip)]` stub in the Red commit of 1.2 so that the Green of 1.3 touched no test file holding a `Page` literal.
    - The session column is a core field defaulting to Owner (`SetToolColumn` is handled before the read-only copy, like `SetReadOnly`), so every existing test and replay keeps the four families.
    - The page-side key of a `pageTools` operation in flight (`src/app/collab/pending.ts`) is `page:<id>`, the key of a rename and a background: an own change of a page in flight holds back a remote one of the same page, as for a background.
    - A reader's palette keeps the Legend and Cards buttons whatever the tool set (`paletteGroups(definitions, offered, { reader: true })`), the coordinator's decision of 2026-12-23.

12. **Choices of the apply, Part B** (2026-12-23):
    - The Tools dialog is a native `<dialog>` opened with `showModal()`: a table whose column headers (Owner, Participants) and row headers (the four families) are `th` with a scope, one `role="switch"` button per cell named `<family> for <column>` (`<famille> pour <colonne>`), focus on unFIX for Owner at opening, Tab kept inside, Escape and Close give the focus back to the page row. A switch that is off is a grey knob on white with a grey border (`#6b6b6b`), on is blue (`#2f6fd6`) with a white knob.
    - Tools… is the fifth action of the menu of actions of a page (after Background…, before Delete), so the keyboard path to Delete, Move up and Move down is one step longer.
    - `setToolColumn` is an unrecorded input (`t: 0`, no undo step), sent by `BoardPage.tsx` from the confirmed role and the device: a local document or an online owner → Owner, a guest → Participants, a reader, a join awaiting its role or a phone → none.
    - `pageOps` (the "..." button, the create row, rename by double click) is `device !== 'phone' && (local || role === 'owner')`, which replaces `!exportRefused`.
    - Tests whose families must be hidden before the page opens seed `hiddenTools` through the hook (the file and touch tests) instead of driving the dialog.
    - Two reader tests of the online suite (`live-sync`, `guest-links`) armed the Post-it tile, which a reader no longer has: they now click and paste a text on the board, with the same assertions (nothing changes, nothing is sent), in their own test commits.
    - Two reader tests of `online-images` clicked the Import image button, which a reader no longer has: the reader now drops the file (a drop is not gated, flag 4) and gets the same refusal, in both languages.
    - In the full Chromium run of 10.1, `text-style.spec.ts` › "A font that fails to load leaves the board usable" fails on this Mac only because Caveat is installed in `~/Library/Fonts` (`document.fonts.check('16px "Caveat"')` is true when the woff2 is blocked); it touches nothing of this change and is left as it is.
    - The guest screens hide unFIX for participants so that the guest's palette shows Common and Diagram only; the French guest screen follows the document's language, chosen by the owner, and shows no French word in its frame (a page list and a palette of icons), like the English one. The themed pictures of these four screens look like the plain ones: the example theme styles the sign-in and Documents pages, not the board.
    - Red commands carry the ports of the batch (`TTUFX_PORT=5293 TTUFX_SERVER_PORT=7293 TTUFX_SERVED_PORT=7294`); the signed-in servers serve the page built once at their start (`e2e/online-client/start-served.sh`), so an online Red is replayed with that server restarted on its commit.
