# Design

## Context

See `proposal.md` for the motivation and `specs/` for the requirements. The state this change builds
on:

- **The top bar** is two groups built from two ordered lists in `src/app/topBar.ts` (`FILE_COMMANDS`,
  `DISPLAY_COMMANDS`), rendered by `src/app/Toolbar.tsx`. A display command is either the language
  control (`{ kind: 'language' }`) or a switch (`{ kind: 'switch', iconOn, iconOff }`); the component
  maps over the list and reads a table of handlers by test id. The bar wraps the Display group under
  the File group and publishes `--top-bar-bottom` so the palette follows it
  (`src/app/BoardPage.tsx`, `src/app/ui.css`, change `top-bar-split`).
- **The keys of the board** are decided in two places. The page (`BoardPage`, React) owns the
  session; `BoardGateway` (`src/app/board/gateway.ts`) attaches one `keydown` listener on the window
  and one `copy`/`cut`/`paste` listener on the document: it decides New, Open, Save and Save As
  itself (`s`, `o`, `n` with the accelerator), blocks the browser's own accelerators for undo, redo,
  duplicate, group, ungroup and select all, and forwards every other key to the core, which decides
  the arrows, Delete, Backspace, Enter, Escape, select all, duplicate, group, ungroup, undo and redo
  (`crates/board-core/src/editor.rs`, `fn key_down`). `boardOwnsKeyEvent`
  (`src/app/board/keyboard-events.ts`) already treats `[role="dialog"]` as a control of the page.
- **The text of the interface** lives in `src/i18n/en.ts` and `fr.ts`; `fr.ts` is typed against the
  English dictionary, so a missing key is a compile error, and `src/i18n/i18n.test.ts` checks that
  the two dictionaries have the same keys, that none is empty, and the names of the kinds.
