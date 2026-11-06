# 0063 — The cards dialog leaves the board usable, and an export is named after the document

- **Date**: 2026-11-06
- **Status**: Accepted (owner's brief of issue #132, decisions of 2026-11-04)
- **Change**: `cards-export-polish` (issue #132)
- **Builds on** 0027 (the official cards) and 0055 (the `unfix-cards` change: the cards dialog,
  opened with `showModal()`); **supersedes in part** its modality, and the export name `diagram` of the
  `export` change

## Context

Two defects found in use. The cards dialog made the board inert, so a card that had just been
added could not be moved, selected or undone before the next one was added. And an export proposed
the word `diagram` for every document without a title, which makes the exports of a workshop hard
to tell apart in a folder.

## Decisions

1. **The cards dialog is non-modal.** It is opened with `show()`, not `showModal()`, and stays a
   `<dialog>` (it keeps its `open` state, its `close` event and its accessible name). What a modal
   dialog gave is dropped on purpose: the inert page, the focus trap, the top layer, the backdrop
   and the native Escape. What is replaced: Escape pressed with the focus inside the dialog closes
   it and stops there (an `onKeyDown` of the dialog), Escape on the board stays the board's, Tab
   leaves the dialog after its last control like any panel, and the dialog is docked under the top
   bar (`top: var(--top-bar-bottom)`) with `z-index: 7`, above the board and the zoom cluster. It
   hides the zoom buttons while it is open (the wheel and the keys still zoom); docking it from
   the top of the window would have covered the Display group of the bar and its close button.
2. **One helper says which dialog silences the board.** `modalDialogOpen()` (`board/modal-dialog.ts`)
   is `document.querySelector('dialog[open]:modal') !== null`. The five guards of the gateway (keys,
   copy, cut, paste, host commands) and those of `BoardPage` use it, so the cards dialog, which is
   not `:modal`, never silences the board, and Help, Properties and Export still do. Nothing else
   in `src/` selects `dialog[open]`.
3. **The keys of the dialog's controls.** The table commands (Delete, undo, redo, copy, paste,
   duplicate) never looked at the target, so they work with the focus on a thumbnail as soon as
   the guard is gone. The two families `boardOwnsKeyEvent` takes from a `button` (the four arrows,
   Cmd/Ctrl+A) get one exception: a target inside `.cards-dialog` that is not a `[role="tab"]` is
   transparent. The tabs keep their arrows, Home and End; Enter and Space still press a button.
   Returning the focus to the board after every addition was rejected: it breaks pressing Enter
   again to add another card.
4. **Another dialog replaces the cards dialog.** Help (button, `?` key, menu), Properties and
   Export close the cards dialog before they open, so two dialogs are never open together and the
   top bar keeps working. Closing the cards dialog gives the focus back to the Cards button only
   when no modal dialog has taken it in the meantime. Refusing the commands, as before, would
   have left three buttons of the bar silently dead.
5. **The Cards button is a toggle.** `toggleCards` opens when closed and closes when open, ending
   an open text edit either way. It is still never shown as pressed (no `aria-pressed`). Opening
   does not move the focus: the dialog follows the palette in the DOM order, so Tab reaches it.
6. **The export name is one pure function.** `exportFileName({ title, file, extra }, format)`:
   the title when it is not blank, else the saved file name without its last extension (a leading
   dot is not an extension), else `TimeToUnfix`; the nine forbidden characters and the control
   characters become `-`; trimmed; cut at 120 code points; then `-<extra>` when there is an extra
   part (cleaned the same way, not counted in the 120); then the extension of the format. The
   gateway's `fileName` is now `string | null` (`null` before any Save or Open), and the first Save
   still proposes `untitled.ttufx`. `extra` is the hook for `pages-export` (`-<page name>`).
   No shell code changes: the name already travels through `HostAdapter.saveExport`, the web host
   downloads under it and the Electron shell offers it as the default name of the native dialog.
7. **Rejected.** A plain `<aside>` instead of a `<dialog>` (loses `close` and `open`, no gain);
   keeping `showModal()` and un-inerting the board by script (fights the top layer, the focus trap
   and the native Escape); writing the suggested name in the document (a document setting is not
   needed: the name is derived from data the document already has).

## Corrections made while applying

- Escape on the board does not deselect today; it cancels a running gesture. The scenario written
  from the brief ("Escape on the board deselects") was reworded to "keeps its role and leaves the
  dialog open", and tested with a drag canceled by Escape.
- Undo of a deletion brings the shape back without selecting it; the scenario no longer says
  "and selected".
- A Crew bar has no rotation handle, so the resize-and-rotate scenario rotates a Post-it.

## Consequences

- A user can build a slide card by card: add, move, add. The keys of the board work from the
  dialog's thumbnails, which is the case the owner asked for.
- With the dialog open the zoom buttons are covered; the wheel, the pinch and the keys still work.
- No change to the Rust crates, the `.ttufx` format or the history; the parity fixtures are
  untouched.
