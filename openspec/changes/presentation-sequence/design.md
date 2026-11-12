# Design

## Context

- See `proposal.md` for the owner's decisions (issue #150, 2026-11-04) and the scope; the requirements are in `specs/presentation/spec.md` and the deltas beside it.
- **Frames** (`frames` change, decision 0080): a frame is a shape whose definition has the `frame` part (`crates/board-model/src/definitions.rs`); rules read that part, never the key. Its name is `Shape.name`. Frames of a page are drawn behind every shape, among themselves in creation order (`paint_index(10)`). `Input::RenameFrame { id, name }` (`editor_frames.rs`) renames a frame of the **current** page, trims, cuts at 80 and records one `Op::Modify`. `settle_frames` runs in `take_delta` and in `replace_session`.
- **Document** (`crates/board-model/src/lib.rs`): the current page's content is `doc.shapes` / `doc.groups`; the other pages are parked in `doc.pages[i]` (`switch_to(index)`). Settings are one struct with lenient serde defaults (`frame_ratio` is the latest: written only when not the default, any unknown value reads as the default). Top-level optional fields (`description`, `language`, `export`, `stack`) are written only when present.
- **History** (`history.rs`): `Entry { ops }`, `History::record(entry)` tags an entry with the current page when it holds an op that is not a page op; `Op::Groups { before, after }` is the precedent for a document-level list recorded beside the shape ops (applied last on redo, first on undo). Page ops (`PageCreate`, `PageDelete`, `PageRename`, `PageMove`) are applied by the editor. An undo of an entry of another page switches to it first.
- **Delta** (`delta.rs`): `pages: Vec<PageInfo { id, name }>` and `page` on every delta; settings booleans relayed; `frame_ratio` reaches the page through the gateway.
- **Camera**: `Input::SetCamera { center_x, center_y, zoom, width, height }` places a document point at the centre of a viewport, clamped to 5 % .. 800 %; camera and page switch (`Input::SwitchPage`) are session state, never steps.
- **Page UI**: `src/app/Toolbar.tsx` maps `FILE_COMMANDS` and renders `BehaviorMenu` in the Display group (`src/app/topBar.ts`); `BoardPage.tsx` holds the dialogs' open state; the cards dialog (`src/app/cards/CardsDialog.tsx`) is a non-modal `<dialog>` opened with `show()`, docked right, closed by opening Help, Properties or Export (`setCardsOpen(false)`); keyboard routing to the board lives in `src/app/board/keyboard-events.ts` and lets the keys reach the board while the focus is on a button of the cards dialog. The page list (`src/app/pages/PageControl.tsx`, `RenameField.tsx`, `ActionsMenu.tsx`) already implements a drag reorder of rows with a drop line, Move up and Move down and an inline rename field: the panel reuses its patterns (and `RenameField` itself where it fits).
- **Top bar width**: one row fits from 340 pixels today (12 + 262 + 8 + 46 + 12, `e2e/icon-toolbar.spec.ts`).

## Goals / Non-Goals

**Goals:**

- The sequence is document data owned by the core, so that every rule (default order, a new frame at the end, a gone frame out, the page operations, undo and redo) is decided in Rust, replayed by `cargo test`, and identical in every window.
- The panel is a thin view over the delta: it sends inputs (`ReorderSlide`, `RenameFrame`, `SetTransition`, `SwitchPage`, `SetCamera`) and draws what the delta says.
- One step per gesture, the order inside the step, so that undo and redo give back every slide at its place without a rule running again.

**Non-Goals:**

- No presentation mode, no PDF (`presentation-mode`, `presentation-pdf`): the Present button is wired to a page hook that does nothing yet (D12).
- No thumbnail of a slide (the brief makes it optional; D13).
- No `HostAdapter`, IPC, preload or menu change (D16); no View menu entry for the panel.
- No keyboard shortcut to open the panel, no reorder with the arrow keys inside the list (Move up and Move down are the keyboard way, as the brief says).

## Decisions

### D1. Model fields (`board-model`)

- `Document.presentation: Vec<ShapeId>`, serde `default`, `skip_serializing_if = "Vec::is_empty"`, top level of `document.json`, deserialized leniently: anything that is not a list of strings reads as an empty list (no error). It is written when the document holds a frame (the core keeps it full whenever there is a frame, D2) and not written when there is none, so a document without a frame is written exactly as before.
- `Settings.transition: Transition { Animated (default), Cut }`, written `"transition": "cut"` only for `Cut` (`skip_serializing_if = "Transition::is_animated"`), every other value (the string `"animated"` included) reading as `Animated`, like `frame_ratio`.
- No format version change: two optional fields that an older reader ignores. `README.md` of the archive (`crates/board-file`) names `presentation`.

