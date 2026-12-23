# Proposal

## Why

Issue #345 (part of #341). A page often serves one purpose in a workshop — an unFIX diagram, a free diagram, a slide deck, a sticky-note wall — and the palette shows every tool on every page, so participants are offered tools the page does not need. The owner decided that each page chooses which **tool families** its owners and its participants are offered: a visibility preference, set from the page's existing "..." menu, that never changes the symbols, the existing objects or the permissions.

## What Changes

- Each page holds a **tool set** in two columns, **Owner** (owners of an online board and every editor of a local document) and **Participants** (guests of an online board), each column showing or hiding four families: **unFIX** (Base and Turf, Crews, Forums, Avatars, Annotations, the Legend and Cards buttons; `unfix/02-lire-le-schema.md`), **Common** (Post-it, Text, Import image; the Post-it button of a tablet), **Diagram** (the free shapes and the connection handles that draw a connector) and **Presentation** (the Frame tile and the Presentation button). A page without a tool set (every page today, every older file) shows the four families in both columns. All four may be hidden.
- The menu of actions of a page row gains **Tools…** (after Background color…), which opens a modal **Tools dialog**: four rows, two columns of switches. Each switch applies at once and is **one undo step**; the step belongs to its page, like a background.
- Hiding a family removes its tiles and buttons from the palette (a group left empty, and a palette left empty, is not drawn), hides the connection handles for Diagram, the Presentation button for Presentation (closing an open Presentation panel) and closes the cards dialog for unFIX, and disarms an armed tool of that family. Existing objects stay selectable and editable within the role; the presentation still starts from the shortcut and the View menu; the laser pointer and the Hand tool are independent.
- A created page takes both columns of the current page; a duplicated page copies both columns of its original.
- The tool set travels in `document.json` (an optional page member `hiddenTools`, format version unchanged) and online as a new patch operation that only an owner may send; the server relays it to the participants of the page, whose palettes follow live.
- A reader is offered no creation tool at all. Page management (the "..." buttons and the "Create a new page" row) is derived from **confirmed** capabilities: shown on a local editable document and to a confirmed online owner; absent while an online join awaits its role, for guests and readers, and in every view-only mode (a phone). Guests and readers still switch among the pages they may see.
- Words in English and French; review screenshots of the dialog.

## Capabilities

### New Capabilities

### Modified Capabilities

- `pages`: the tool set of a page and its families, the Tools dialog, the seventh action of the menu of a page row, inheritance on create and duplicate, page management derived from confirmed capabilities, the tool set as a patch operation.
- `icon-toolbar`: the palette, the Display group and the tablet toolbar follow the tool set of the current page for the role of the session; a reader is offered no tool; an armed tool of a hidden family is disarmed.
- `presentation`: the Presentation button follows the Presentation family; the shortcut and the View menu keep starting a presentation.
- `document-file`: the tool set travels in the file.
- `sharing`: participants receive and follow the Participants column; only an owner changes a tool set; the server refuses it from a guest.
- `undo-redo`: each switch of the Tools dialog is one undo step of its page.
- `i18n`: the words of the Tools dialog and of the Tools… action.
- `review-screenshots`: the Tools dialog screens are declared.

## Impact

- Model (`crates/board-model`): `Page.hidden_tools` (`HiddenTools { owner, participants }` of `ToolFamily`), lenient read; `PatchOp::PageTools`, its `apply`, and `replacing` (version restore).
- Codec (`crates/board-file`): round trip and lenient reading tests; no format version change.
- Core (`crates/board-core`): `Op::PageTools` (a page op stamped with its page), input `SetPageTools`, the session column (input `SetToolColumn`), the effective families of the current page in the delta, connection handles and the armed tool gated by them, inheritance in `createPage`; the undo-skip key of a remote change.
- Server (`crates/board-server`): `rights.rs` refuses `PageTools` from a guest, `view.rs` relays it on shared pages; tests in `crates/board-server/tests/`.
- Page: `src/app/pages/` (`ActionsMenu.tsx`, `navigation.ts`, a new `ToolsDialog.tsx`, `PageControl.tsx`), `src/app/paletteGroups.ts` (filter by family, pure), `src/app/Palette.tsx`, `src/app/Toolbar.tsx`, `src/app/touch/TouchToolbar.tsx` usage, `src/app/BoardPage.tsx` (confirmed capability, column of the session), `src/app/board/gateway.ts`, `src/i18n/`, `e2e/screens/`.
- No HostAdapter change, no new IPC, no format version change.
