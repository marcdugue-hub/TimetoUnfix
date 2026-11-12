# Proposal

## Why

The `frames` change gave the facilitator frames, the slides of a talk, but no order to walk through them: a frame only has its place in the paint order of its page, and a talk crosses several pages. The owner decided on 2026-11-04 (issue #150) that the presentation is **one ordered list of the frames of the whole document, pages included**, kept in the file, and that a **Presentation panel** shows it, reorders it, renames its slides, goes to a slide and starts the presentation, so that the later `presentation-mode` and `presentation-pdf` changes have a sequence to play.

## What Changes

- **One sequence per document**: the document holds the ordered list of its slides, one slide per frame of any page, every frame exactly once. The default order is the order of the pages, then, on each page, the paint order of its frames (which is their creation order, see `frames`). A new frame (created, drawn, pasted, duplicated, copied by a drag with Alt) **joins the end**; a deleted or cut frame **leaves** the sequence; the copies of the frames of a **duplicated page follow the slides of the page they copy**; the frames of a deleted page leave it. Moving, resizing or renaming a frame, a change of the frame ratio and a reorder of the pages leave the order as it is. Every step that changes the order carries it, so that undo and redo give each slide back its place.
- **In the file**: an optional top-level `presentation` list of frame ids in `document.json`, written when the document holds a frame; read leniently (unknown or repeated ids dropped, missing frames appended in the default order); a file without it opens in the default order, with no step and nothing modified. The format version does not change (an optional field that an older reader ignores).
- **Transition setting**: a document setting `transition`, **animated** (default) or **cut**, chosen in the panel, written as `"transition": "cut"` in the settings only when cut; not an undo step, it marks the document modified like every setting. It is read by `presentation-mode`.
- **Presentation button**: a new icon button in the **Display group** of the top bar, before the settings button, that opens and closes the **Presentation panel** (`aria-expanded`). The bar wraps at a larger width (measured at apply).
- **Presentation panel**: a non-modal panel docked on the right of the board, under the top bar and above the zoom controls, that leaves the board usable as the cards dialog does (the two share the right edge: opening one closes the other). It holds a close button, the **Present** button, the **Transition** choice and the **list of slides**: for each slide its number, the name of its frame and the name of its page (no thumbnail in this change). The list follows the document live.
  - **Go to a slide**: a click, or Enter or Space, on a slide switches to its page and frames the frame in the visible part of the board; camera and page are session state: no undo step, nothing modified.
  - **Reorder**: by drag and drop of a slide (a line shows where it goes, Escape cancels), and by its **Move up** and **Move down** buttons, the keyboard way; one undo step each; an `aria-live` message says where the slide went.
  - **Rename**: a double click on the name of a slide, or its Rename button, goes to the slide and opens a field over its name, with the rules of the rename of a frame (Enter, Escape, a press outside, trim, 80 characters); one undo step.
  - **Present**: disabled with a tooltip when the document holds no frame. It starts the presentation of `presentation-mode`; until that change it changes nothing.
  - Accessible (a named region, a list of named slides, keyboard operable, a visible focus, WCAG AA colors, `aria-live` for a reorder) and written in French and English.
- **Replay and fluidity**: a recorded session with slides replays natively; dragging a shape with the panel open on 40 slides keeps the 8 ms budget.

## Capabilities

### New Capabilities

- `presentation`: the sequence of the slides of the document and its rules, the Presentation button and panel, the list of slides, going to a slide, the reorder by drag and by the buttons with its announcement, the rename from the panel, the transition setting, the Present button, the panel that leaves the board usable, its accessibility, the replay and the fluidity.

### Modified Capabilities

- `frames`: modified "Double clicking the name renames the frame" (the rename from the panel is now a requirement of `presentation`, no longer a later change).
- `pages`: added "The slides follow the operations on the pages" (a duplicated page puts the copies of its slides after its own slides, a deleted page takes its slides away, a reorder of the pages leaves the order of the slides).
- `document-file`: added "The order of the slides and the transition travel in the file".
- `icon-toolbar`: modified "The toolbar shows icons, not text" (the Presentation button, its pictogram and its names) and "The top bar holds a File group and a Display group" (the Display group holds the Presentation button and the settings button, the keyboard path, the measured width of one row).
- `undo-redo`: modified "The document knows whether it has changed since it was saved" (the transition is a setting that marks the document); added "The order of the slides follows undo and redo".
- `unfix-cards`: modified "The cards dialog is docked and leaves the board usable" (the opening of the Presentation panel closes the cards dialog, the two being docked on the same edge).
- `i18n`: added "The Presentation panel is named in both languages".

## Impact

- Model (`crates/board-model`): an optional `presentation: Vec<ShapeId>` on the document and an optional `transition` setting, both lenient.
- Core (`crates/board-core`): the reconcile of the sequence after every input (a new frame at the end, a gone frame out), a history operation `Op::Slides { before, after }` added to the step that changed the order, new inputs `ReorderSlide` and `SetTransition`, the page duplicate that places the copies after the slides of its page, the default order at open, the slides and the transition in the delta.
- File (`crates/board-file`): nothing beyond the serde of the new optional fields (the README of the archive names `presentation`).
- Page: the Presentation button (`topBar.ts`, `Toolbar.tsx`, a pictogram of `assets/pictos/`), the panel `src/app/presentation/` (list, drag, Move up and Move down, rename field, transition, Present, announcement), the camera of a slide computed by a pure function, the gateway relays, the dictionaries.
- Host: no new `HostAdapter` method, no IPC, preload or menu change.
- Tests: `cargo test` (model serde, sequence rules, history, page operations, replay), Vitest (the camera of a slide, the reorder index of a drag, the dictionaries), Playwright (`e2e/presentation.spec.ts` and the scenarios of the modified specs in their files), a parity fixture `presentation.json`, a fluidity case, the desktop smoke (the gate runs with `--desktop`, the top bar changes).
- Docs: decision record `docs/decisions/NNNN-presentation-sequence.md` and its row (at apply).
