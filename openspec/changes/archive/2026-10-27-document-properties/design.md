# Design

## Context

See `proposal.md` for the motivation and `specs/` for the requirements. The state this change
builds on:

- **The document and its file.** `board_model::Document` (`crates/board-model/src/lib.rs`) holds the
  shapes, the settings, the id counter, the assets and the groups; it is serialized into
  `document.json` by `crates/board-file/src/lib.rs`, which also writes `manifest.json` from
  `Document::meta` (`createdAt`, `author`, `title`, `#[serde(skip)]`, so the page never receives
  them) and the constant `README_TEXT`. Every optional field of the document is written only when it
  is set, so the format version stays 1 (`document-file`, "The document settings are written in the
  file" and the additive-field requirements).
- **The core.** `board_core::Editor` receives one `Input` per user action
  (`crates/board-core/src/input.rs`) and answers a `Delta`. The settings of the document are inputs
  that mutate the document and push nothing into the history (`Input::SetGrid`, `SetShadows`, …),
  and the history keeps only the changes to the shapes (`undo-redo`, "Selection, camera and
  settings are not undo steps"). `crates/board-wasm` binds the editor and exposes `document()`,
  `history()` and the file calls. `read_text` and `write_text` are the codec of `rich-text`.
- **The page.** `BoardGateway` (`src/app/board/gateway.ts`) is the only module that imports values
  from `src/core-pkg`; it relays inputs, applies deltas and publishes a `UiState`. `TextToolbar`,
  `FontPalette` and `ColorPalette` format an open text. `BoardPage` owns the page state, the top bar
  and the Help dialog. The two dictionaries live in `src/i18n/` and `fr.ts` is typed against `en.ts`.
- **The modal.** The Help dialog (`src/app/help/HelpDialog.tsx`, decision 0039) is a native
  `<dialog>` opened with `showModal()`; the gateway is already silent for keys and clipboards while
  `document.querySelector('dialog[open]')` matches (`src/app/board/gateway.ts`), and the board takes
  no pointer event because the element is native.
- **The top bar.** Two groups built from two ordered lists (`src/app/topBar.ts`), the File list
  `FILE_COMMANDS` documented to take the later commands Properties, Import image and Export after
  Save (decision 0038, `icon-toolbar`). The bar's groups fit one row at 500 pixels with an 8-pixel
  gap (decision 0039), and the Display group wraps under the File group below that.
- **The host.** `HostAdapter` (`src/host/index.ts`) is the whole surface of the shell: files, windows,
  the locale, an external address. The desktop implementation goes through the preload
  (`electron/preload.ts`), the channel table (`electron/ipc.ts`) and the handlers
  (`electron/handlers.ts`); the shell remembers the file of each window in `electron/registry.ts`
  and names the windows in `electron/window.ts` (`titleFor`, `APP_TITLE`). The page's own
  `<title>` is ignored by the shell (`page-title-updated` is prevented).

## Goals / Non-Goals

**Goals:**

- Three properties, one dialog, one place to read them, one place to write them, one non-history
  input, one optional field of the file.
- A description that is a real rich text: the same stored string, the same keyboard, the same
  buttons as the other text fields, no second format and no second codec.
- A window title that says what the document is, in the browser and in the desktop app, without the
  page ever seeing a path.
- Nothing invented: an empty field is absent from the document and from the file.

**Non-Goals:**

- No "unsaved changes" mark (that is `window-lifecycle`, which has not landed), no dirty flag, no
  question when closing a window.
- No font or text colour for the description (they are styles of a shape), no per-property undo, no
  properties in the clipboard, no properties per shape.
- No change to the format version, no parity fixture regeneration, no new command on the board, no
  change to the settings of the document.
- No general-purpose modal framework and no reuse of the Help dialog's content tables.

## Decisions

### D1: The description is an optional field of the document; the title and the author stay in the manifest

`Document` gains one field, after `groups`:

```rust
/// The free description of the document (spec `document-properties`). Written only when the user
/// gave one, so a document without a description is written exactly as before (format version 1).
#[serde(default, skip_serializing_if = "Option::is_none")]
pub description: Option<String>,
```

- The title and the author keep their home: `Meta`, written into `manifest.json` (decision 0012's
  ruling that no information has two homes). Nothing moves, and a file that already names them
  opens as before.
- The description belongs to the document: it is read by the page, shown in the dialog and kept by
  a save, so it lives in `document.json` and not in the manifest.
- `Meta` is skipped in the JSON the page receives (`Ts<Document>`), so the page cannot read the
  title back from `document()`: `Board` (WASM) gains `properties()` returning a small
  `DocumentProperties { title, author, description }` (both `Option<String>`), read once when a
  document is seeded or opened and once after every properties input (D3). No new state in the
  core and no copy of the properties in the page.

Alternative rejected: a `description` in the manifest next to the author and the title. The manifest
describes the container (format, version, times, author, title); the description is content of the
board and travels with it, and the brief puts it in `document.json`.

### D2: One input writes the three properties and pushes nothing

`Input::SetDocumentProperties { title: Option<String>, author: Option<String>, description:
Option<String>, t: f64 }`, handled beside `SetGrid` and the other settings in
`crates/board-core/src/editor.rs`: it writes `doc.meta.title`, `doc.meta.author` and
`doc.description` and returns the delta of the session as it is. It pushes no history entry, clears
no redo stack, ends no text, touches no shape and is not recorded in a step; it travels in the event
log like a setting, so a recorded session replays it and a parity fixture that never sent it is
unchanged.

- The page sends the three values at once, from the dialog's Apply: one command, one input.
- `None` means "absent" and is the only way to clear a field; the page produces it from a field that
  is empty once trimmed (D5). An empty string is never sent.
- The core does not trim and does not validate: it stores what the page gives, as it does for a
  text. The trimming rule is the dialog's (D5), stated in `document-properties`.

Alternative rejected: three inputs (`SetTitle`, `SetAuthor`, `SetDescription`). One dialog, one
Apply, one gesture: three inputs would be three chances to write half of it.

### D3: The gateway caches the properties and the page asks it for them

`BoardGateway` gains:

```ts
properties(): DocumentProperties          // the cache, read from the core (D1)
setProperties(p: { title?: string; author?: string; description?: string }): void
textCodec(): TextCodec                    // { read, write, linkAddress } of the core
```

- The cache is filled by `seed()` and `openInitial()` (and therefore by the starting board, the
  test hook and an opened file) and refreshed after `setProperties`. The page opens the dialog with
  `gateway.properties()`; there is no subscription to the properties, because nothing else in the
  page shows them.
- `setProperties` sends the input, then refreshes the cache and gives the host the title
  (`host.setDocumentTitle(title ?? null)`, D6). It does not save and does not publish a `UiState`
  field.
- `textCodec()` returns the same three core functions the `TextOverlay` is built with, so the
  description editor reads and writes the one format of `rich-text` and `src/app/text/` still
  imports types only from the gateway.

### D4: The dialog is a native `<dialog>`, built like the Help dialog

`src/app/properties/PropertiesDialog.tsx` renders a `<dialog data-testid="properties-dialog">`
whose open state is the page's, and a layout effect calls `showModal()` / `close()` (decision
0039's pattern, which already gives the inert board, the focus contained by the element, the
`cancel` event on Escape and the accessible `role="dialog"`).

- Name: the accessible name of the dialog is the Properties label of the dictionary.
- Controls, in the tab order of the reading order: **Title** (`<input>`), **Author** (`<input>`),
  **Description** (`contenteditable` editor of D5), its formatting toolbar (D5), **Apply**,
  **Cancel**. The first field takes the focus when the dialog opens, and closing it puts the focus
  back on the Properties button (`propertiesButtonRef`), as the Help dialog does for its own button.
- Escape closes through the element's `cancel` event, so the button, the key and the programmatic
  close cannot disagree; the state is cleared from the `close` event only.
- Apply reads the three fields, converts the description (D5) and calls `gateway.setProperties`,
  then closes; Cancel and Escape only close.
- No `data-text-ui` attribute: a press inside the dialog must end an open text of the board exactly
  as a press anywhere outside it does, and the gateway's own "press outside a text" rule already
  ends it — the same reasoning as the Help dialog (decision 0039).
- Only one dialog at a time: `BoardPage` ignores a second Properties command while the dialog is
  open, and the `?` key does not open the Help dialog while any `dialog[open]` exists (already in
  place), so the two dialogs cannot stack.

Alternative rejected: a hand-made overlay, or a non-modal panel. The first is a focus trap to write
and test for what the element does; the second leaves the board's keys live and contradicts the
brief's modal.

### D5: The description is the text editor of the application, in the dialog

- The editor is a TipTap `Editor` with `textExtensions()` (the same extensions as an open free text,
  with alignment), mounted in the dialog with `class="rich-text"`, its content built by
  `toDoc(codec.read(text), 'left')` and its value read back by `codec.write(fromDoc(editor.getJSON()))`
  — exactly the two calls `TextOverlay` makes. It is created when the dialog opens and destroyed
  when it closes.
- The buttons are the ones of `src/app/text/TextToolbar.tsx`: the marks, the three headings, the
  bullet, the link field and the three alignments are extracted into a `FormattingRow` component
  with an `idPrefix` prop, so the board's toolbar keeps `toolbar-bold` and the dialog gets
  `properties-bold` (two texts can be on screen at once: a selected Post-it's toolbar and the
  dialog). The font and text colour sub-menus stay in `TextToolbar`: they set fields of a shape
  (`text-style`), and the description has no shape. This is the reading of "the same text toolbar
  as the other text fields, same format": the same format and the same formatting commands, without
  the two menus that cannot write anywhere.
- The link field of the row works as in the toolbar (Enter applies, Escape closes the field and
  keeps the dialog open); the schemes are the core's rule (`rich-text`, "Links").
- Trim: the title and the author are trimmed at both ends before being sent; a field whose trimmed
  value is empty is sent as absent. The description is trimmed too, and a description whose stored
  string is empty (or only whitespace and empty lines) is sent as absent. The canonical string of an
  empty TipTap document is normalized by the codec; the test of "A document without a description
  writes no field" pins the rule. Reading of the two scenarios together: only the emptiness of the
  description is tested on its trimmed string; what is sent is the canonical string the codec wrote,
  untrimmed, so a text read from a file travels back character for character and the trailing empty
  paragraph of a bullet list is kept ("A bullet by marker works in the description" expects
  `- Un\n- Deux\n`).
- The dialog's own text is not the board's text: the board's formatting shortcuts (Cmd/Ctrl+B, I, U,
  the headings, the bullet, the alignments) are handled by TipTap inside the editor, and the gateway
  is silent while the dialog is open (decision 0039), so nothing reaches the core while the dialog
  is on screen. Applying is the only input.

