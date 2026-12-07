# Design

## Context

Issue #279 (epic #229) asks for three follow-ups of `presence` (decision 0116). What `main` does today (commit f0889082), read before writing this change:

- **Escape.** The gateway's window `keydown` handler (`src/app/board/gateway.ts`, `attach`) forwards every Escape to the core as `keyDown`, except where something before it owns the key. The owners, in the order a press meets them:
  1. A modal dialog (Properties, Help, Export, Background, Agent skill, Share...): `modalDialogOpen()` silences the board, and each dialog closes itself on Escape (`PropertiesDialog.tsx`, `ExportDialog.tsx`, `BackgroundDialog.tsx`, `AgentSkillDialog.tsx`; the cards dialog `CardsDialog.tsx` when the focus is inside it).
  2. Capture-phase window handlers that stop the key: the presentation mode (`presentation/mode.ts`, Escape leaves), the laser pointer (`laser/LaserPointer.ts`, Escape leaves), the open sub-palette (`SubPalette.tsx`).
  3. Menus, lists and fields that stop propagation: the context menu (`menu/ContextMenu.tsx`), the zoom menu (`ZoomControls.tsx`), the behaviour menu (`BehaviorMenu.tsx`), the page list (`pages/PageControl.tsx`: a drag, then the action menu, then the list), the Presentation panel (`PresentationPanel.tsx`), the rename fields of pages, slides and frames, the account name field, the link field of the text toolbar (`FormattingRow.tsx`), the text size field (`TextSizeControl.tsx`), the badge number field (`BadgeToolbar.tsx`, ignored by the board through `data-badge-field`).
  4. The text editor: while a shape is open the gateway calls `endEdit()` on Escape and does not forward it.
  5. The core (`crates/board-core/src/editor.rs`, `key_down`): during a gesture Escape cancels it (translate, resize, text box move, rotation, connector drawing, label slide, rectangle or lasso, duplicate drag, drawing, creation). When idle, Escape disarms the tool and clears the selected text box (`self.tool = None; self.text_box = None`); the selection is kept.
- **Online selection.** `src/app/collab/client.ts` (`sendSelection`, called on every delta) already sends a `select` with no ids when the selection becomes empty, which the server takes as a release. Nothing online is needed beyond the core clearing the selection.
- **Properties for guests and readers.** Already done on `main` (change of #271, spec `sharing`, "A guest or a reader has no access to the document settings"): `BoardPage.tsx` sets `exportRefused` for the roles `guest` and `reader` from the welcome, the toolbar gets `documentSettings={false}` and drops the Properties button, the settings panel button and the presentation panel button, and `openProperties` returns at once when `exportRefusedRef` is set. The Properties command has no shortcut (`key-bindings.ts`), no context menu entry, and the desktop menu has none either (and the online product runs in a browser). Only the guest has a scenario (`e2e/guest-links.spec.ts`); the reader has none. A co-owner joins with the role `owner`, so it keeps the dialog by the same path.
- **Hold delay.** `selection_hold_seconds` defaults to 120 in `crates/board-server/src/config.rs` (`default_selection_hold_seconds`), listed with 120 in `crates/board-server/board-server.example.toml`; `tests/config.rs` checks the default and that the example file holds the defaults.

## Goals / Non-Goals

**Goals:** Escape deselects after every existing meaning of Escape; the hold delay defaults to 60 s; the Properties rule for guests and readers is stated for every command and covered for the reader.

**Non-Goals:** a Help dialog entry for Escape (spec `help-dialog` unchanged); any change of the click on the empty board; a server change other than the default; the desktop shell.

## Decisions

### D1. The core decides, in its idle branch

Escape keeps reaching the core through the gateway as today; the core's idle branch becomes an ordered choice: an armed tool is disarmed (and nothing else), else a selected text box is cleared (and the shape stays selected, as `text-box` and the core test `the_text_box_selection_is_cleared_by_escape_and_by_a_click_on_the_canvas` already require), else the selection is cleared. Clearing the selection uses the same path as the click on the empty board (selection emptied, no history entry), so the delta carries the empty selection and the collab client sends `select` with no ids.

Alternative rejected: clear the selection in the page (`Input::ClearSelection` from the gateway on Escape). It would duplicate the order of D1 in TypeScript and need the gateway to know whether a tool is armed or a text box selected; the core already owns that state.

A Post-it created from the toolbar opens its text editor (spec `text-editing`), so in the scenario "Escape records no undo step" the first Escape closes the editor and keeps the Post-it selected (D2), and the second clears the selection; the e2e test presses both.

Why disarming before deselecting: the brief keeps "closing a tool" first, and one Escape that both disarms and deselects would lose the selection a user only wanted to keep while leaving the tool.

### D2. The page's owners of Escape are unchanged

Every handler of the list above already stops Escape before the board, so none of them is touched. The two most used ones (the context menu and the text editor) get a scenario that guards the order; the others are named here as the contract. A field of the page that would not stop Escape forwards it to the core, which then deselects: that is the current behaviour for the tool and the text box, and no such field is known.

### D3. Hold delay

`default_selection_hold_seconds` returns 60 and the example file says 60, in the same commit (the test `the_example_file_holds_the_defaults` ties them). Decision 0116 keeps its history; the new record 0121 states the change.

### D4. Properties: no code change

The rule already holds for both roles and every command. The change rewrites the `sharing` requirement to name every way in and to keep owners and co-owners, and adds the reader scenario as a regression test (`Red: n/a` with the reason, as the TDD protocol allows for behaviour that already holds). `document-properties` is not modified: the access rule belongs to `sharing`, which already owns it.

### HostAdapter

Nothing goes through the `HostAdapter`. The Electron shell defines no Escape accelerator (`electron/menu-template.ts`, `electron/keys.ts`), so the key takes the same path in the desktop app as in the browser: no desktop e2e is added, the coordinator's `gate.sh --desktop` covers the shell.

## Risks / Trade-offs

- A user who pressed Escape only to close something the page did not catch loses its selection. Mitigation: D2's list; the selection is not a document change and a click gives it back.
- Online, a shorter hold delay releases a hold of a participant whose connection is quiet for 60 s (no pointer move, no selection change); its page then drops the selection (existing behaviour of `presence`). Accepted by the owner.

## Open Questions

None.
