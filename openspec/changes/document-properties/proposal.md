# Proposal

## Why

The document already knows things about itself that the user cannot reach. The manifest of a
`.ttufx` file has carried an `author` and a `title` since the first version, and both are only ever
copied from a file to the next one: no screen of the editor shows them, nothing fills them, and a
saved document therefore never says who made it or what it is. A person who opens the archive, or
reads the title bar, learns nothing.

The document also has no place for the few sentences that a reader of the archive needs — what the
board is about, where it came from, what to look at first — and no place to put them without drawing
a shape on the board for a text that is not part of the diagram.

## What Changes

- A **Properties button** joins the File group of the top bar, immediately after Save, in the place
  the ordered list of the group already reserves for it (see `icon-toolbar`). It opens one **modal
  dialog**, named after the command, closed by Escape, by Cancel and by Apply, with the focus kept
  inside it while it is open.
- The dialog holds three fields, filled with the current values of the document:
  - **Title** and **Author**: single-line texts, written in the manifest fields that already exist;
  - **Description**: a **rich text** with the formatting of `rich-text` and the same toolbar row as
    the other text fields (bold, italic, underline, heading 1, 2, 3, bullet, link, alignments), stored
    as the same Markdown-inspired string, no font size, and no font or text colour sub-menu, which
    style a shape.
- **Apply** writes the three fields into the document; **Cancel** and **Escape** change nothing. A
  field left empty is **absent**, so the application never invents a title, an author or a
  description and an emptied field disappears from the file.
- **Not an undo step**: editing the properties is a setting of the document, like the switches of
  the top bar. It leaves the undo and redo stacks alone, and undo still reverts the last change to
  the shapes.
- The **window title** shows the title of the document when it has one, then the file name, then
  the name of the application. The page sets `document.title` in the web build and the desktop app
  goes through the `HostAdapter` and the preload, so the page still never learns a path. Without a
  title the window keeps the title it had.
- The **description travels in the file** as an optional `description` field of `document.json`,
  written only when it is set, so the format version stays 1 and an older file opens unchanged; it
  is also copied as plain text into the `README.md` of the archive, which is written for people. The
  description is drawn nowhere on the board and is not exported as a shape.
- The Properties command, its dialog, its fields and its buttons are written in French and in
  English like the rest of the interface; the values are content and are never translated.

## Capabilities

### New Capabilities

- `document-properties`: the Properties dialog — where its button sits, what the dialog shows and
  what Apply and Cancel do, the rule that a field is single-line or rich text, the window title that
  follows the document title, and the rule that editing the properties is not a step of the history.

### Modified Capabilities

- `document-file`: the title and the author reach the manifest from the dialog, the description is
  an optional field of `document.json` written only when set, it is copied into the README of the
  archive and read back unchanged, and a file without these properties opens without them.
- `icon-toolbar`: the File group holds New, Open, Save and Properties in that order; the keyboard
  path goes from Save to Properties and then to the language control, and the bar wraps at a
  narrower window because the group is one button wider.
- `rich-text`: the description of the document uses the stored format, the formatting commands and
  the formatting toolbar row of a text, without the font and text colour sub-menus.
- `undo-redo`: editing the title, the author and the description is not an undo step, and undo still
  reverts the last change to the shapes.
- `desktop-shell`: the window title follows the document title through a new function of the host
  adapter and the preload, with the file name as the fallback and the application name last; the
  shell ignores a title it cannot use.
- `i18n`: the Properties button, the dialog, its three fields and its two buttons follow the
  language of the interface, and the values of the fields do not.

## Impact

- Core: `crates/board-model` gains an optional `description` of the document written only when set;
  `crates/board-core` gains one input that writes the three properties without touching the history;
  `crates/board-wasm` exposes the properties of the document to the page and hands the description
  to the README of the codec; `crates/board-file` writes the description into `document.json` and
  into `README.md`.
- Page: a new dialog (`src/app/`), the shared formatting row extracted from
  `src/app/text/TextToolbar.tsx`, the Properties command in `src/app/topBar.ts` and
  `src/app/Toolbar.tsx`, the open state and the title of the page in `src/app/BoardPage.tsx`, the
  new gateway calls in `src/app/board/gateway.ts`, the two dictionaries, a new pictogram in
  `assets/pictos/` with its row in `assets/pictos/README.md`, and the styles of the dialog.
- Shell: `src/host/` gains one function of the `HostAdapter` (the web build sets `document.title`),
  and `electron/` gains the IPC channel, the handler and its validation, the preload function and
  the title composition of `electron/window.ts`, with its test.
- Tests: a new `e2e/document-properties.spec.ts`, additions to `e2e/document-file.spec.ts`,
  `e2e/rich-text.spec.ts`, `e2e/undo-redo.spec.ts`, `e2e/i18n.spec.ts` and
  `e2e/icon-toolbar.spec.ts`, a new `e2e-desktop/` scenario, and `cargo test` for the codec, the
  input and the properties of the document.
- No format bump, no new file, no parity fixture regeneration: the field is additive and optional,
  and no gesture of the board changes.
- No `window-lifecycle` yet: this change adds no "unsaved changes" mark. The day that capability
  lands, editing the properties is one more change to count.
