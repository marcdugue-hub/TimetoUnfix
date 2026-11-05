# Proposal

## Why

Two defaults of a new document were chosen for the first version and the owner wants them changed (issue #130, decisions of 2026-11-04). A window opened without a file starts on a Fully Integrated Base, while the Strongly Aligned Base is the one the owner's workshops start from. And a new document takes the language of the operating system, so a French system gives a French interface to a document that records nothing: the owner wants every new document in English, and the language to be a property of the document only (it is already written in the file, see `document-file`), not of the machine that happens to open it.

## What Changes

- **Starting Base**: a window opened without a file (application launch, New, Cmd/Ctrl+N, a click on the Dock icon with no window, the web build) starts on one **Strongly Aligned Base** (`baseStronglyAligned`, long-dash outline) instead of the Fully Integrated one, placed and framed exactly as `starter-board` says today (centred, 100 % when it fits, 32-unit margin, camera set once through the recorded `setCamera` input, not an undo step, identity numbering undisturbed). It takes the default size of its own row of the table of definitions. Opening a file never adds it. The test hook (`?e2e=1`) keeps its empty start.
- **Default language: English**. A new or blank document starts in English whatever the system language; the locale of the host no longer picks the language of a window anywhere (page, application menu, dialogs and messages of the shell). A saved file keeps its language; a file that records none is read as English. The document still records no language until the user chooses one, so the file format, its bytes for a document that never chose and the format version 1 do not change. The menu bar follows the document of the front window as today; with no window open (macOS) it is English.
- **Requirements renamed** (a delta cannot drop a scenario, so the requirements whose scenarios described the old defaults are removed and added again under a new name): `starter-board` "A window opened without a file starts on one Base", `i18n` "The interface speaks French or English" and "The dialogs of the shell speak the language of the window", `legend` "The legend is named in the language of the document", `document-properties` "The Properties dialog sets the language of the document", `desktop-shell` "The menu follows the language of the document of the focused window". Every citation of these names in other requirements is updated in the same delta.
- **Tests that relied on the host locale to get French** (Playwright `locale`, `detectLanguage(host.locale())`, `--lang=fr` of the desktop suite) now set the language of the document explicitly; new tests prove that a French host gets an English document.
- No new user gesture, no new control, no new dictionary key.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `starter-board`: the starting Base is a Strongly Aligned Base (renamed requirement); the starting Base leaves the numbering of identities undisturbed (new scenario).
- `i18n`: English is the default language and the host locale chooses nothing (renamed requirements for the interface and for the dialogs of the shell); the Open Recent menu, the names of Save As, Import image and Export, and the legend and behavior-settings citations follow.
- `document-file`: New opens a window on the Strongly Aligned starting board that speaks English; a file without a language is read as English; saves stay repeatable whatever the host locale.
- `desktop-shell`: the menu and the native dialogs follow the document and are English without a language or without a window (renamed requirement); New, the Dock click and the starting window show the Strongly Aligned Base; the French entries of the menus are checked after choosing Français; the Language submenu checks English for a document without a language.
- `document-properties`: the Language selector shows English for a window without a language.
- `legend`: a document without a language gets an English legend whatever the host locale (renamed requirement).
- `desktop-packaging`: the French card scenario sets the language of the document instead of the locale of the host.

## Impact

- Page: `src/app/starter.ts` and `src/app/BoardPage.tsx` (the row and the identity of the starting Base), `src/app/board/gateway.ts` and `BoardPage.tsx` (the language of a window), `src/host/` (`locale()` removed from the adapter and from the preload, last group of tasks).
- Shell: `electron/labels.ts`, `electron/menu.ts`, `electron/main.ts`, `electron/preload.ts` (the host locale argument disappears).
- Specs and tests: the five Playwright files that use `locale`, `e2e-desktop/` (locale, view menu, dialogs, recent files, macOS lifecycle, new window), `e2e-packaged/`. No change to the Rust crates, to the `.ttufx` format or to the parity fixtures.
- Docs: a decision record `docs/decisions/0061-new-document-defaults.md` and its row in the index (written at apply); the `Purpose` line of `starter-board` (still says "Fully Integrated Base") is edited at archive.
- Touchy (new window, Dock click, desktop): the gate runs with `--desktop`.
