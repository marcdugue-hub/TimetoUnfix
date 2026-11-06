# Design

## Context

See `proposal.md` for the why. What exists today, observed in the code and the specs:

- The starting document is built by `src/app/starter.ts` from the `base` row of the table (`STARTER_ID = 'base-0'`, `nextId: 1`) and framed once by `BoardGateway.startBoard` with the recorded `setCamera` input (decision 0021). Every window without a file goes through the same start effect of `src/app/BoardPage.tsx`: first launch, New (button, Cmd/Ctrl+N, File menu), the Dock click of macOS (the shell opens a window without a document, `desktop-shell`). The shell hands the page nothing but `initialFile()`.
- The language of a window is `storedLanguage ?? detectLanguage(host.locale())` (`src/app/board/gateway.ts`, and the initial state of `BoardPage.tsx`). The host locale comes from `navigator.language` in the web build and from `app.getLocale()` in the shell, which passes it to the preload as `--ttufx-locale=` and also uses it for the application menu (`menuLanguage(hostLocale, documentLanguage)` in `electron/labels.ts`, used by `electron/menu.ts`) and for the words of the native dialogs (`electron/main.ts`).
- The document records an optional `language` (`fr` or `en`), written only when the user chose one; a file without it, or with another value, reads as "no language" and followed the host (`document-file`).
- The row of the table: `baseStronglyAligned` is the only Base with a palette tile and has the same default size as `base` (416 by 400). Ids are `<kind>-<n>` from one counter (`crates/board-core/src/ids.rs`).

## Goals / Non-Goals

**Goals:**

- Both defaults hold on every path that opens a window without a file, and nowhere else.
- The language of a window is a function of its document alone; the host locale chooses nothing, anywhere.
- No change to the format, to the Rust crates, to the history or to the camera logic.

**Non-Goals:**

- No new language, no setting "use the system language", no first-run language chooser. The owner decided English.
- No inheritance of the language of the window that asked for New: a new document is English (brief).
- No migration of existing files: a file that never chose a language opens in English from now on, which is the intended visible change.
- The test hook keeps its empty start; `?e2e=1&starter=1` still opts into the production start.

## Decisions

**D1. The starting Base is the `baseStronglyAligned` row, not a copy of its numbers.** `starterDocument(size, kind)` builds `{ id: '<kind>-0', kind, x: 0, y: 0, w, h }` with `nextId: 1`; `BoardPage` reads the default size from the `baseStronglyAligned` row of `c.definitions`, as decision 0021 reads it from the `base` row. The identity is therefore `baseStronglyAligned-0`, and the next shape is numbered `…-1`, as after any first shape: that is what "id numbering unchanged" means, and a scenario pins it. Alternative: keep the id `base-0` with kind `baseStronglyAligned`. Rejected: ids are issued as `<kind>-<n>` everywhere and a mismatch would be the only exception. The size is 416 by 400 today for both rows; the spec says "the default size of that row" so that a later change of the row moves the start with it. Framing, `setCamera`, and "not an undo step" are untouched: only the kind and the id differ.

**D2. A new document records no language; absence reads as English.** Alternative: write `language: "en"` into every new document. Rejected: it changes the bytes of every file that never chose a language, makes "the user chose English" indistinguishable from "the user chose nothing", and would need the older files to be migrated; with absence = English the format version stays 1, older files read unchanged, a never-chosen document is saved exactly as before (`document-file`, "A document that never chose a language writes no field") and choosing English explicitly still writes `en`, as today. A file with an unknown value (`de`) reads as no language, hence as English.

**D3. One rule, written once per side.** Page: the language of a window is `'fr'` only if its document records `fr`, otherwise `'en'` (the `detectLanguage` call disappears from `gateway.ts` and `BoardPage.tsx`; the function is deleted if nothing else uses it). Shell: `menuLanguage(documentLanguage)` returns `fr` only for a document that records `fr`; `electron/main.ts` (words of the dialogs), `electron/menu.ts` (menu bar) and the Open Recent submenu all go through it, and the application with no window (macOS) passes `null`, hence English. The shell does not import from `src/` and the page does not import from `electron/` (layering tests), so the two small functions stay duplicated as today, each pinned by its own unit test.

