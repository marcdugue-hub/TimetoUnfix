# Design

## Context

See `proposal.md` for the motivation and `specs/` for the requirements. The state this change builds
on:

- **The language today.** `src/i18n/index.ts` holds the two dictionaries, the list of the languages
  and `detectLanguage(locale)` (French for `fr` and `fr-*`, English otherwise). `BoardPage`
  (`src/app/BoardPage.tsx`) keeps the language in React state, initialized from
  `detectLanguage(host.locale())`, passes it to `translate` and to every toolbar, and sets
  `document.documentElement.lang` from it. `Toolbar` (`src/app/Toolbar.tsx`) shows the language
  control in the Display group and calls `onLanguage(code)`; nothing else in the page holds a
  language, and nothing writes it anywhere.
- **The host.** `HostAdapter` (`src/host/index.ts`) gives the shell's whole surface: files, windows,
  `locale()`, `openExternal` and `setDocumentTitle` (`document-properties`, design D6). The web
  implementation reads `navigator.language`; the desktop one goes through the preload, which
  receives the host locale as the launch argument `--ttufx-locale=` (`electron/main.ts`,
  `electron/preload.ts`).
- **The desktop menu.** `electron/menu.ts` installs the application menu once, at ready, from
  `labelsFor(app.getLocale())`; the two label tables live in `electron/labels.ts` (decision 0018) and
  the template is the pure `menuTemplate` (`electron/menu-template.ts`, with its test). The shell
  remembers the title of a window's document and its file in `electron/registry.ts`
  (`titleOf`/`setTitle`, `fileNameOf`, `pathOf`), and names its windows in `electron/main.ts`
  (`nameWindow`, `titleFor`).
- **The document and its inputs.** `board_model::Document` (`crates/board-model/src/lib.rs`) holds
  the shapes, `settings` (the seven booleans), `next_id`, `assets`, `groups`, the optional
  `description` and the skipped `meta`; every optional field is written only when it is set, so the
  format version stays 1 (`document-file`). `board_core::Editor` receives one `Input` per action
  (`crates/board-core/src/input.rs`) and answers a `Delta`; a setting mutates the document and
  pushes no history entry (`Input::SetGrid`, `SetGuides`, `SetDocumentProperties`).
  `crates/board-wasm` exposes `document()`, `properties()`, `history()` and the file calls to the
  page; `BoardGateway` (`src/app/board/gateway.ts`) is the only module that imports values from
  `src/core-pkg`, relays the inputs and publishes a `UiState` that the page subscribes to.
- **The tests.** `e2e/i18n.spec.ts` opens the editor under a Playwright `locale` and switches the
  language with the language control; `e2e/document-file.spec.ts` builds and reads `.ttufx` archives
  with `e2e/helpers/files.ts`; `e2e/undo-redo.spec.ts` holds the non-steps; `e2e-desktop/locale.spec.ts`
  reads the application menu of the launched app with `e2e-desktop/helpers/menu.ts`.

## Goals / Non-Goals

**Goals:**

- The language of the interface becomes a fact of the document: one optional field, one input, one
  getter, one function of the host adapter, and the same two codes everywhere.
- One place in the page decides the language of a window — the gateway — so that a start, an opened
  file and a change with the control all follow the same rule.
- The desktop menu follows the same fact as the page, rebuilt on the two events that can change it
  (the focused window, the language of its document), with the host locale as the only fallback.
- Nothing invented and nothing re-versioned: no field until the user chooses a language, no change
  for an older file, format version 1, no new interface text.

**Non-Goals:**

- No language per shape, per group or per text; no detection of the language from what the user
  types; no translation of the content.
- No "automatic" entry in the language menu and no command that clears the language: the brief's
  default is the host locale for a document that records none, and the two languages are the only
  choices.
- No new interface word, pictogram, style, dialog, command or window; no change to the unFIX terms
  rule, which `i18n` already states.
- No "unsaved changes" mark (that is `window-lifecycle`, which has not landed), no change to the
  format version, no parity fixture regeneration.
- No locale of the page in the file and no path anywhere: the page sends one of two codes or
  nothing.

## Decisions

### D1: The language is an optional field of the document, read leniently by the core

`Document` gains one field, after `description`:

