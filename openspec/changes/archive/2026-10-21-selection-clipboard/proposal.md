# Proposal

## Why

The board can select one shape, or several with Shift-click, and nothing more. There is no way to grab a group of shapes at once, to repeat a shape, or to move work between documents: a practitioner who draws a Base with six Crews and wants a second one must build it again. The usual keyboard commands are also missing for the two file commands the toolbar already has (Save, Open). These are the basics of a draw.io-like editor, and the PRD already counts paste among the gestures that must respect the Base footprint (`docs/prd.md`, section 5).

## What Changes

- **Rectangle selection.** A press on the background of the board (a point no shape is hit at, including the empty inside of a Base) that moves 4 screen pixels or more starts a rectangle. The shapes it touches are selected live, while the pointer moves, and the selection stays when the pointer is released. A Base is touched by its outline, a member anywhere on its surface, as for a click.
- **Lasso selection.** The same press with the Control key held draws a free-hand lasso instead; the shapes inside or crossing the closed loop are selected live. This is the physical Control key on every platform, Mac included (chosen with the owner, 2026-10-21).
- **Shift extends.** Shift held at the press keeps the current selection and adds the shapes of the rectangle or the lasso to it; this is the same Shift as for the click.
- **Escape cancels** a rectangle or a lasso and gives the selection of before the press back.
- **Duplicate** (Cmd+D on macOS, Ctrl+D elsewhere). The selected shapes are copied, the copies replace the selection. A copy of a Base brings its members and is placed beside the Bases it would overlap, like a created Base.
- **Copy, cut and paste** with the usual shortcuts (Cmd or Ctrl plus C, X, V). They go through the **system clipboard**, so a paste works from one window or document to another. A paste puts the copies where the pointer is, replaces the selection with them, and follows the same placement rule as the duplicate. Text that did not come from the application is ignored.
- **Save and Open from the keyboard** (Cmd+S, Cmd+O on macOS, Ctrl+S, Ctrl+O elsewhere), the same commands as the toolbar buttons.
- **BREAKING (behavior of Open): Open opens the file in a new window** instead of replacing the current document, so that no warning about unsaved changes is needed (`docs/ux-optimisations.md`). The file is checked first: a refused file still shows its alert in the window where the user asked, and opens nothing. If the browser blocks the new tab (it may, after a file chooser), the alert offers a link that opens it with one click. The page of the new window starts as a fresh session on the file. In the web build this is a new browser tab; the desktop shell will give a real window behind the same `HostAdapter` method.
- One undo step for each duplicate, paste and cut; a selection by rectangle or lasso, a copy and a change of the clipboard are not steps.

Chosen with the owner (2026-10-21): the lasso key is the physical Control on every platform; the clipboard is the system one; Cmd/Ctrl+N (new blank document in a new window) is **left out of this change**, because the browsers reserve it and cannot be intercepted, and it comes with the desktop shell; Open in a new window is kept for the web build as a new tab.

Out of this change: Select all (Cmd/Ctrl+A), the wrap mode of the rectangle (select only what it fully contains), Alt-drag to clone, Save As, Cmd/Ctrl+N, pasting images or text from outside, a context menu with these commands, an unsaved-changes warning (not needed any more, see Open), the placement of an avatar copy inside a Crew (P3).

## Capabilities

### New Capabilities

- `clipboard`: duplicating the selection, copying, cutting and pasting shapes through the system clipboard, what a copy holds, where copies land (ids, paint order, Base membership, beside the Bases they would overlap), and what is ignored.

### Modified Capabilities

- `board-interaction`: rectangle selection and lasso selection (new requirements), and the cancel of a gesture covers them.
- `undo-redo`: duplicate, paste and cut are undo steps; a rectangle or lasso selection is not.
- `document-file`: Save and Open have keyboard shortcuts; Open opens the file in a new window and checks the file first. The scenarios that opened a file in place move to the new window.

## Impact

- `crates/board-model`: a `Fragment` type (the shapes of a copy), data only.
- `crates/board-core`: a new gesture (brush: rectangle or lasso) and its geometry (polygon against shape tests), `Input::Paste` carrying the fragment, the duplicate and cut and copy commands, placement of a group of copies (generalizes `placement.rs`), `Delta.brush` so that the page draws the rectangle or the lasso. New parity fixture `selection-clipboard`.
- `crates/board-file`: a text codec for the clipboard fragment (`serde_json` lives here and not in `board-core`, see decision 0012); a function that only checks a `.ttufx` file without opening it.
- `crates/board-wasm`: bindings for copy text, paste text and file check.
- `src/host/`: `HostAdapter` gains the way to open a file in a new window; the web implementation opens a tab and hands the file over (see design).
- `src/app/board/gateway.ts` and `scene.ts`: keyboard commands for Save and Open, `copy`, `cut` and `paste` events, the brush drawn on the board, no browser menu on Control-click.
- `src/i18n/`: one alert text, with its link label, for a browser that blocks the new window (the general rule of `i18n` already covers messages, no requirement changes).
- `e2e/helpers/files.ts` and about 60 call sites of `openFile` in the existing specs: Open now answers in a new page, the helper returns it.
- `docs/ux-optimisations.md` (Open is done for the web), `docs/open-questions.md` (placement of pasted content is answered), a new decision record 0016.
- No change to the file format: the clipboard text is not a file and is not versioned with it.
