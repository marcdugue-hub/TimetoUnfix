# Proposal: export-empty-page

## Why

Since `pages-export` (#137, PR #171), the Export dialog has an **All pages** checkbox. But the Export button still follows the current page alone. On a page that holds no shape (or only frames), the button is disabled, so the user cannot open the dialog to export the other pages: they first have to switch to a page that holds a shape. The owner decided on 2026-11-22 (issue #177) that the button follows the whole document instead.

## What Changes

- The Export button, its shortcut (Cmd/Ctrl+Shift+X) and the Export entry of the File menu of the desktop app are enabled while **any page** of the document holds a shape other than frames. They stay disabled, with the tooltip "Nothing to export", only when every page is empty. A switch of page no longer changes the button. Any change to the document does: a creation, a deletion, a page deleted or duplicated, an undo, a redo.
- Opened from an empty page, the dialog works as on any page:
  - With the Scope Whole drawing and **All pages** unchecked, in every format (PDF included), it shows the existing "Nothing to export" text as a message, its Export button is disabled and no PNG size is shown.
  - Checking **All pages** exports every non-empty page as today (one file per page, PNG or SVG). Choosing PDF with the Scope **Presentation** exports every slide when the document holds one. Choosing the Scope **Frame** on a page of frames only exports the rectangle of the frame.
  - Each of these choices removes the message and enables the Export button. Going back to a choice that gives no file brings the message back.
- The requirement "The Export button and its shortcut open the Export dialog" of `export` is replaced under a new name. Two of its scenario names ("An empty page disables the button", "A page of frames only disables the button") now say the opposite of the rule, and the validator refuses to drop a scenario inside a MODIFIED requirement.
- Undo/redo: no new user gesture. An export is still not an undo step, and the button now follows undo and redo across pages.
- No document format change and no new setting. No new text in the dictionaries: the message reuses the existing "Nothing to export" / « Rien à exporter » entry.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `export`: new requirement "The Export dialog opened on an empty page exports the other pages". "The Export button and its shortcut open the Export dialog" is replaced by "The Export button and its shortcut open the Export dialog from any page". The new requirement keeps every scenario but two word for word, and replaces those two with "An empty page keeps the button enabled", "Every page empty disables the button" and "Deleting the last page that holds a shape disables the button".
- `desktop-shell`: "The File menu opens the Export dialog" follows the new rule and gains the scenario "The menu entry on an empty page opens the dialog".

`pages` needs no change: "The board draws the current page and the export takes it" already says that the export takes the current page unless All pages is checked. `i18n` needs no change: the message reuses the text of the disabled button, which "The export is named in both languages" already lists (design D4).

## Impact

- Rust core: the delta carries a new boolean, `exportable`: whether any page holds a shape other than frames (design D1). It goes in `crates/board-core/src/delta.rs`, is computed in `editor.rs` / `editor_pages.rs`, and comes with a new `cargo test`. No change to `board-model`, `board-file` or the parity fixtures (they compare the document, the history, the selection and the camera, not the delta).
- Web UI: `src/app/board/gateway.ts` (the state field, and `exportInfo` returns a null box for an empty page instead of no info), `src/app/BoardPage.tsx` (`canExport`), `src/app/export/ExportDialog.tsx` (the message, the disabled Export button, no size), and a small pure helper in `src/app/export/` with its Vitest.
- Desktop shell: no code change. The menu entry already presses the key in the page, so the page's rule applies (design D5). Touchy for the menu: `gate.sh --desktop` and `npm run test:desktop`.
- Tests: `e2e/export.spec.ts` (describe block renamed, two tests replaced), `e2e/export-pages.spec.ts` (new requirement), `e2e-desktop/export-pdf.spec.ts` and `e2e-desktop/export.spec.ts` (desktop scenarios).
- Docs: a decision record (next free number) and its row in `docs/decisions/README.md`.
- No change to the `HostAdapter`, the preload or the IPC.
