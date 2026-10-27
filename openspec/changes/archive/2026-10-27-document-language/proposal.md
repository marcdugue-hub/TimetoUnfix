# Proposal

## Why

The interface language of a window comes from the locale the host reports, and nothing remembers it.
A French user who makes a board for an English colleague leaves no trace of the language they built
it in: the colleague opens the file, gets an English interface, and the two read the same diagram
through two different vocabularies of commands. The language of the work is a property of the
document, not of the machine that happens to open it.

The document is also the only thing a file carries: today the switches, the shadows, the grid, the
groups and the properties all travel in `document.json`, and the language is the one setting of the
window that does not.

## What Changes

- The document gains an **optional `language` field** of `document.json`, holding `"fr"` or `"en"`.
  Absent means what happens today: the window takes the locale reported by the host. The field is
  written only when the user chose a language, so a document that never had one is written exactly
  as before and the format version stays 1.
- The **language control of the Display group** changes the language of the document and of the
  interface at once, and nothing else: no shape moves, no selection, armed tool, camera or open text
  changes, and the choice is **not an undo step** and leaves the redo stack alone.
- A **new or blank document** starts with the host locale and records no language. **Opening a
  file** applies the language of its document to the interface of the new window; two windows can
  therefore show two languages at the same time, and each window keeps its own.
- The **application menu of the desktop app** follows the language of the document of the focused
  window instead of the locale of the host. The preload tells the main process the language of its
  window, and the menu is rebuilt when the focused window changes or when the document of the
  focused window changes its language. A window whose document records no language keeps the menu
  of the host. The two small label tables of `electron/` stay where decision 0018 put them.
- The **unFIX terms stay in English** in both languages, as `i18n` already says
  (`unfix/10-sources-et-limites.md`).
- The **test hook and the Playwright `locale` option keep working**: the host locale is still the
  default of a document that records no language, so a test that opens the editor in `fr-CA` gets
  French without touching the language control.
- A `language` value that is neither `"fr"` nor `"en"` reads as no language: the file is not
  refused, the window uses the host locale, and the next save writes no field.

## Capabilities

### New Capabilities

None. The language of the document is a fact of the interface and of the file, and both capabilities
already exist.

### Modified Capabilities

- `i18n`: the language of a window is the language of its document when it has one, and the host
  locale otherwise; a new document follows the host locale; switching the language with the control
  writes it into the document; opening a file applies its language to the new window and leaves the
  window that asked as it is; the document holds the language as an identifier and still no
  interface text.
- `document-file`: the optional `language` field of `document.json` — when it is written, how it is
  read back, how an older file and an unknown value read, and that two saves of the same document
  stay byte for byte identical whatever the language of the window that saves it.
- `desktop-shell`: the application menu follows the language of the document of the focused window,
  rebuilt when the focused window changes or its document changes its language, with the host
  locale as the fallback and the same validation of the call as the other functions of the preload.
- `undo-redo`: changing the language of the document is not an undo step and does not clear the
  redo stack.
- `icon-toolbar`: one sentence and one scenario of the language control say that a change of
  language keeps the shapes and the settings of the document as they were and records the chosen
  language, instead of leaving the document untouched.

## Impact

- Core: `crates/board-model` gains the optional field of the document; `crates/board-core` gains one
  input that writes it without touching the history and normalizes a value it does not know when a
  document is opened or seeded; `crates/board-wasm` exposes the language of the document to the
  page.
- Page: `src/app/board/gateway.ts` reads the language back and publishes it, `src/app/BoardPage.tsx`
  takes the interface language from that state, and `src/i18n/` gains the predicate that narrows a
  value to the two languages.
- Shell: `src/host/` gains one function of the `HostAdapter` (the web build does nothing with it),
  and `electron/` gains the IPC channel, its parser and its handler, the language of the window
  record, the pure choice of the menu language and the rebuild of the menu on a focus change.
- Tests: `cargo test` for the field, its normalization and the input; new scenarios in
  `e2e/i18n.spec.ts`, `e2e/document-file.spec.ts`, `e2e/undo-redo.spec.ts` and
  `e2e/icon-toolbar.spec.ts`; `electron/labels.test.ts`, `electron/ipc.test.ts` and
  `electron/registry.test.ts`; the desktop scenarios in `e2e-desktop/locale.spec.ts`.
- No format bump, no new file, no new interface text and no parity fixture regeneration: the
  dictionaries already hold every word of the language control and of the menu, and no gesture of
  the board changes.