Alternative: write the list only when it differs from the default order (rejected: the default order changes as soon as a frame joins the end of another page, so the reader would need the whole history to rebuild it; an explicit list is the simple contract).

### D2. The sequence is reconciled after every input (`board-core`, new `editor_slides.rs`)

- `reconcile_slides(&mut self)`: walks every page (the parked ones and the current one, in page order, each in paint order) to collect the ids of the shapes with the `frame` part; keeps the ids of `doc.presentation` that are frames, in order, dropping repeats after their first place; appends the frames not listed, in that page-then-paint order. A new document, and a file with no list, therefore get the default order, and a new frame always lands at the end.
- It runs in `replace_session` (open, seed: no step, nothing modified, the saved snapshot taken after it) and in `take_delta` after `settle_frames`.
- **History**: `take_delta` knows whether the input recorded a new entry (`History::undo_count()` / a generation counter read at the start of `apply`). When it did and the reconcile changed the list, the change is appended to that entry as one new `Op::Slides { before, after }` (`History::amend_last`), so that a frame created, pasted, duplicated, Alt-dragged, deleted or cut and its slide come and go in one step. `Op::Slides` is a document-level operation like `Op::Groups`: applied by the history, last on redo and first on undo; it ties an entry to no page on its own (an entry of `Op::Slides` alone, a reorder, belongs to no page, so its undo switches nothing; an entry that also holds shape ops keeps the page of those ops).
- Undo and redo restore the list by the op; the reconcile that follows finds nothing to change (and, run after an undo or a redo, it never amends an entry: amending is only for an entry recorded by the input itself).

Alternatives: (a) derive the order from the paint order and a per-frame number (rejected: a reorder would rewrite every frame, and "joins the end" across pages needs a global counter anyway); (b) record the sequence in each gesture function (rejected: about sixty call sites record steps; one reconcile with one amend covers them all and every later gesture).

### D3. Reordering (`Input::ReorderSlide { id, index, t }`)

Moves the slide `id` to the position `index` of the sequence (0 for the first, clamped to the last), like `ReorderPage`. An unknown id or a move that leaves the slide in place records nothing; otherwise one entry `[Op::Slides { before, after }]`. Ignored during a gesture of the board. The drag and Move up / Move down of the panel both send it (Move up = `index - 1`, Move down = `index + 1`); the drop index of a drag is computed by the page (D8).

### D4. Page operations (`editor_pages.rs`)

- **Duplicate**: `duplicate_page` already builds the copy with new ids; it now also builds the list after the copy: the copies of the frames of the original page, ordered as their originals are in the sequence, inserted right after the last slide of the original page (the copies of a page without frames add nothing), and pushes `Op::Slides` into its own entry, so the reconcile finds nothing missing. The rule is the reading chosen for the brief's "a duplicated page's frames follow the page" (D14).
- **Delete**: nothing special: the reconcile drops the frames of the page and amends the `PageDelete` entry; undo gives the page and the order back.
- **Create, rename, reorder, switch**: no effect on the sequence (the order of the slides is its own).

### D5. The transition setting (`Input::SetTransition { transition: "animated" | "cut", t }`)

A setting like `SetFrameRatio`: no history entry, the redo stack kept, the modified state computed against the saved settings (`snapshot_saved` compares the settings already), any other value ignored. The delta relays `transition`.

### D6. The delta (`delta.rs`)

`slides: Option<Vec<SlideInfo { id, name, page, pageName, x, y, w, h }>>` — the sequence with, for each slide, the name of its frame (empty when none), the id and the name of its page and the box of its frame in document units — sent when it differs from the one sent last (as `order`), and on every reset. `transition: String` on every delta, like the switches. During a drag of a frame the box changes on every move, so the list is sent then; it is a few numbers per slide, and the panel renders rows keyed by id (D15 measures it).

### D7. Going to a slide (page, `src/app/presentation/fit.ts`)

Pure function `slideCamera(frame, board, visible)` (Vitest): `visible` is the rectangle of the board in screen pixels that the palette, the top bar, the panel and the zoom cluster leave (left = palette right + 12, top = top bar bottom + 12, right = panel left − 12, bottom = zoom cluster top − 12; each from the measured elements); `zoom = clamp(min((vw − 48) / w, (vh − 48) / h), 0.05, 8)`; the document point placed at the centre of the viewport is the frame centre shifted by the offset of the centre of `visible` from the centre of the board, divided by the zoom. The gateway sends `SwitchPage` when the page differs, then `SetCamera` with the board size. Both are session state: no step, nothing modified. A text open for editing is ended first by the press on the panel, as for any control. The click selects nothing: the page shows the selection it remembers.