### D6: The window title goes through the host, and the shell composes it

`HostAdapter` gains one function, which the web host and the desktop preload both implement:

```ts
/** The title of the document, when it has one; `null` when it has none (spec `document-properties`). */
setDocumentTitle(title: string | null): void
```

- **Web**: `document.title = title ? `${title} - ${APP_TITLE}` : APP_TITLE`, with `APP_TITLE` a
  constant of `src/host/web.ts` (`unFIX board`). A page without a title keeps the title of
  `index.html`.
- **Desktop**: the preload exposes the function, `electron/ipc.ts` gains
  `setDocumentTitle: 'ttufx:set-document-title'` with a parser that accepts `null` or a string of at
  most 200 characters and refuses anything else, and `electron/handlers.ts` stores the title in the
  record of the window (`electron/registry.ts`: `setTitle` / `titleOf`, like `setPath` / `pathOf`)
  and calls the shell's `nameWindow`. `electron/window.ts` changes its pure composition to
  `titleFor(documentTitle: string | undefined, fileName: string | undefined)`, where the document
  title replaces the file name when the document has one:

  | Document title | File name | Window title |
  |---|---|---|
  | `Plan 2027` | `plan.ttufx` | `Plan 2027 - unFIX board` |
  | `Plan 2027` | — | `Plan 2027 - unFIX board` |
  | — | `plan.ttufx` | `plan.ttufx - unFIX board` |
  | — | — | `unFIX board` |

  A save renames the window through the same function, so it cannot drop the document title, and a
  window opened for a file before its page has said anything is named after the file as it is today.