**D4. The host locale plumbing is removed, not just ignored.** `HostAdapter.locale()`, the `locale` function the preload exposes, the `--ttufx-locale=` launch argument, `localeTag` and every `app.getLocale()` read are deleted. Alternative: keep them and stop reading them. Rejected: an unread `locale()` in the adapter is dead surface that the preload tests ("exposes exactly the functions of `HostAdapter`") and the isolation test must keep listing, and it invites the next change to use it again. Shell-dependent parts go through the HostAdapter as before: the only one that changes is this removal (web implementation `src/host/index.ts`, desktop wrapper `src/host/electron.ts`, preload `electron/preload.ts`). This is its own last group of tasks, after the behavior is green, so that the owner can drop it without touching the behavior; the Red test of that group is the layering/preload unit test that lists the functions. The e2e tests that pass Playwright's `locale` option keep passing it on purpose: they now prove that it changes nothing.

**D5. The scenarios that named the old defaults make their requirement change name.** `openspec validate` refuses a MODIFIED requirement that drops a scenario of the current spec, and several scenarios cannot be kept (for example "A French locale starts in French", "A file without a language follows the host locale", "A fresh window holds one Fully Integrated Base"). The six requirements concerned are therefore removed and added again under a new name, with a REMOVED entry that gives the reason and the new name. The describe titles of the existing tests that cite the old names are renamed in the same commit as the test that changes (the list is in the tasks). Requirements that only cite one of these names (the legend, behavior-settings and Properties requirements) are MODIFIED to cite the new one. The other scenarios whose setup used a French host to get French text keep their name and say instead that the user chooses Français (View menu or Properties dialog), so that their tests keep a stable name.

**D6. Tests choose their language; the machine does not.** Playwright tests that used `locale: 'fr-FR'` (or `--lang=fr` for the desktop suite) to get French now apply Français explicitly, through the Properties dialog in the web suite and the View menu (or a document that records `fr`) in the desktop suite, using a helper in `e2e/helpers/commands.ts` and `e2e-desktop/helpers/menu.ts` rather than a copy per file. A file that needs a French document seeds `language: 'fr'` in the document. These edits keep the intention of the test and the reason goes into the commit message. The desktop suite keeps launching with `--lang=en-US` by default and gains tests that launch with `--lang=fr` to prove that the host speaks to nothing.

**D7. Undo/redo impact: none new, three existing scenarios re-pinned.** No gesture is added. The starting Base is initial state: "Undo at start does nothing", "A deleted starting Base comes back by undo" and the id numbering scenario are re-run on the new kind, and the delete is checked for redo as well as undo (one step each way) because the e2e rule asks for undo and redo coverage of every gesture touching the document. Changing the language remains outside the history (unchanged).

**D8. The Dock click, New and the first launch share one path.** The shell opens a window with no document in all three cases and the page decides what it shows, so no shell code changes for the starting Base; the desktop tests prove the three entries (launch, New menu item, macOS activate) show one Strongly Aligned Base. Only the language words of the shell change (D3).

**D9. Parity fixtures are not regenerated.** They replay recorded inputs on a seeded document; none starts from the starting Base (the hook gives an empty start). The replay specs are run to confirm; a diff would be a bug, not a fixture to refresh.

## Risks / Trade-offs

- [Users on a French system now get an English window and an English menu until they choose Français] -> intended by the owner; the choice is in the View menu and the Properties dialog and is remembered by the file. Recorded in the decision record.
- [A file of a French user that never chose a language opens in English] -> same decision; one click to switch, and the next save writes the choice.
- [Removing `locale()` touches the preload contract and several desktop tests] -> isolated in the last group of tasks, behavior green before it, drop-able on its own.
- [Renamed requirements break the citations of the specs and the describe titles of the tests] -> the delta updates the citations (`openspec validate` passes) and the tasks list every title to rename; `grep` for the old names must come back empty outside `openspec/changes/archive/` and the decision records.
- [The menu with no window used to follow the host and now says English even for a French user who closed their last window] -> accepted by the brief ("with no window open (macOS) it is English").
- [`baseStronglyAligned` gets its own default size later, and the starter follows] -> intended (D1); the spec says "default size of that row".