- **The shell** has an application menu built as data by `electron/menu-template.ts` from
  `electron/labels.ts` (two tables, repeated on purpose: the shell never imports the page). A menu
  command sends the key it stands for to the page of the focused window
  (`electron/menu.ts`, `pressKeyInFocusedWindow`), so a command has one path and cannot run twice
  (decision 0017). The page's links go out through `HostAdapter.openExternal`, which the shell
  checks again for `http`, `https` and `mailto` (`desktop-shell`, "Links open outside the
  application").
- **The version** is a build constant: `define: { __APP_VERSION__: JSON.stringify(version) }` in
  `vite.config.ts`, read from `package.json`, declared in `src/vite-env.d.ts`, and already used by
  the file codec call of the gateway. No runtime call to `app.getVersion()` exists on the page.
- **The licenses** are recorded, not assumed: the application's `MIT OR Apache-2.0` and its
  copyright line (`package.json`, `LICENSE-MIT`, decision 0004), the unFIX rights
  (`unfix/10-sources-et-limites.md`, decision 0004: the unFIX-derived content stays CC BY-NC-SA with
  attribution), the four fonts and the Fluent Emoji set (`assets/README.md`, and the notices Vite
  emits), and the pictograms of `assets/pictos/README.md` (Lucide ISC, Tabler MIT, and the drawings
  of the project, MIT).

## Goals / Non-Goals

**Goals:**

- One dialog, three ways in, the same content, no effect on the document or the history.
- One table for the shortcuts and one table for the credits, each the only source of its tab, each
  checked by a unit test that cannot drift from the code it documents.
- A modal that is modal for real: the board takes no pointer event and no key while it is open.
- Nothing new that depends on the shell except the two places that must: the menu entry (shell →
  page) and the credits' links (page → `HostAdapter.openExternal`).

**Non-Goals:**

- No new command of the board: no "fit" command, no help topic per shape, no link from the dialog to
  the repository's documents (`docs/`, `unfix/`).
- No translation of the licenses, the authors, the sources or the links, and no translation of the
  unFIX terms.
- No change to the `.ttufx` file, the document, its settings, the core, the parity fixtures or the
  palette.
- No general modal framework, no routing, no "help mode" on the board.

## Decisions

### D1: The dialog is a native `<dialog>` opened with `showModal()`

`src/app/help/HelpDialog.tsx` renders a `<dialog>` whose `open` state is the page's, and a layout
effect calls `showModal()` when the page opens it and `close()` when it closes it. The element is the
browser's own modal: it puts the rest of the page inert (so a press on the board cannot reach it), it
contains the focus for Tab, it is exposed as `role="dialog"` with the accessible name "Help", and it
fires `cancel` on Escape. The React state is cleared from the dialog's `close` event only, so the
button, the Escape key and a programmatic close cannot disagree.

- The element carries `data-testid="help-dialog"` and no `data-text-ui`: unlike the toolbars, a press
  inside the dialog must end an open text as a press anywhere outside a text does, and the gateway's
  own "press outside a text" rule already ends the edit.
- The content is padded and the tab panel scrolls (`max-height` on the panel), so the tab list and
  the close button stay visible at 400 pixels of height. The native dialog centres itself; the styles
  only set the width, the padding, the radius and the scroll area.
- Closing puts the focus back on the Help button explicitly (`helpButtonRef`), because the native
  focus restoration goes to whatever had it before, which is the body for the `?` key and the menu.

Alternatives rejected: a hand-made overlay `div role="dialog" aria-modal="true"` (a focus trap to
write, to test and to keep right, for what the element already does), and a non-modal panel (the
brief asks for a modal, and a panel would leave the board's keys live).

### D2: The `?` key is page state, listened for in `BoardPage`

`BoardPage` adds one `keydown` listener on the window (the gateway's stays as it is) that opens the
dialog when `event.key === '?'` and none of these holds:

- the target is editable (`contenteditable`, an `input`, a `textarea`, a `select`) or inside one, so
  a `?` typed in a text stays in that text and a `?` typed in the link field stays there;
- the gateway has an edit session open (`session !== null`), which covers the overlay of a text even
  when the focus has not reached it yet;
- a help dialog is already open (only one dialog);
- the laser pointer mode is on: that mode consumes every key but Tab and Escape (`laser-pointer`),
  and the dialog is reachable from its button and from the menu meanwhile.

The listener reads `event.key`, which is the character produced, so the key works on an AZERTY
keyboard as well as on a QWERTY one. It does not call `preventDefault` (there is nothing to prevent)
and it does not send anything to the core: the `?` key never becomes a document change.

Alternatives rejected: a state field of the gateway (the dialog is not a board session, and the
gateway's snapshot is the core's), and a listener inside the dialog component (it would have to know
about the edit session and the laser mode, which `BoardPage` owns).

### D3: The gateway is silent while a modal dialog is open

`BoardGateway.keydown`, `copy`, `cut` and `paste` return immediately when the document holds an open
modal dialog (`document.querySelector('dialog[open]')`). This is the one place where the board learns
that a dialog exists, and it needs no state to be passed down or kept in sync: the element that is on
screen is the element that silences the board. Pointer input needs no guard, since a native modal
already makes the board inert.

The alternative — a `modal: boolean` on the gateway set from React — was rejected: it is a second
source of truth for what the DOM already knows, and it could go out of sync on an unmount.

### D4: One table of shortcuts, and one table of bindings it is checked against

`src/app/help/shortcuts.ts` holds the only table of the Shortcuts tab:

```ts
interface Shortcut { id: string; label: Key; keys: Keys }
interface ShortcutGroup { id: string; label: Key; shortcuts: readonly Shortcut[] }
export const SHORTCUT_GROUPS: readonly ShortcutGroup[]
```

- A `Keys` value is a list of alternatives, each a list of key tokens: `['mod', 'a']` for select
  all, `['shift', 'mod', 'g']`, `['control']` and `['drag']` for the lasso, `['click']` for select,
  `[['delete'], ['backspace']]` where two keys do the same thing. The tokens are the vocabulary
  `mod`, `shift`, `alt`, `control`, `escape`, `enter`, `delete`, `backspace`, `arrow…`, `click`,
  `drag`, `wheel`, `doubleClick`, and a letter or a digit. `renderKeys(keys, platform)` turns them
  into the words the tab shows: `mod` is "Cmd" on `darwin` and "Ctrl" elsewhere, `control` is
  "Control" everywhere (the physical key of the lasso), `alt` is "Alt" (macOS menus say ⌥, the
  dialog says the name printed on a PC keyboard, which every macOS keyboard also carries), and the
  rest are their own names. Alternatives are joined by a comma, tokens by "+".
- `src/app/board/key-bindings.ts` holds `KEY_BINDINGS`: for every command the page handles or relays,
  its alternatives as `{ key, accel?, shift?, alt?, ctrl? }`, and a pure `commandFor(press)` that
  answers the command id of a key press. **The gateway reads it**: its New/Open/Save/Save As branch
  becomes `commandFor`, and its accelerator guard (`z`, `y`, `d`, `g`) becomes the same call, so the
  table is executed by the handler on every key press and cannot be a copy that drifts. The core
  stays the authority for the rest (it keeps receiving `keyDown`), and the e2e scenarios of
  `clipboard`, `groups`, `undo-redo`, `keyboard-edit` and `board-interaction` keep pinning the core's
  side by pressing those keys for real.

`src/app/help/shortcuts.test.ts` (Vitest) checks what the browser cannot: every group and every
shortcut has a label in `en.ts` and `fr.ts`, no key falls back, the ids are unique, no two rows of a
language share a label, the commands of `KEY_BINDINGS` each have exactly one row with the same keys,
and every row whose command is in `KEY_BINDINGS` answers that command through `commandFor` when fed
its listed keys. That is the brief's "the keys listed match the bindings the key handler really
uses": the test drives the function the handler calls.

Alternatives rejected: a table read by the dialog only, with the test comparing it to a second copy
of the keys in the test file (a copy that documents nothing); and a Rust-side table compiled through
WASM (a core export for interface text, which the layering forbids in spirit and the format does not
deserve).

### D5: One table of credits, checked against the files that hold the licenses

`src/app/help/credits.ts` holds the seven credits of the Licenses and credits tab:

```ts
interface Credit { id: string; name: string; source: string; license: string; url: string }
export const CREDITS: readonly Credit[]
```

`name`, `source`, `license` and `url` are **not** dictionary keys: they are proper nouns, license
identifiers and addresses, written the same way in both languages. The labels of the columns
("Source", "License") and the heading of the tab are dictionary keys. The list, read from the files
that own it:

| # | Name | Source | License | Link |
|---|---|---|---|---|
| 1 | unFIX board | Marc Dugué, Le sens de l'IA | MIT OR Apache-2.0 | `https://github.com/marcdugue-hub/TimetoUnfix` |
| 2 | unFIX content and diagram conventions | unFIX / M3K | CC BY-NC-SA | `https://unfix.com/` |
| 3 | Inter, Lora, Caveat, JetBrains Mono | @fontsource | SIL OFL 1.1 | `https://fontsource.org/` |
| 4 | Fluent Emoji | Microsoft | MIT | `https://github.com/microsoft/fluentui-emoji` |
| 5 | Lucide | lucide.dev | ISC | `https://lucide.dev/` |
| 6 | Tabler Icons | tabler.io | MIT | `https://tabler.io/icons` |
| 7 | Drawings of unFIX board | unFIX board | MIT | `https://github.com/marcdugue-hub/TimetoUnfix` |

- Row 1: `package.json` (`license`, `author.name`, `homepage`) and `LICENSE-MIT` (copyright line).
- Row 2: decision 0004 and `unfix/10-sources-et-limites.md` (the content, the diagrams and the cards
  belong to unFIX; the unFIX-derived content stays CC BY-NC-SA with attribution), with the
  attribution the brief names (unFIX / M3K).
- Rows 3 and 4: `assets/README.md` (the four `@fontsource` fonts under SIL OFL 1.1; `smyley/` is
  Fluent Emoji Flat, MIT, bundled).
- Rows 5 to 7: `assets/pictos/README.md`, whose last rows are the drawings of the project (MIT) and
  whose two sets are Lucide (ISC, with MIT portions from Feather) and Tabler (MIT).
- The full license texts are not copied into the dialog: they travel with the files and in
  `THIRD_PARTY_NOTICES` (`vite.config.ts`). The dialog gives the name, the source, the license and
  the link, which is what a credits screen owes.
- `src/app/help/credits.test.ts` (Vitest, node) reads the repository's own files and asserts that
  the credits do not invent anything: row 1's license equals `package.json`'s `license` and its link
  its `homepage`; the avatars' license and the fonts' license appear in `assets/README.md`; the two
  pictogram licenses appear in `assets/pictos/README.md`; every link starts with `https://`; the ids
  are unique. A later change that adds the official cards (`unfix-cards`) adds one row, and the test
  follows it.

### D6: The version is the build constant, on both tabs

The dialog reads `__APP_VERSION__` (declared in `src/vite-env.d.ts`, defined by `vite.config.ts` from
`package.json`) and shows it once, in the header shared by the two tabs, next to the name of the
application, in the form "unFIX board 0.1.0". No `app.getVersion()` and no IPC: the page already
knows its version, the shell has no reason to tell it, and the constant is the version of the page
that is running.

### D7: The Help command joins the Display command list as a button

`src/app/topBar.ts` gains a third kind of display command:

```ts
{ kind: 'button', id: 'help-button', label: 'toolbar.help', icon: 'ui-help' }
```

last in `DISPLAY_COMMANDS`, so the group, its wrap, its keyboard path and the palette below it follow
from the list without touching `Toolbar`'s layout. `Toolbar` renders it as an `IconButton` and calls
a new `onHelp` prop (like `onNew`); `BoardPage` owns the open state and the `?` listener (D2).
`src/app/topBar.test.ts` grows the new id at the end of the Display order.

The pictogram is `assets/pictos/ui-help.svg`, the Lucide `circle-help` glyph (ISC), added to the
folder and to its table like every other pictogram of the interface; without a file the button would
draw an empty span, which `src/app/icons/icons.test.ts` would catch.

### D8: The shell adds a Help menu whose entry presses the `?` key

`electron/keys.ts` gains `'help'` to `COMMANDS`, with `keyFor('help') = { keyCode: '?', modifiers: [] }`,
and `electron/menu-template.ts` gains a builder for a command **without a shown accelerator** (the
existing `accelerator()` always writes `CmdOrCtrl+…`, which would lie): the item has an `id`, a
label, `registerAccelerator: false` and a `click` that calls `o.send('help')`, and no `accelerator`
field. The Help menu is the last menu of the bar on every platform, holds that one item today, and
takes its word from `electron/labels.ts` (`help`: "Help" / "Aide").

`sendInputEvent({ type: 'keyDown', keyCode: '?' })` is the one uncertain point: Chromium must deliver
it as a `keydown` whose `key` is `?`. The desktop scenario "Help from the menu opens the dialog"
proves it; if the character arrives only as a `keypress`, the fallback is to send `Shift` and `/`
(the physical combination that types `?` on a US layout), which the page's listener reads as `?`
through `event.key` — the page's rule does not change either way, only the shell's key press does.

Alternative rejected: a new IPC channel from the main process to the page for the dialog. The preload
exposes exactly the `HostAdapter` (`desktop-shell`, "The page is isolated from the system"), the
dialog is not a host function, and the menu's own pattern — press the key of the page — already
exists and is tested.

**The shell-dependent parts of this change, in one place.** The credits' links are the only thing the
page asks of the shell (`HostAdapter.openExternal`, D5, in both the web and the desktop build); the
menu entry is the only thing the shell asks of the page (a key press, D8); the version comes from the
build constant and never from the shell (D6); everything else — the dialog, the tables, the `?` key,
the modal guard — is page UI that the web build and the desktop app share unchanged.

### D9: Nothing of the dialog goes through the board; the language is switched with it closed

The dialog is page state: no gateway method, no document field, no core input, no history entry. The
tab a user reads, the language and the version are React state, like the laser mode.

Because the dialog is modal, the language control of the top bar cannot be reached while it is open.
The requirement's scenario therefore switches the language with the dialog closed and reopens it, and
the dialog of each window follows the language of that window at the moment it opens. Alternatives
rejected: leaving the top bar live over the modal (that is not a modal), and re-rendering the dialog
in the new language while it is open through a shortcut (there is no such shortcut, and adding one
would be a second way to switch the language).

### D10: The two rows the brief names that the editor does not have, and the other readings

The brief lists "Camera: pan, zoom, fit". The editor has no fit command: nothing frames the document
after the starting board of `starter-board` frames it once, and the zoom controls offer four levels.
Adding one would be a new feature of the board in a documentation change, so the Camera group
documents **pan** (the wheel or a trackpad scroll) and **zoom** (Control and the wheel, or a pinch),
and the table gains a fit row the day a fit command exists. Recorded here because the specs and the
tests follow this reading.

The other readings, all the simplest consistent with the brief:

- "Cmd on macOS and Ctrl elsewhere" is written literally, as words, not as the ⌘ glyph.
- The physical Control key of the lasso is written "Control" on every platform.
- Redo shows `Shift+Cmd+Z` on macOS, and `Ctrl+Shift+Z` and `Ctrl+Y` elsewhere (both are handled).
- "Delete" is listed with "Backspace", which does the same thing.
- The version is shown on both tabs, in one header.
- The `?` key does nothing in the laser pointer mode (that mode owns every key but Escape), while the
  Help button and the menu entry still open the dialog.
- The Help button ends an open text like every other control of the page does; the `?` key never does,
  since it does not open the dialog while a text is open.

## Risks / Trade-offs

- **The bar grows by 36 pixels.** With the Help button, the two groups measure about 489 of the 500
  pixels that "Both groups stay visible in a narrow window" pins, so the one-row case is 11 pixels
  from wrapping. Mitigation: the button is a plain 32-pixel icon button with no separator, the
  scenario fails loudly if a later command crosses the line, and the answer would be the bar's
  layout (which states no width), never a weaker scenario.
- **The `?` key and keyboard layouts.** `event.key` is the character, so AZERTY works; but a layout
  where `?` needs AltGr produces `?` all the same. The one case this misses is a keyboard whose `?`
  is a dead key, which no common layout has. Mitigation: the Help button and the menu entry do not
  depend on the key.
- **A native dialog's focus restoration.** Browsers restore the focus to the previously focused
  element, which is not the Help button for the `?` path. Mitigation: the component focuses the Help
  button on close itself, and "Escape closes the dialog" and "The close button closes the dialog"
  assert it.
- **The gateway's modal guard is a DOM query per event.** Negligible next to the WASM call it
  precedes, and it cannot go stale. Mitigation: "The keyboard of the board does nothing while the
  dialog is open" fails if the query stops matching.
- **`sendInputEvent` with a character.** See D8: the desktop scenario proves it, and the fallback is a
  physical combination, not a second channel.
- **The credits can drift from the assets.** Mitigation: `credits.test.ts` reads `package.json`,
  `assets/README.md` and `assets/pictos/README.md`, so a license change in the repository fails a
  test instead of shipping a wrong credit.
- **A long Shortcuts tab.** 36 rows in seven groups scroll inside the dialog; the short-window
  scenario pins that the last row is reachable and the close button stays visible.

## Migration Plan

No data migration: no document field, no file-format change, no setting, no default. The change lands
as one pull request on `change/help-dialog`; a reverted merge removes the button, the menu entry and
the key, and leaves every document and every file untouched.

## Open Questions

None: the brief's ambiguities are settled in D10, and the two uncertain points (the `?` key reaching
the page from the menu, and the width of the bar at 500 pixels) are proven by a test rather than left
open.