- The title is given to the host at three moments: after a properties input (D3), when a document is
  seeded or opened (the file's title, or `null`), and on a first save of a new document is not
  needed — `null` was already given at start. The web host setting `unFIX board` twice is inert.

Alternative rejected: letting the page set `document.title` on both hosts (the desktop app prevents
`page-title-updated`, so the page's title is ignored: the shell must be told).

### D7: The README gains the description as plain text

`board_file::encode` builds `README.md` from a function instead of the constant `README_TEXT`:
`readme(description: Option<&str>)` writes the same text as today, and when the document has a
description, a section after the list of the entries:

```
## Description

<the stored string, as it is>
```

- The stored string is the string of the format, written verbatim, which is what "the plain text of
  the format" means here: a person reading the archive sees the markers as the application stores
  them, and the README stays a text for people (the application never reads it back).
- The heading is English like the rest of the README, which is not interface text: it is written
  once, by the codec, and no dictionary of the page reaches it.
- No description: the README is byte for byte the one of today, so old files and their saves do not
  change.

Alternative rejected: converting the description to plain text (dropping the markers) in the codec.
It would need a second reader of the format in Rust for a text that the codec does not parse, and it
would print a different text from the one the user sees when the markers matter.

### D8: The File group gains one button, and the bar wraps one step earlier

`FILE_COMMANDS` gains `{ id: 'properties-button', label: 'toolbar.properties', icon:
'ui-properties' }` after Save; `Toolbar` gains an `onProperties` prop and renders it like New; the
pictogram is `assets/pictos/ui-properties.svg`, the Lucide `settings-2` glyph (ISC), with its row in
`assets/pictos/README.md`. Nothing else of the bar changes: the list, the wrap and the keyboard path
follow from the data.

- The bar grows by one 32-pixel button and a 4-pixel gap (36 pixels) on the left. With the File group
  at 118 pixels and the Display group at 343 (decisions 0038 and 0039), the groups no longer fit one
  row in a 500-pixel window (they need about 529 with the 12-pixel page margins and the 8-pixel gap).
  The delta therefore moves the one-row scenario to 560 by 360 and the wrap scenario to 500 by 360,
  keeping both names: the archive refuses a modified requirement that renames a scenario, and the
  behaviour of the scenarios (one row; wrap with the palette below) is unchanged.
- The scenario "The File group holds New, Open and Save in order" keeps its name for the same reason
  and now checks the four buttons: the three named ones are still in that order, and Properties
  follows Save.

### D9: Nothing else: no dirty mark, no second path, nothing in the core's history

- `window-lifecycle` does not exist in `openspec/specs/`, so there is nothing to mark: the change
  adds no "unsaved changes" flag and no close confirmation. The day it lands, editing the properties
  is one more change to count, and this document is the record of that reading.
- The properties are page state only while the dialog is open (the three fields); the document is
  the only home of what Apply wrote. Nothing is stored in the `UiState`, in the camera, in the
  clipboard or in the selection.
- The description is drawn nowhere: `Scene` never reads it, the SVG never shows it, and no shape is
  created for it.

### D10: The shell-dependent parts in one place

Only one thing crosses the boundary: `HostAdapter.setDocumentTitle(title | null)` (D6). The web
implementation writes `document.title`; the desktop implementation goes page → preload → IPC handler
→ window title, with the validation of the argument in `electron/ipc.ts` and the composition of the
title in `electron/window.ts`, the two modules the shell already tests in isolation. Nothing else
depends on the shell: the dialog, the fields, the editor, the toolbar row, the trimming, the input
and the README are shared by both hosts, and no new channel, menu entry or window exists.

## Risks / Trade-offs

- **The format gains a field.** It is optional, written only when set, and no version changes; a
  reverted merge leaves files that still open, with an ignored `description` the next save drops.
  Mitigated by "A document without a description writes no field" and "Saving the properties is
  repeatable" in `document-file`.
- **The bar wraps at 500 pixels.** A user at exactly that width sees two rows instead of one. The
  wrap rule exists for that, the palette follows the bar's height (decision 0038), and the two
  scenarios pin both sides of the new threshold.
- **The description is a second host of the text editor.** The extraction of `FormattingRow` from
  `TextToolbar` touches the toolbar every text test exercises; the existing `e2e/rich-text.spec.ts`
  and `e2e/post-it.spec.ts` scenarios are the guard, and the ids of the board's buttons do not
  change.
- **The window title can lag at start.** A window opened for a file shows the file name for the
  moment between the window's creation and the page's first `setDocumentTitle`. Mitigated by the
  file-name fallback of D6, which is the title the window had before this change, and by the desktop
  scenario "an opened file names its window after its title".
- **Trimming and emptiness.** A description made of blank lines must not become a stored field; the
  rule is in D5, and "A document without a description writes no field" runs it through a real
  Apply.
- **A long description in the README.** Nothing bounds it; the archive is the user's, and the README
  is a text next to `document.json`. No limit is invented.

## Migration Plan

No data migration. The field is additive and optional, the format version stays 1, an older file
opens with no description and no dialog change, and a file that carried a title or an author already
shows them in the dialog. The change lands as one pull request on `change/document-properties`; a
reverted merge removes the button, the dialog and the host function and leaves every file readable.
Decision record: `docs/decisions/0040-document-properties.md`, with its row in
`docs/decisions/README.md`, written during apply.

## Open Questions

None: the brief's ambiguities are settled above — the README writes the stored string (D7), the
description toolbar keeps the formatting and drops the two shape sub-menus (D5), the confirm button
is "Apply"/"Appliquer" (`i18n`), a field is trimmed and an empty one is absent (D5), and the window
title puts the document title before the file name (D6).