```rust
/// The language of the interface of the document (spec `i18n` and `document-file`). One of the
/// two codes `fr` and `en`; absent means that the window follows the locale of the host, so a
/// document that never chose one is written exactly as before (format version 1).
#[serde(default, skip_serializing_if = "Option::is_none")]
pub language: Option<String>,
```

- **Why a string in the model.** `board-model` is data and nothing else: the two codes are a rule,
  and rules live in `board-core` (foundations, design D1). The model follows the habit of
  `KindId(String)`, `Avatar::face` and `Shape::font`, which the page reads without the model knowing
  what they mean. A Rust enum would make `serde` refuse a whole `document.json` that holds `"de"`,
  and `document-file` reserves a refusal for a format version, an unknown kind and a broken asset.
- **The core owns the values.** One helper next to the input arm decides what a known language is
  (`"en"` or `"fr"`, exactly: no trimming, no case folding, since the application writes the codes
  itself and a file edited by hand must be read as written): it is used by the input (D2) and by the
  normalization at open and at seed.
- **Normalization at the boundary.** `Editor::seed` and `Editor::open` drop a stored `language` that
  is not one of the two codes, exactly as opening recomputes the parents (`document-file`,
  "The parents of an opened document are recomputed"). The invariant is therefore "the document
  records `fr`, `en` or nothing" wherever the core is read, the interface falls back to the host
  locale, the file is not refused, and the next save writes no field. Alternative rejected: keeping
  an unknown code in the document while the interface ignores it — the file would keep claiming a
  language the application does not honour, and a round trip would preserve a value nobody can see.
- **Only when chosen.** A new or blank document has `None` (the starter board, the test hook and a
  fresh `Document::default()`), so drawing shapes in a French window and in an English window still
  writes two identical documents (`i18n`, "The document holds no interface text").

