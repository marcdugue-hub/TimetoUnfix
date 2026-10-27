# 0041 — The language of the document

- **Date**: 2026-10-27
- **Status**: Accepted pending the owner's review of the chosen values
- **Change**: `document-language` (issue #78, sixteenth change of the UI batch 2026-10-26)
- **Builds on** 0012 (the `.ttufx` file and `document.json`), 0018 (the desktop host, the preload and
  the application menu), 0040 (the optional fields of the document and `HostAdapter.setDocumentTitle`)

## Context

The interface language of a window came from the locale the host reports and nothing remembered it:
a board built in French opened in English for a colleague, and the interface was a fact of the
machine rather than of the work. The brief turns the language into a property of the document, so
that it travels with the file and so that the application menu of the desktop app follows it.

## Decisions

1. **The language is an optional field of the document, read leniently by the core.** `Document`
   gains `language: Option<String>` after `description`, with
   `#[serde(default, skip_serializing_if = "Option::is_none")]`. The model holds the string and does
   not interpret it, as it holds `KindId`, `Avatar::face` and `Shape::font`: a Rust enum would refuse
   a whole `document.json` that holds `"de"`, and `document-file` reserves a refusal for a format
   version, an unknown kind and a broken asset. The two codes are a rule, and rules live in
   `board-core`.
2. **One helper in the core decides what a known language is.** `known_language(value)` accepts
   exactly `"en"` and `"fr"`, with no trimming and no case folding: the application writes the codes
   itself and a hand-edited file is read as written. `normalize_language(document)` applies it at
   `seed` and at `open`, so the invariant "the document records `fr`, `en` or nothing" holds wherever
   the core is read; an unknown value opens without an error, the interface falls back to the host
   locale, and the next save writes no field. Keeping an unknown code while the interface ignored it
   would make the file claim a language the application does not honour.
3. **One input writes the language and pushes nothing.** `Input::SetDocumentLanguage { language, t }`
   accepts the two codes only; any other value leaves the document as it is and still records
   nothing. It writes `doc.language = Some(code)`, returns the delta as it is, pushes no history
   entry, clears no redo stack and ends no text: the contract of the switches
   (`undo-redo`, "Selection, camera and settings are not undo steps"). Choosing the language the
   document already records writes the same value and changes nothing else. There is no input that
   clears the field: the menu offers the two languages.
4. **The gateway resolves the language of the window and publishes it.** `Board::language()` (WASM)
   returns `document().language`, like `copy_text` returns a plain value: no new core state and no
   copy of the document in the page. `BoardGateway` keeps `storedLanguage` (what the document
   records, or `null`) and `language` (the stored one, else `detectLanguage(host.locale())`). It
   reads both after a seed, after an open and after the input of `setLanguage`, and gives the host
   the **stored** language, not the resolved one: a window whose document records none must tell the
   shell "none", because the shell's fallback is the host locale too. `UiState` gains `language`, so
   a seed, an open and a change all reach `BoardPage` through the subscription it already has. The
   page keeps its initial state from the host locale because it renders before the board loads.
5. **One function of the host adapter; the web build does nothing with it.**
   `HostAdapter.setDocumentLanguage(language | null)`: the web implementation is empty (a browser
   has no application menu, and `BoardPage` already sets the `lang` attribute); the desktop preload
   sends `ttufx:set-document-language`, whose parser accepts `null` or one of the two codes and
   ignores anything else, and whose handler stores the value in the record of the window and asks the
   shell to rebuild the menu. A value the shell refuses changes nothing, as every IPC call is
   checked. The language reaches the shell at the same three moments as the title: after a seed,
   after an open, after the control.
6. **The menu language is a pure function of the focused window.** Electron holds one application
   menu per process, so the closest true statement is the brief's: the menu of the window the user is
   looking at. `electron/labels.ts` (which imports no Electron) gains `MenuLanguage`, `languageFor`
   (the page's rule, extracted) and `menuLanguage(hostLocale, documentLanguage)`; `labelsFor` keeps
   its signature and delegates. `electron/registry.ts` remembers the language in the same record as
   the title; `electron/menu.ts` keeps the registry and the host locale in module state
   (`installMenu(windows)`) and `refreshMenu()` reads `BrowserWindow.getFocusedWindow()` with
   `getAllWindows()[0]` as the fallback, computes the language and installs `menuTemplate`. It
   remembers the language it installed and returns early when it is the same, so a focus change
   between two windows of one language rebuilds nothing. `electron/main.ts` calls
   `installMenu(windows)` at ready and `app.on('browser-window-focus', () => refreshMenu())`; the
   language handler calls `refreshMenu()` too, so a change in the focused window is immediate.
7. **The two label tables stay in `electron/`.** Decision 0018 put them there: the shell never
   imports `src/` (`src/layering.test.ts`), and the page never sees a menu label. The rule that picks
   a table is repeated, as the two codes are in the preload's parser.
8. **No new word, command, dialog, window, pictogram or style.** The language control, its menu and
   the menu of the shell already name everything in both languages; the unFIX terms stay in English
   in both (rule of `i18n`, `unfix/10-sources-et-limites.md`); the dictionaries are untouched.
9. **No format bump, no migration and no parity fixture.** The field is additive and optional, written
   only when the user chose a language, and it comes after `description`: a document that never chose
   one is byte for byte the document of before this change, and the format version stays 1. The
   README of the archive is untouched. No gesture of the board changes, so no fixture is regenerated;
   the new input appears in the event log only when the control is used, which no fixture does. No
   dirty mark: `window-lifecycle` has not landed; the day it does, choosing a language is one more
   change to count.

## Tests this change edits, with the same intention

- `e2e/i18n.spec.ts`: "A French locale starts in French" and "Any other locale starts in English"
  also assert that the document records no language; "Switching leaves the session as it is" compares
  the shapes and the settings and asserts the recorded `fr` instead of comparing the whole document
  (the language is now part of it); the three other scenarios that compared the whole document after
  a switch ("Switching while editing keeps the edit", the two "Switching the language keeps a palette
  open") compare it without the language and assert the recorded code, through the new
  `withoutLanguage` helper of `e2e/helpers/editor.ts`. The same intention: the change of language
  leaves everything but the language as it was, and now records the language.
- `e2e/icon-toolbar.spec.ts`: "Switching the language leaves the session as it is" states the same
  modified `THEN` (shapes and settings unchanged, language recorded).
- `e2e/undo-redo.spec.ts`: "Switching the language is skipped" asserts the recorded language, and the
  new "Switching the language keeps the redo stack" pins the redo a change of language must not clear.
- `e2e/document-file.spec.ts`: "The language does not change the file" is restated for a document
  that records no language, saved from a French window and from an English one: the file records the
  language of the document, not the language of the window that wrote it.
- `e2e-desktop/locale.spec.ts`: the requirement's name changes, its two scenarios are carried over
  by name with the assertion that their document records no language, and the four new scenarios are
  added. The focus of the window an assertion is about is taken explicitly (`app.focus({ steal: true })`,
  then `show()` and `focus()`), because the menu of a window that does not have the focus is not the
  one the user sees.
- No parity fixture, no document setting, no format bump: the field is additive and optional.

## Rejected alternatives

- **The language in `Settings` beside the seven switches**: `Settings` is a bundle of booleans whose
  serde defaults are the point; the language has no boolean default, only a fallback that the window
  resolves. A sibling field keeps the switch bundle and the order of the fields of `document.json`
  stable.
- **A Rust enum for the two codes**: `serde` would refuse a whole `document.json` holding `"de"`, and
  `document-file` reserves a refusal for a format version, an unknown kind and a broken asset.
- **Keeping an unknown code in the document while the interface ignores it**: the file would claim a
  language the application does not honour, and a round trip would keep a value nobody can see.
- **A language per window kept in React state only**: the window where a file is opened would not
  learn the language of the opened document without a second callback, and the rule would live in two
  places.
- **Sending the resolved language to the shell**: the shell would be told a language the document does
  not hold, and a window that never chose one would stop following the locale of the host.
- **One `setDocumentMeta({ title, language })`**: the title and the language come from two changes
  with two consumers and two failure modes, and renaming `setDocumentTitle` would break what
  `desktop-shell` and the desktop smoke already describe.
- **An "automatic" entry in the language menu, or a command that clears the field**: the brief's
  fallback is the host locale, and the two languages are the only choices.

## Consequences

- The format gains one optional field; a reverting merge leaves files that still open (serde skips
  the unknown field) and windows that follow the host locale again.
- A file written by a future version with `"language": "de"` loses that value at the next save; it
  cannot be honoured today, and the document still opens without an error.
- A window opened for a file shows the host menu for the moment between its creation and the first
  `setDocumentLanguage` of its page, exactly as its title names the file until the page gives the
  document title. A change of language in a window that does not have the focus is applied when the
  focus reaches it.
- Rebuilding the menu on a focus change is a data operation, but it depends on the window server
  giving the window the focus: the desktop scenarios take the focus explicitly and say so.
