# Design: export-empty-page

## Context

See proposal.md (Why) and the brief of issue #177. Current state:

- `BoardPage` enables the Export button with `canExport={shapeCount > 0}`. `shapeCount` is `Scene.shapeCount()`, the number of drawn groups of the current page. Frames are drawn by the frame layer and not as shape groups, so a page of frames only counts 0.
- Every path to the dialog goes through `openExport` in `BoardPage`: the toolbar button, the Cmd/Ctrl+Shift+X key (the gateway's key handler, `command === 'export'`), the Export frame button of a frame's selection bar, and the File menu of the desktop app (the shell presses the key in the focused window, see `desktop-shell`). `openExport` asks `gateway.exportInfo()`, which returns `null` when the box of the current page is empty, and then opens nothing. That `null` is what makes the key and the menu do nothing on an empty page today.
- `ExportInfo.box` is the box of the whole drawing of the current page. The dialog shows the PNG size from it, and the size of the Selection and Frame scopes from `selectionBox` and the frame boxes.
- The gateway sees only the current page: `board.document()` gives the parked pages too, but it serializes the whole document and is too costly to call on every delta. The core holds every page (`doc.shapes` for the current page, `doc.pages[i].shapes` for the parked ones) and knows which kinds are frames (`definition(kind).frame`, as `editor_frames.rs` reads it).
- The export of all pages (`exportAllPages`) and the PDF of the presentation already read every page and skip the pages with nothing to export. They do not depend on the current page holding a shape.

Nothing in this change goes through the `HostAdapter`: the files are given to the host by the existing calls (`saveExport`, `saveExports`, `exportPdf`), unchanged. The desktop shell has no code change: its menu entry presses the key, and the page decides.

## Goals / Non-Goals

**Goals:**

- One rule, read in one place, enables the button, the key and the menu entry: some page holds a shape other than frames.
- The dialog opened on an empty page explains why the current page alone exports nothing, and offers the choices that do give files.

**Non-Goals:**

- No change to what an export of all pages, of a frame or of the presentation writes. These requirements are reused as they are.
- No new dictionary entry, no new control in the dialog, and no automatic check of All pages on an empty page (D3).
- No enabled/disabled state for the native menu entry. The shell still knows nothing of the document (D5).

## Decisions

### D1. The core tells whether the document has something to export

The delta gains `exportable: bool`, on every delta like `pages`. It is computed by an `Editor` method that returns true at the first shape, on the current page or on a parked page, whose definition is not a frame (`definition(kind).is_none_or(|d| d.frame.is_none())`: an unknown kind counts as a shape, as it is kept in the document). The scan stops at the first such shape, so a normal document answers after one or two shapes. The gateway relays it in the UI state as `exportable`, and `BoardPage` passes `canExport={exportable}`.

This follows every change of the document with no extra code, because each one ends with a delta: a creation, a deletion, a paste, a page deleted or duplicated, an undo and a redo. A switch of page keeps the same value.

Alternatives considered:
- (a) Call `board.document()` in the gateway on each publish. Rejected: it copies the whole document, assets list included, on every pointer move.
- (b) Cache a per-page count in the gateway, updated on page operations. Rejected: it duplicates the core's knowledge of the pages, and an undo that touches a parked page would have to be tracked by hand.
- (c) Add a shape count to each `PageInfo`. Rejected for now: nothing else needs it, and it would make the page list re-render on every count change.

A `cargo test` checks the rule first (no browser needed).

### D2. `exportInfo` opens on an empty page with a null box

`exportInfo` returns `null` only when `exportable` is false: it keeps closing the key, the menu and a forced press of the button on a document with nothing to export. On an empty page, it returns the info with `box: null`. The frames, the selection box, the slides and the PDF flag are read as on any page. `ExportInfo.box` becomes `{ w, h } | null`.

`openExport` needs no change. Its existing `if (!info) return` now means "no page holds a shape".

### D3. The dialog shows the message from one pure rule

A pure helper in `src/app/export/` (for example `givesNoFile({ box, scope, allPages, format })`, tested by Vitest) answers true when the Scope is Whole drawing, All pages is unchecked (always so for a PDF, which unchecks it), and the box of the displayed page is null. In that case the dialog shows a `p.export-message` with `role="alert"` and `data-testid="export-empty-message"`, holding `t('toolbar.exportEmpty')`. It disables its Export button (the same `disabled` expression as the too-large message) and hides the PNG size. `confirm()` returns early on the same condition, so Enter or a forced press gives nothing to the host. The other scopes need no new rule:
- Presentation is enabled with a PDF and a slide.
- Frame is enabled while the page holds a frame. An empty frame exports the background and the grid alone, through the existing Frame path, as an empty slide does (spec `export`, "The Presentation scope gives one page per slide").
- Selection stays disabled because the selection holds no shape other than frames.

The size line of the Frame scope keeps the box of the frame.

Alternatives considered:
- Check All pages automatically when the dialog opens on an empty page. Rejected: the spec says the checkbox is unchecked every time the dialog opens, and the owner's decision keeps the dialog "as usual".
- Disable the Whole drawing radio button. Rejected: the Scope always starts on Whole drawing, and the owner asked for the message.

### D4. The message reuses the existing text

The brief says "the existing 'nothing to export' message". No message of the dialog said that before, so the simplest reading is the existing text of the disabled button: `toolbar.exportEmpty`, "Nothing to export" / « Rien à exporter ». Reusing the key keeps the two dictionaries unchanged, and the `i18n` requirement "The export is named in both languages" already lists that text. The language of the message is checked by the export scenario "The empty page message follows the language".

### D5. The menu entry follows through the key

The File menu entry presses Cmd/Ctrl+Shift+X in the focused window, and the page's own handler opens the dialog (`desktop-shell`, "The File menu opens the Export dialog"). With D1 and D2 the key opens the dialog on an empty page of a document that holds shapes elsewhere, so the menu entry follows with no shell code. The requirement of `desktop-shell` is modified only to state this rule and to add its scenario.

### D6. The requirement of the button is replaced under a new name

The validator refuses a MODIFIED requirement that drops a scenario of the current spec (checked: `openspec validate` reports "omits scenario(s) the current spec still has"). Keeping the names "An empty page disables the button" and "A page of frames only disables the button" with the opposite THEN lines would bring back the name drift that `shadow-direction` cleaned up. So, as in `shadow-direction`, the requirement is REMOVED and ADDED under the name "The Export button and its shortcut open the Export dialog from any page". Its other scenarios are copied word for word.

The two scenarios are replaced:
- "An empty page keeps the button enabled".
- "Every page empty disables the button": two pages, one of frames only, so it covers both the old frames scenario and the "every page is empty" case of the brief.
- "Deleting the last page that holds a shape disables the button": the button follows a page operation, its undo and its redo.

The tests move to a describe block of the new name. The tests of the two replaced scenarios are replaced, not edited to pass: their spec scenario no longer exists, and the commit says so.

## Risks / Trade-offs

- [The scan of D1 runs on every delta] → It stops at the first non-frame shape. Only a document whose pages hold nothing but frames (rare and small) is scanned in full. The fluidity budget is not at risk, and the fluidity suite runs in the full `npm run test:e2e`.
- [`ExportInfo.box` becomes nullable] → TypeScript `strict` points to every reader. The dialog is the only one, besides `scopeBox`, which falls back to the selection box or the frame box.
- [A frame that meets no shape now exports a file with the background only, from a page of frames only] → The empty slide of a presentation behaves the same way. It is written in the requirement and covered by "A page of frames only exports one of its frames".
  - Found during apply: the planning assumed that the Frame scope already exported an empty frame. It did not: `snapshotExport` answered null for a source with no part, even when the scope set its box, so the Frame scope of an empty frame failed (only the slides of a presentation had a fallback). The fix is in `snapshotExport`: a scope that sets its box gives a snapshot of that box even with no part. This also makes an empty frame exportable on a page that holds shapes elsewhere, which the requirement now says for any page of frames only, and which matches the empty slide. A unit test (`src/app/export/build.test.ts`) covers it first.
- [The Delta type gains a field] → The parity fixtures compare the document, the history, the selection and the camera only, so no fixture is regenerated. Rust tests that build a `Delta` use its `Default`.

## Migration Plan

No migration: no file format change and no setting. Rollback is reverting the change.