Alternative rejected: putting the language in `Settings` beside the seven switches. `Settings` is a
bundle of booleans whose serde defaults are the point ("a setting that is on by default and missing
reads as on"), and the language has no boolean default: it has a fallback that only the window can
resolve. A sibling field keeps the switch bundle and the order of the fields of `document.json`
stable.

### D2: One input writes the language and pushes nothing

`Input::SetDocumentLanguage { language: String, t: f64 }`, handled beside `SetDocumentProperties` in
`crates/board-core/src/editor.rs`:

- it accepts the two codes only; any other value leaves the document as it is and still records
  nothing, so a page that sent a wrong code could not corrupt a document;
- it writes `doc.language = Some(code)`, returns the delta of the session as it is, pushes no
  history entry, clears no redo stack and ends no text — the same contract as the switches
  (`undo-redo`, "Selection, camera and settings are not undo steps");
- choosing the language the document already records writes the same value and changes nothing else;
  it is still one input and still no step.

The page sends the code from the language control, one gesture and one input. There is no input that
clears the field: the menu offers the two languages, and the brief asks for no automatic entry (D6).

### D3: The gateway resolves the language of the window and publishes it

`crates/board-wasm` gains one getter, `pub fn language(&self) -> Option<String>`, which returns
`self.editor.document().language.clone()`, like `copy_text` and `link_address` return plain values.
No new core state and no copy of the document in the page.

`src/i18n/index.ts` gains the predicate that narrows a raw value to the two languages, with a Vitest
test:

```ts
/** The two codes a document records; anything else is not a language (spec `document-file`). */
export function isLanguage(value: unknown): value is Language {
	return value === 'en' || value === 'fr'
}
```

`BoardGateway` gains two fields and two methods:

```ts
/** The language the document records, or `null` when it records none (spec `i18n`, design D3). */
private storedLanguage: Language | null = null
/** The language of the window: the document's, else the host locale. Never `null`. */
private language: Language

/** The language of the window, published in the `UiState` (spec `i18n`). */
language: Language                      // the `UiState` field

/** The language control: one input, then a read of what the document holds (spec `i18n`). */
setLanguage(language: Language): void
```

- The constructor sets `this.language = detectLanguage(host.locale())`, so the first paint of a page,
  before the board is loaded, is in the host language as it is today.
- `readLanguage()` is called by `seed()`, by `openInitial()` (and therefore by the open path of
  `accept`, the starting board and the test hook) and after the input of `setLanguage`. It reads
  `board.language()`, narrows it with `isLanguage`, sets `storedLanguage` and `language`, and gives
  the host the **stored** language (`host.setDocumentLanguage(storedLanguage)`), not the resolved
  one: a window whose document records none must tell the shell "none", because the shell's fallback
  is the locale of the host (D5), and the page's detection is not the shell's to learn.
- `publish()` adds `language: this.language` to the `UiState`, so a seed, an open and a change all
  reach the page through the subscription it already has. `BoardPage` keeps its initial state from
  the host locale (the page renders before the board loads), follows `s.language` in its
  subscription, and `onLanguage` calls `gateway.setLanguage(code)`. `document.documentElement.lang`
  keeps following the state.

Alternative rejected: keeping the language in React state only. The window where a file is opened
would not learn the language of the opened document without a second callback from the gateway, and
the rule would then live in two places.

### D4: One function of the host adapter; the web build does nothing with it

`HostAdapter` gains one function, which both implementations provide:

```ts
/**
 * The language that the document of this window records, or `null` when it records none (spec
 * `desktop-shell`, "The menu follows the language of the document of the focused window"). The
 * shell falls back to the locale of the host; the page sends no label and no path.
 */
setDocumentLanguage(language: Language | null): void
```

- **Web**: nothing. A browser has no application menu, and the `lang` attribute of the page is
  already set by `BoardPage`; an empty implementation keeps the two hosts interchangeable and keeps
  every branch per host out of the gateway.
- **Desktop**: the preload exposes the function as `window.ttufx.setDocumentLanguage`, `electron/ipc.ts`
  gains the channel `ttufx:set-document-language` and the parser, the handler stores the value in the
  record of the window and asks the shell to rebuild the menu:

  ```ts
  /** `null` for a document without a language, a code, or `undefined` for a value to ignore. */
  export function parseLanguage(value: unknown): 'en' | 'fr' | null | undefined {
  	if (value === null) return null
  	return value === 'en' || value === 'fr' ? value : undefined
  }
  ```

  `electron/preload.ts` repeats the channel name (its list is compared with `ipc.ts` by
  `ipc.test.ts`), `src/host/electron.ts` repeats the function in `TtufxApi`, and `electron/handlers.ts`
  ignores a refused value, the sender check being the one of `handle` already.
- The language is given to the host at the same three moments as the title: after a seed, after an
  open, and after a change with the control (`readLanguage`, D3).

Alternative rejected: one `setDocumentMeta({ title, language })` instead of two functions. The title
and the language come from two changes with two consumers (the title bar and the menu) and two
failure modes; merging them would rename a function that `desktop-shell` and the desktop smoke
already describe, and a window records them independently.

### D5: The menu language is a pure function of the focused window, and the menu is rebuilt

Electron holds one application menu per process (`Menu.setApplicationMenu`), so the menu cannot be
per window: the closest true statement is the one the brief asks — the menu of the window the user
is looking at.

- `electron/labels.ts` (which imports no Electron) gains the type, the extracted detection and the
  decision, with its Vitest test:

  ```ts
  export type MenuLanguage = 'en' | 'fr'
  /** The rule of the page (`i18n`): French for `fr` and `fr-*`, English otherwise. */
  export function languageFor(locale: string): MenuLanguage
  /** The language of the menu: the document's when it records one, else the host's. */
  export function menuLanguage(hostLocale: string, documentLanguage: string | null | undefined): MenuLanguage
  ```

  `labelsFor(locale)` keeps its signature and delegates to `languageFor`, so the two existing desktop
  scenarios and `labels.test.ts` stay as they are.
- `electron/registry.ts` gains `languageOf(window): 'en' | 'fr' | undefined` and
  `setLanguage(window, language: 'en' | 'fr' | null)`, in the same record as the title, the file name
  and the pending document.
- `electron/menu.ts` keeps the registry and the host locale in module state
  (`installMenu(windows)`), and `refreshMenu(win?)` computes the language of `win` when the caller
  names it, else of the focused window (`BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0]`),
  from `menuLanguage(hostLocale, languageOf(thatWindow))`, and installs `menuTemplate` with
  `LABELS[language]`. The commands, the accelerators, `send`, the platform, `packaged` and the
  application name do not change.
- `electron/main.ts` calls `installMenu(windows)` at ready, as today, and
  `app.on('browser-window-focus', (_event, win) => refreshMenu(win))`: the event names the window it
  is about, so no second query can disagree with it (and a desktop test can exercise the handler when
  the window server of the machine gives no focus). The handler of the language calls
  `shellState.refreshMenu()` too, so a change in the focused window is immediate; a change in a
  window that does not have the focus is applied when the focus reaches it, since the record already
  holds it.
- A window whose document records no language gives `undefined`, and the menu is the host's — the
  behaviour of today, which the two carried-over desktop scenarios still pin.
- The two tables of `electron/labels.ts` stay where decision 0018 put them: the shell never imports
  `src/`, and the page never sees a menu label.
- `refreshMenu()` remembers the language it installed and returns early when the computed language
  is the same, so a focus change between two windows of one language rebuilds nothing.
- Rebuilding is a data operation: one pure template and `setApplicationMenu`, no window, no
  document, no IPC to the page, no file. It happens on a focus change and on a language change, not
  on a frame.

Alternative rejected: sending the resolved language of the page (`setDocumentLanguage(language)`
with the host fallback applied in the page). The shell would then be told a language the document
does not hold, and a window that never chose one would stop following the locale of the host — the
one thing the brief keeps from today.

### D6: What the file records, and why the default stays the host

- The field is additive, optional and written only when set; `language` comes after `description`, so
  a document without one is byte for byte the document of today and the format version stays 1. The
  manifest is untouched: the language is content of the board and travels with the shapes, as the
  description does, not a fact of the container like the title and the author (`Meta`).
- A file without the field opens with no language and the window follows the host locale; a value
  that is neither code reads as no language (D1) and is dropped by the next save.
- The README of the archive is untouched: it describes the format, and the language of the document
  is a field of `document.json` like any other.
- "Saving is repeatable" is restated for the language of the **window**, because the language of the
  document is now part of the bytes: two windows that show the same document with no language may
  save it from interfaces in two languages and still write the same file.
- No "automatic" entry in the language menu and no clearing input: the brief's fallback is the host
  locale, and the two languages are the only values the control offers.

### D7: Nothing else changes

- **No new word.** The language control, its menu and the menu of the shell already name everything
  in both languages; the dictionaries are untouched, and the unFIX terms rule of `i18n` still
  applies (`unfix/10-sources-et-limites.md`).
- **No new command, dialog, window, pictogram or style**: the control exists and only its effect on
  the document is new.
- **No new hook**: `Board.document()` already carries the field, so `e2e/helpers/editor.ts`
  (`readDocument`) reads the language without a new call, and the test hook keeps its shape.
- **No parity fixture regeneration**: no gesture changes and no shape moves; the new input is a
  setting like the switches, recorded in the log only when it is used, which no existing fixture
  does.
- **No dirty mark**: `window-lifecycle` has not landed; the day it does, choosing a language is one
  more change to count.

### D8: The shell-dependent parts in one place

Only `HostAdapter.setDocumentLanguage(language | null)` (D4) crosses the boundary. The web
implementation does nothing; the desktop implementation goes page → preload → IPC handler → the
record of the window → the rebuild of the menu, with the argument validated in `electron/ipc.ts` and
the choice of language in the pure `menuLanguage` of `electron/labels.ts`, the two modules the shell
tests without Electron. The document field, the input, the resolution of the language of the window,
the page's labels and every scenario of the board are shared by the two hosts: the web build and the
desktop app show the same interface language for the same document.

### D9: Tests and the spec bookkeeping

- **Rust first** (`npm run test:core`): `board-model` writes `language` only when set and reads it
  back; `board-core` answers `SetDocumentLanguage` by writing the code, pushes no history entry,
  leaves the undo and redo stacks as they were and changes no shape, and drops an unknown code at
  open and at seed; `board-wasm` gives the page the field; `board-file` round-trips it, writes no
  field without one and keeps two saves identical.
- **Vitest first** (`npm run test:unit`): `isLanguage`; `menuLanguage` for a French document, an
  English document, no document on a French host, no document on a German host and a junk value;
  `parseLanguage` for `null`, both codes and a refused value; `registry.setLanguage`/`languageOf`.
- **Playwright**: `e2e/i18n.spec.ts` gains "A file brings its language to its window", "A file
  without a language follows the host locale" and "The language of a document is remembered by its
  file", and "Switching leaves the session as it is" compares the shapes and the settings of the
  document with the new field instead of the whole document;
  `e2e/document-file.spec.ts` gains the six scenarios of "The language of the document travels in
  the file" and restates "The language does not change the file" for a document without a language;
  `e2e/undo-redo.spec.ts` gains "Switching the language keeps the redo stack" and "Switching the
  language is skipped" also asserts the recorded language; `e2e/icon-toolbar.spec.ts` adjusts
  "Switching the language leaves the session as it is" the same way. Every adjusted test keeps its
  name and states the reason in its commit.
- **Desktop** (`npm run test:desktop`): the two existing scenarios of `e2e-desktop/locale.spec.ts`
  stay (a window whose document records no language follows the host), and the four new ones cover
  the change in the focused window, an opened file, a window without a language and two windows in
  turn, with the dialogs stubbed by `e2e-desktop/helpers/dialogs.ts`.
- **Spec bookkeeping.** The `desktop-shell` requirement "The menu and the page follow the language of
  the host" is `REMOVED` and `ADDED` as "The menu follows the language of the document of the focused
  window", because its name states the rule this change replaces; both of its scenarios are carried
  over by name. Every other requirement is a plain `MODIFIED` block that keeps all its scenario
  names, because OpenSpec refuses a modified requirement that drops a scenario and has no rename for
  a scenario — the pattern of `2026-10-25-base-hit-shadows`.
- `icon-toolbar` joins the four capabilities of the brief because one sentence and one scenario of
  the language control said that a change of language leaves the document untouched, which the
  change makes false; the `THEN` now says that the shapes and the settings are unchanged and the
  language is recorded.

## Risks / Trade-offs

- **Rebuilding the menu on every focus change.** The template is data and the rebuild opens no
  window, but a platform could flicker when the focus moves between two windows of the same
  language. Mitigated by the installed language that `menu.ts` remembers (D5), which makes a rebuild
  between two windows of one language do nothing at all.
- **A window shows the host menu for a moment.** A window opened for a file is created before its
  page has pulled the document, so its menu is the host's until the first `setDocumentLanguage`
  arrives, exactly as its title already names the file until the page gives the document title.
- **The unknown code is dropped.** A file written by a future version with `"language": "de"` loses
  that value at the next save. It is stated in `document-file`, it cannot be honoured today, and the
  document still opens without an error.
- **A dozen locale tests depend on the default.** If the fallback were ever resolved in the page and
  sent to the shell, or if a new document started with a recorded language, the Playwright `locale`
  scenarios and the desktop French-host scenarios would flip. The specification pins the default
  ("A French locale starts in French" also asserts that no language is recorded) and the existing
  scenarios are kept.
- **Two windows, two languages, one menu.** The menu of a window that does not have the focus is not
  what the user sees, and it is rebuilt when the focus reaches it; a test that reads the menu
  without focusing would read the menu of another window. The desktop scenarios report the focus the
  way Electron does, with `browser-window-focus` and the window it names, after asking the window
  server for the focus: a session where the application cannot become active (a headless or locked
  machine) still exercises the handler the shell runs when the focus moves, and the scenarios say so.
- **The restated "The language does not change the file".** It now needs the same document saved from
  two contexts; the fixed clock and the absence of the field make it byte-stable, and the scenario
  name is kept so no test loses its name.

## Migration Plan

No data migration. The field is additive and optional, the format version stays 1, an older file
opens with no language and follows the host locale as it does today, and a document that never chose
a language is written exactly as before. The change lands as one pull request on
`change/document-language`; a reverted merge leaves files that still open (serde skips the unknown
field) and windows that follow the host locale again. Decision record:
`docs/decisions/0041-document-language.md`, with its row in `docs/decisions/README.md`, written
during apply.

## Open Questions

None: the brief's ambiguities are settled above — the document stores one of two codes (`fr`, `en`)
and nothing else (D1), a code it does not know is dropped at the next save (D1, D6), the menu
follows the focused window because Electron has one application menu (D5), the web build does nothing
with the host function (D4), no command clears the language and there is no "automatic" entry (D6),
and a new or blank document records nothing (D1, D3).
