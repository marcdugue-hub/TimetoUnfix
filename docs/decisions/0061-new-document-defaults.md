# 0061 — Two defaults of a new document: a Strongly Aligned Base, and English

- **Date**: 2026-11-06
- **Status**: Accepted (owner's brief of issue #130, decisions of 2026-11-04)
- **Change**: `new-document-defaults` (issue #130)
- **Builds on** 0021 (the starting board), 0041 and 0042 (the language of the document, not an undo
  step) and 0059 (the language chosen in the View menu and in Properties)
- **Supersedes in part** 0021: the starting Base is a Strongly Aligned Base, not a Fully Integrated
  one; the framing, the `setCamera` input, "not an undo step" and the empty start of the test hook
  are unchanged

## Context

A window opened without a file started on one Fully Integrated Base and took the language of the
operating system. The owner's workshops start from the Strongly Aligned Base, and a document should
speak the language it records, not the language of the machine that happens to open it.

## Decisions

1. **The starting Base is the `baseStronglyAligned` row.** `starterDocument(size, kind)` builds
   `{ id: '<kind>-0', kind, x: 0, y: 0, w, h }` with `nextId: 1`, and `BoardPage` reads the default
   size from the `baseStronglyAligned` row of the definitions, so a later change of that row moves
   the start with it. The identity is `baseStronglyAligned-0` and the next shape is `-1`, as after
   any first shape: ids are `<kind>-<n>` everywhere, and a `base-0` of another kind would be the
   only exception.
2. **No language is written into a new document; the absence reads as English.** The alternative,
   writing `language: "en"` into every new document, would change the bytes of every file that never
   chose, make "chose English" indistinguishable from "chose nothing", and need a migration. With
   absence = English the format version stays 1, older files read unchanged, and choosing English
   explicitly still writes `en`. A file with an unknown value reads as no language, so as English.
3. **One rule, written once per side.** Page: the language of a window is `fr` if its document
   records `fr`, English otherwise (`DEFAULT_LANGUAGE`, `detectLanguage` deleted). Shell:
   `menuLanguage(documentLanguage)` returns `fr` only for a document that records `fr`; the
   application menu, the Open Recent submenu and the native dialogs all go through it, and the
   application with no window (macOS) passes `null`, so it is English. The two functions stay
   duplicated (`electron/` and `src/` import nothing from each other), each pinned by its own test.
4. **The host locale is removed, not ignored.** `HostAdapter.locale()`, the `locale` the preload
   exposes, the `--ttufx-locale=` argument, `localeTag`, `labelsFor`, `languageFor` and every
   `app.getLocale()` read for words are deleted: an unread `locale()` is dead surface that the
   preload and isolation tests would keep listing, and it invites the next change to use it again.
5. **Tests choose their language.** A test that used Playwright's `locale` (or `--lang=fr`) to get
   French now chooses Francais through the Properties dialog (`openEditorInFrench`, `chooseLanguage`)
   or the View menu (`chooseMenuLanguage`), or seeds a document that records `fr`. The Playwright
   `locale` options stay on purpose: they now prove that the locale changes nothing.
6. **Renamed requirements.** A delta cannot drop a scenario, so the requirements whose scenarios
   described the old defaults were removed and added again under new names: `starter-board` "A window
   opened without a file starts on one Strongly Aligned Base", `i18n` "The interface speaks English
   unless the document records French" and "The dialogs of the shell speak the language of the window,
   English by default", `legend` "The legend is named in the language of the document, English by
   default", `document-properties` "The Properties dialog sets the language of a document that starts
   in English", `desktop-shell` "The menu follows the language of the document of the focused window,
   English by default".

## Consequences

- A user on a French system gets an English window and an English menu until they choose Francais
  (View menu or Properties); the choice is remembered by the file. A file of a French user that never
  chose a language opens in English from now on. Both are the owner's intent.
- The menu with no window (macOS) is English even for a user who just closed a French document.
- No change to the Rust crates, the `.ttufx` format, the history, the camera logic or the parity
  fixtures.
