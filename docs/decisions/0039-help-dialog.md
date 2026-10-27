# 0039 — The Help dialog

- **Date**: 2026-10-27
- **Status**: Accepted pending the owner's review of the chosen values
- **Change**: `help-dialog` (issue #76, thirteenth change of the UI batch 2026-10-26)
- **Builds on** 0004 (licensing and assets), 0017 (the shell presses the page's keys), 0018 (the
  `HostAdapter`), 0027 (the official cards, the one exception to the asset rule), 0030 (the
  selection modifiers), 0031 (the keyboard of the page) and 0038 (the split top bar)

## Context

The editor has more than thirty commands, most of them a combination of keys or a modifier held
during a drag, and nothing in the application said which combination does what: the toolbar showed
pictograms and tooltips, the rest had to be discovered. The application also uses work that needs a
credit (the unFIX content and diagram conventions, four text fonts, an emoji set, two icon sets and
the project's own drawings) and no screen stated them or the version. The two documents that hold
what was missing — the specs of the board and the license rows of `assets/README.md` and
`assets/pictos/README.md` — are developer documents, not something a user of the desktop app reads.

Nothing of the board changes: the dialog is session state of the page, and the core, the document,
the `.ttufx` format and the parity fixtures are untouched.

## Decisions

1. **One native `<dialog>`, opened with `showModal()`.** `src/app/help/HelpDialog.tsx` renders the
   element always and follows the page's `open` state from a layout effect: `showModal()` when it
   opens, `close()` when it closes. The browser makes the rest of the page inert, contains the focus
   and handles Escape itself. The React state is cleared from the element's own `close` event only,
   so Escape, the close button and a programmatic close cannot disagree, and the tab resets to
   Shortcuts on every opening (`setTab('shortcuts')` before `showModal()`).
2. **The focus wraps explicitly.** Chromium leaves the modal for the body when Tab is pressed on the
   last focusable, which is the scrollable tab panel (an auto-focusable scroll container is in the
   sequence). A `keydown` handler on the element wraps Tab from the last control to the first and
   Shift and Tab from the first to the last, with the same list the browser uses. A hand-made
   overlay or a `tabindex="-1"` on the panel were rejected: the first writes a focus trap to keep
   right, the second takes the keyboard away from a long list that must scroll in a short window.
3. **Closing puts the focus back on the Help button.** The native restoration goes to whatever had
   the focus before, which is the body for the `?` key and for the menu. `BoardPage` holds
   `helpButtonRef` and focuses it once the dialog has closed, whatever opened it.
4. **The `?` key is page state, listened for in `BoardPage`.** It opens the dialog when
   `event.key === '?'` and none of these holds: the target is editable or inside an editable element,
   an edit session is open (`session !== null`), the laser pointer mode is on (that mode owns every
   key but Tab and Escape), a dialog is already open. It reads the character, so AZERTY works, and
   it sends nothing to the core: the key never becomes a document change. A state field on the
   gateway was rejected: the dialog is not a board session.
5. **The gateway is silent while a modal dialog is open.** `keydown`, `copy`, `cut` and `paste`
   return at once when `document.querySelector('dialog[open]')` matches. The element on screen is
   the element that silences the board, so no state has to be passed down or kept in sync; pointer
   input needs no guard, the native modal already makes the board inert.
6. **One table of shortcuts and one table of bindings it is checked against.**
   `src/app/help/shortcuts.ts` holds the seven groups and the 36 rows of the Shortcuts tab (an id, a
   dictionary key, the keys as tokens, and the command id when the page handles it).
   `src/app/board/key-bindings.ts` holds `KEY_BINDINGS` and `commandFor`, and **the gateway executes
   it**: the New/Open/Save/Save As branch and the accelerator guard are that call, so the table
   cannot drift from the handler. The two tables share one vocabulary of tokens and one
   platform-scoped alternative (redo takes Control and Y elsewhere only, the core also accepts it on
   macOS but the dialog does not document it there).
7. **The tokens are rendered by the dialog, not translated by the dictionaries.** `mod` is "Cmd" on
   macOS and "Ctrl" elsewhere; the physical Control of the lasso stays "Control" on every platform
   (it is not the accelerator key); Shift, Alt, Escape, Enter, Delete, Backspace, the four arrows and
   the two mouse gestures keep their names, and a letter is written upper case. The labels around
   the keys are dictionary keys in both languages.
8. **One table of credits, tested against the files that own the licenses.**
   `src/app/help/credits.ts` holds the seven credits (application, unFIX content and diagram
   conventions, the four fonts, Fluent Emoji, Lucide, Tabler Icons, the drawings of the project).
   The names, authors or sources, license identifiers and addresses are proper nouns and stay out of
   the dictionaries. `credits.test.ts` reads `package.json`, `assets/README.md` and
   `assets/pictos/README.md`, so a license change in the repository fails a test instead of shipping
   a wrong credit. A later change (`unfix-cards`) adds one row and the test follows it.
9. **The credits open outside through the `HostAdapter`.** A credit link is an `<a href>` whose
   `click` is prevented and handed to `host.openExternal` (the web host opens a browser tab, the
   shell opens the system browser after checking the scheme). The page stays on the editor with the
   dialog open and opens no application window.
10. **The version is the build constant.** `__APP_VERSION__`, defined by `vite.config.ts` from
    `package.json`, is shown once in the header shared by both tabs ("unFIX board Version 0.1.0").
    No `app.getVersion()` and no IPC: the page already knows the version it was built from.
11. **The Help command joins the Display list as a plain button.** `src/app/topBar.ts` gains a third
    kind of display command (`{ kind: 'button', id: 'help-button', label: 'toolbar.help', icon:
    'ui-help' }`), last in `DISPLAY_COMMANDS`, so the group, its wrap, its keyboard path and the
    palette below it follow from the list. The pictogram is `assets/pictos/ui-help.svg`, the Lucide
    `circle-help` glyph (ISC), with its row in `assets/pictos/README.md`.
12. **The shell adds a Help menu whose entry presses the `?` key.** The menu is last on every
    platform, holds one item (id `help`, label "Help"/"Aide") with `registerAccelerator: false` and
    no accelerator, and its click sends the command, which `keyFor('help')` turns into a keyDown of
    the character `?` in the focused window. The page's own listener opens the dialog, so the button,
    the key and the menu have one path and a second choice cannot open a second dialog. A new IPC
    channel was rejected: the preload exposes exactly the `HostAdapter`, and the menu's own pattern
    already exists.
13. **The bar's column gap goes from 12 to 8 pixels.** With the ninth button the two groups measure
    465 pixels together; with the 12-pixel gap they need 477 of the 476 available at a 500-pixel
    window and wrap by one pixel. The eight-pixel minimum keeps the one-row case without touching
    the 12-pixel page edges or the 32-pixel buttons.
14. **The Camera group has no fit row.** The editor has no command that frames the document after
    the starting board; adding one would be a new feature of the board in a documentation change.
    The group documents pan (the wheel) and zoom (Control and the wheel). The row joins the table
    the day a fit command exists.
15. **The other readings of the brief.** The accelerator is written as a word ("Cmd", not the ⌘
    glyph); redo shows `Shift+Cmd+Z` on macOS and `Shift+Ctrl+Z` and `Ctrl+Y` elsewhere; Delete is
    listed with Backspace; the version sits in the shared header; the `?` key does nothing in the
    laser pointer mode while the Help button and the menu still open the dialog; the Help button
    ends an open text like every other control of the page, and the `?` key never does (it does not
    open the dialog while a text is open).

## Tests this change edits, with the same intention

- `e2e/icon-toolbar.spec.ts`: "The Display group holds the language control and the seven switches
  in order" now expects the ninth button, `help-button`, last; "Every button has a name" counts
  12 + 25 instead of 11 + 25 and names the Help button; "The names follow the language" adds the
  Help button in both languages. The two new scenarios are "The Help button closes the Display
  group" and "The keyboard path reaches the Help button".
- `electron/menu-template.test.ts`: the top-level menus of the bar gain `Help` (and `Aide`), on
  every platform and in the French table.
- `src/app/topBar.test.ts`: the Display order gains `help-button`, and the pictogram test accepts the
  `button` kind beside the `language` one.
- `e2e/undo-redo.spec.ts` is run whole and not edited: the dialog adds no step.
- No parity fixture, no document, no `.ttufx` change.

## Rejected alternatives

- **A hand-made overlay** (`div role="dialog" aria-modal="true"`): a focus trap to write, to test and
  to keep right, for what the element already does.
- **A non-modal panel**: the brief asks for a modal, and a panel would leave the board's keys live.
- **A `modal` boolean on the gateway**: a second source of truth for what the DOM already knows, and
  it could go out of sync on an unmount.
- **A table read only by the dialog**, with the test comparing it to a second copy: a copy that
  documents nothing.
- **A Rust-side table compiled through WASM**: a core export for interface text, which the layering
  forbids in spirit.
- **An IPC channel for the dialog**: a host function the dialog is not, and a second path for a
  command that already has one.

## Consequences

- The bar grows by one 32-pixel button (36 with its gap) and is 1 pixel from wrapping at 500 pixels
  with the eight-pixel gap; the scenario fails loudly if a later command crosses the line, and the
  answer would be the bar's layout, never a weaker scenario.
- A native dialog restores the focus to the body for the `?` key and the menu; the explicit focus of
  the Help button covers both, and the two scenarios assert it.
- The gateway runs one DOM query per key and per clipboard event; negligible next to the WASM call
  it precedes, and it cannot go stale.
- The credits can drift from the assets only if both the table and the files change together; the
  test reads the files, so a license change alone fails.
- The 36 rows scroll inside the dialog; the 400-pixel scenario pins that the last row is reachable
  and that the tab list and the close button stay visible.