### D8. The panel (`src/app/presentation/`)

- `PresentationPanel.tsx`: a `<section role="region" aria-labelledby>` (not a `<dialog>`: it is a workspace panel, so a modal dialog's `showModal()` makes it inert with the rest of the page and leaves it open, as the spec says), absolutely placed: `top` the measured bottom of the top bar (`--top-bar-bottom`), `right: 12px`, `bottom` above the zoom cluster, `width: min(280px, 100vw − palette right − 24px)`. Children: heading and close button; the Present button; the Transition radio group (`role="radiogroup"`, two native radios); the `<ol aria-label>` of rows, or the empty message; a visually hidden `aria-live="polite"` region.
- `SlideRow.tsx`: a focusable row (`tabIndex=0`, named "Slide n: name, page") holding the number, the name, the page name, and the Rename, Move up and Move down icon buttons (named "<action> <name>", tooltip the action, or the reason when `aria-disabled`). Click, Enter or Space on the row go to the slide (D7); a double click on the name renames (the first click has already gone to the slide).
- **Drag**: pointer down on the row away from its buttons and its field, a vertical move of more than 4 pixels starts the drag (no go-to on release), a drop line is drawn between rows, Escape cancels, release sends `ReorderSlide` with the index from a pure `dropIndex(rowMiddles, pointerY, from)` (Vitest), nothing when it is the start index. Same pattern and thresholds as the page list.
- **Rename**: the row's name becomes `RenameField` (single line, all selected, Enter applies, Escape cancels, blur applies, keys stopped from the board), which sends `RenameFrame`; the core's rules apply (trim, 80, empty keeps). The Rename button goes to the slide first, so the frame is on the current page when `RenameFrame` arrives (the input acts on the current page only, D14).
- **Focus**: opening puts it on the first row (or the close button when empty); after a reorder the same button (or row) of the moved slide keeps it (rows keyed by id); after a rename the row; closing by Escape or the close button puts it on the Presentation button.
- **Announcement**: after a reorder sent from the panel, the live region text becomes the dictionary sentence with the name, the new position and the count, read from the next delta.
- **Keys**: `keyboard-events.ts` treats the panel like the cards dialog: with the focus on a button or a row of the panel, the board keys reach the board, except Enter and Space (they press), Escape (closes the panel, D9) and the arrows inside the radio group; with the focus in the rename field, nothing reaches the board.

### D9. Open, close, and the cards dialog (`BoardPage.tsx`)

`presentationOpen` is page state like `cardsOpen`. The Presentation button toggles it; opening it sets `cardsOpen = false`, and opening the cards dialog sets `presentationOpen = false` (the two share the right edge). Help, Properties and Export do not close it (they are modal and make it inert). Escape inside the panel, outside the field, and the close button close it and focus the Presentation button. Escape on the board keeps its role. The button carries `aria-expanded` and `aria-controls`.

### D10. The Presentation button and the width of the top bar (`topBar.ts`, `Toolbar.tsx`)

A `DISPLAY_COMMANDS`-like entry `{ id: 'presentation-button', label: 'toolbar.presentation', icon: 'ui-presentation' }` rendered before `BehaviorMenu`. Pictograms added to `assets/pictos/` with their rows in `assets/pictos/README.md`: `ui-presentation.svg` (Lucide `presentation`), `ui-play.svg` (Lucide `play`, the Present button), `ui-arrow-up.svg` and `ui-arrow-down.svg` (Lucide `arrow-up`, `arrow-down`), `ui-pencil.svg` (Lucide `pencil`), and the close pictogram already used by the cards dialog (or Lucide `x` if none); ISC, never a Microsoft Office icon. The Display group grows by one button and a gap (about 38 pixels): the one-row width becomes about 378 pixels. The exact value is measured at apply and written below under "Choices made during apply"; the scenarios of `icon-toolbar` use 400 (one row) and 360 (wrapped) so that a few pixels of difference do not change them. The settings panel stays aligned with the right edge of the settings button.

### D11. Words (`src/i18n/`)

New keys under `presentation.*` and `toolbar.presentation` in both dictionaries, with the texts of the `i18n` delta; `src/i18n` tests check the same keys and non-empty values (the existing dictionary test covers it once the keys exist). Names of frames and pages are passed through as content.

### D12. The Present button

Enabled when the delta's `slides` is not empty. It calls `onPresent()` of `BoardPage`, which this change leaves empty (it changes nothing: no input is sent); `presentation-mode` fills it. Disabled: `aria-disabled="true"`, stays in the keyboard path, tooltip `presentation.presentEmpty`.

### D13. No thumbnail

A thumbnail of a slide of another page would need the shapes of that page, which the page does not hold (the delta carries the current page only), or a render by the core; the brief says "if cheap (not required)". It is left out; the row shows the number, the name and the page.

### D14. Choices made where the brief is silent

- **"A duplicated page's frames follow the page"**: read as "the copies of its frames take their slides right after the slides of the page they copy, in the order of those slides" (D4); a page without frames adds none.
- **Rename from the panel goes to the slide first**: `RenameFrame` acts on the current page and an undo of a step of another page switches to it anyway; going first keeps the frame visible while it is renamed and needs no new input. Renaming a slide therefore switches the page and moves the camera (session state, no step).
- **The click on a slide selects nothing**: the brief says it switches the page and frames the frame; the selection is the one the page remembers.
- **One docked panel on the right at a time**: the panel and the cards dialog replace each other (both docked on the right edge); modal dialogs leave the panel open and inert.
- **Focus on opening**: the first slide (a keyboard user can go to it at once), or the close button when the list is empty.
- **Move up / Move down disabled at the ends** stay focusable (`aria-disabled`), as in the page list.
- **Present before `presentation-mode`**: enabled with a frame but changes nothing (D12); the spec says so in a scenario that `presentation-mode` will modify.
- **The reorder step belongs to no page**: undoing it switches no page and moves no camera.
- **Cleaning a file's list**: unknown ids, ids of shapes that are not frames and repeats are dropped; missing frames appended in the default order; nothing marked modified.
- **Width of the panel**: 280 pixels, less in a narrow window so that 12 pixels stay between the panel and the palette.
- **No unFIX semantics** are involved (a frame is a presentation aid, not a symbol of the norm), so no `unfix/` path is cited and `unfix-model` adds nothing to these specs.

### D15. Replay and fluidity

- **Replay**: `ReorderSlide` and `SetTransition` are new `Input` variants, data of the log. A new fixture `crates/board-core/tests/fixtures/presentation.json`, recorded on purpose (`UPDATE_FIXTURES=1 npx playwright test e2e/replay-fixtures.spec.ts --project=chromium -g "presentation"`), replayed by `crates/board-core/tests/replay.rs`. Every existing fixture must replay unchanged first: no existing fixture reorders slides, and `presentation` is written only when a frame exists (the `frames` fixture holds frames: its expected document gains a `presentation` list; if its comparison covers that field, the regeneration of that one fixture is legitimate and its commit explains the diff).
- **Fluidity**: a new case in `e2e/fluidity.spec.ts`, "Dragging a shape with the panel open on many slides" (`framesBaseline()` with the panel open). Measured before (the existing free drag case, three runs) and after; the numbers go in the table below. Risk: React re-renders the list on every delta; rows are memoized by id and the delta sends `slides` only when it changed (it does not change while a Crew bar is dragged).

| Case (p95 move ms / p95 draw ms / median frame ms / idle ms) | Before | After |
|---|---|---|
| Free drag at baseline size | 0.8 / 0.3 / 16.7 / 16.7 | 0.7 / 0.3 / 16.7 / 16.7 |
| Dragging a shape with the panel open on many slides (new) | – | 0.8 / 0.3 / 16.7 / 16.7 |

### D16. Shell and HostAdapter

Nothing goes through the `HostAdapter`: the sequence and the transition are document data saved by the existing codec path, the panel is page UI, the camera and the page switch are core inputs. No IPC, preload, menu or Electron change. The gate runs with `--desktop` because the top bar changes (the desktop smoke checks the bar and its keyboard path).

### D17. The decision record

During apply: `docs/decisions/NNNN-presentation-sequence.md` (next free number, 0081 if none is taken before): the sequence as core-owned document data, the reconcile with the amend of the step, the page duplicate rule, the panel as a non-modal region sharing the right edge with the cards dialog, the rename that goes to the slide, the Present stub, no thumbnail, the fluidity measured. Its row in `docs/decisions/README.md`.

## Risks / Trade-offs

- [Amending the last entry from `take_delta` could attach the sequence to the wrong step] → the amend happens only when the input itself recorded an entry (generation counter checked at the start and the end of `apply`); undo, redo, open and seed never amend; Rust tests cover a delete, a paste, a cut, a page delete and their undo.
- [A reorder entry belongs to no page] → `History::record` must not tag an `Op::Slides`-only entry with the current page; a test covers "Undoing a reorder of the slides does not switch the page".
- [The list in the delta while a frame is dragged] → sent only when it changed; the fluidity case guards the panel; a frame drag sends a small list.
- [The top bar wraps earlier] → measured at apply; the narrow-window scenarios use widths with slack.
- [Present does nothing yet] → said in the spec and the decision record; `presentation-mode` replaces the scenario.
- [The `frames` fixture's expected document may now hold `presentation`] → regenerate only that fixture if needed, explaining the diff (a field added, no other change).

## Migration Plan

No migration: two optional fields with defaults, the format version unchanged; a document without a frame and animated is written exactly as before. A file written by this version opens in an older build that knows frames: it ignores `presentation` and `transition`. Rollback is a revert of the change.

## Choices made during apply

- **Fluidity before** (task 1.1, `TTUFX_PORT=5191 npx playwright test e2e/fluidity.spec.ts --project=chromium-fluidity --no-deps -g "Free drag at baseline size"`, three runs on the branch before any implementation; p95 move / p95 draw / median frame / idle, in ms): run 1 0.7 / 0.3 / 16.7 / 16.7, run 2 0.8 / 0.3 / 16.7 / 16.7, run 3 0.8 / 0.3 / 16.7 / 16.7.
- **The archive writes the presentation** (task 9.2): the codec builds `document.json` from its own `FileDocument` struct, not from the serde of `Document`, so the list was not written by group 2 as the tasks expected; `FileDocument` gained `presentation` (skipped when empty, before `stack`), and the README line names it.
- **The sequence and the history** (D2, apply): the editor keeps the sequence as the history last left it and the counts of the history (recorded entries, undos and redos). After an input that recorded a step, a sequence that differs is added to that step as one `Op::Slides` (merged into an `Op::Slides` the step already holds, as a reorder or a page duplicate do); after an undo or a redo it is only taken as the new state; a change made during a gesture that recorded nothing yet (the copies of an Alt drag) waits for the step of its release. This covers the frame drawn by a drag and the Alt drag, which insert the frame before the step exists.
- **One-row width of the top bar** (D10, measured): 12 + 262 + 8 + 82 + 12 = 376 pixels (the Display group is 82 pixels with its two buttons); at 374 pixels the Display group wraps. The scenarios use 400 (one row) and 360 (wrapped).
- **Fluidity after** (task 25.2, the whole `e2e/fluidity.spec.ts` three times on port 5191, 13 passed each time; p95 move / p95 draw / median frame / idle, in ms): free drag 0.7 / 0.3 / 16.7 / 16.7, 0.8 / 0.3 / 16.7 / 16.7, 0.7 / 0.3 / 16.7 / 16.7; the panel open on 40 slides 0.8 / 0.3 / 16.7 / 16.7 three times. The new case passed at once (a guard): nothing was needed beyond the memoized rows and the slides sent only when they change.
- **Groups 21, 22 and 23** passed at once: the rules were in the core (groups 3 to 9) and the words were added with the group that needed them, so their commits carry `Red: n/a` with the reason.
- **The replay session** goes to the slide "B" from the panel before it deletes the frame by a click on its line: the first recording missed the line, out of the visible part after the Rename button had framed "A".
- **Full suites** (task 26.1, 2026-11-12, on port 5191): `npm run test:e2e` 3935 passed, 1 failed, the fluidity project skipped as a dependent of the failure (the whole `e2e/fluidity.spec.ts` was run on its own three times, 13 passed each time, see above). The failure, `text-style.spec.ts` › "A font that fails to load leaves the board usable", comes from the machine: Caveat is installed in the fonts of the system (`Caveat-400.ttf`, `Caveat-600.ttf`), so `document.fonts.check('16px "Caveat"')` is true even with every woff2 refused; it fails three times out of three on its own, and this change touches no font code. `npm run test:unit` 895 passed; `npm run test:core`, `npm run lint`, `npm run lint:rust`, `npm run typecheck` green; `openspec validate presentation-sequence --strict` valid; `tdd-check.sh` OK.
- **Desktop gate** (task 26.2): `npm run build && npm run build:electron && npm run test:desktop` 227 passed, 2 failed: `locale.spec.ts` › "A missing file is reported in the language of the window" passes when run again (timing of a menu item on a loaded machine, load average above 100); `product-name.spec.ts` › "macOS: the system names the development launch TimeToUnfix" fails again on its own (`lsappinfo` gives no display name for the launched process here). This change touches no file of `electron/`, `e2e-desktop/` or `scripts/`.

