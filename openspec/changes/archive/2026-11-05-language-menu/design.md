# Design

## Context

See `proposal.md` for the motivation and `specs/` for the requirements. The state this change builds on:

- **The language today.** The language of a window is resolved by the gateway from the document (`language`, optional, `fr` or `en`) with the host locale as fallback (`BoardGateway.readLanguage`, decision 0041). `BoardGateway.setLanguage(code)` sends one `setDocumentLanguage` input, which is **not an undo step** and **marks the document modified** through the history snapshot of the settings and the language (decision 0042, `undo-redo`, "A change of the language marks the document"). It then tells the shell through `HostAdapter.setDocumentLanguage`, the shell remembers it per window (`electron/registry.ts`) and `refreshMenu` rebuilds the menu in the language of the focused window's document. All of this stays as it is: this change adds two ways to call `setLanguage` and removes the third.
- **The control to remove.** `LanguageCommand` (`kind: 'language'`) is the first entry of `DISPLAY_COMMANDS` in `src/app/topBar.ts`; `LanguageControl` and the separator after it are drawn in `src/app/Toolbar.tsx`; the pictogram is `ui-language`, the label `toolbar.language`, the test ids `language-button`, `language-menu` and `language-option-<code>`.
- **The application menu.** `electron/menu-template.ts` builds the menu as pure data; the View menu exists today only in an unpackaged application (`devToolsAllowed`) and holds the developer tools entry. A menu entry that has a key presses that key in the focused window (`pressKeyInFocusedWindow`, decisions 0017 and 0018, "M1"); the entries Help and Open Recent are the only ones that do something else.
- **The preload.** `electron/preload.ts` exposes exactly the functions of `HostAdapter` as a frozen `window.ttufx`; the channel names are repeated in the preload and compared with `electron/ipc.ts` by `ipc.test.ts`. Decision 0018 removed the main-to-page channel: "it returns with the first command that has no key". The language entry is that command.
- **The Properties dialog.** `src/app/properties/PropertiesDialog.tsx` is a native `<dialog>` opened with `showModal()`; Apply is the only write (`onApply` → `gateway.setProperties`), Cancel and Escape write nothing. While a `dialog[open]` exists the gateway ignores the keyboard of the board.

## Goals / Non-Goals

**Goals:**

- Two entries, one effect: the View menu of the desktop app and the Properties selector end in the same gateway call, so the document, the file, the interface, the menu, the legend and the dialogs of the shell follow whichever was used.
- A command channel that is small, typed, closed and validated on both sides, so that the next menu command without a key is one more member of a union and not a new mechanism.
- The web build keeps a way to change the language, without a native menu.

**Non-Goals:**

- No other menu command moves to the channel: commands with a key keep pressing their key (decision 0017, M1).
- No "automatic" language entry, no third language, no change to the rule that a document records a language only when the user chose one, no change to the format (`document-file`, version 1).
- No change to the core, the history or the file codec. No new keyboard shortcut for the language.
- No change to `help-dialog` (it does not mention the control) and no change to `unfix/` or to unFIX semantics (the `unfix-model` skill was loaded: nothing here depends on it, the terms View, Language, English and Français are not unFIX terms).

## Decisions

### D1: The channel is `webContents.send`, a typed union, exposed as `HostAdapter.onCommand`

- **Shell.** One channel name, `ttufx:command` (`CHANNELS.command`), main to page. The payload is a `HostCommand`, a union with one member today: `{ name: 'setLanguage', language: 'en' | 'fr' }`. `electron/ipc.ts` gets `parseHostCommand(value): HostCommand | undefined` (closed list of names, exact keys, the argument checked with `parseLanguage`, any extra field refuses the command) and a `sendCommand(window, command)` that sends only what `parseHostCommand` accepts, to **one** window, and does nothing when the window is missing or destroyed. The menu builds the command from the item that was chosen (a constant per item), never from a value that came from the page.
- **Preload.** One new function, `onCommand(listener)`: it registers `ipcRenderer.on(CHANNELS.command, …)`, calls `listener(payload)` with the payload only (never the IPC event), ignores a `listener` that is not a function, and returns a function that removes the handler. It is one more function of `HostAdapter`, so "exactly the functions of `HostAdapter`" still holds and the object stays frozen; `e2e-desktop/isolation.spec.ts` and `ipc.test.ts` list the new name. The preload does not interpret the payload: the page does, because the page is the one that acts.
- **Page.** `HostAdapter` gets `onCommand(listener: (command: HostCommand) => void): () => void`. The desktop host wraps `window.ttufx.onCommand` and passes the payload through `parseHostCommand` of `src/host/index.ts`, next to `HostCommand` and `HostAdapter` (the same rules, repeated because the page and the shell share nothing, `src/layering.test.ts`); a payload that does not parse is dropped silently. The web host returns a function that does nothing: no menu, no command. `BoardPage` subscribes in an effect and calls `gateway.command(command)`.
- **Gateway.** `BoardGateway.command(command: HostCommand)` is a `switch` on `command.name`; `setLanguage` calls the existing `setLanguage(code)` unless a `dialog[open]` exists (a modal dialog owns the window, as for the keyboard; `i18n` already says the language is switched with the dialog closed). The `switch` is exhaustive on the union, so a new command is a compile error until it is handled.
- **Why not key injection.** A menu command with no key has no key to press. Inventing a key (for example Cmd+Shift+L) would add a shortcut that nobody asked for, that Help would have to list, and that the web build would have to answer. Decision 0017 already named this case as the one for the channel.
- **Why not `executeJavaScript` or `postMessage`.** Both let the shell run or send free-form data into the page; the typed union with `parseHostCommand` on both sides is the narrowest shape that does the job.
- **Alternatives considered.** (a) A generic `gateway.command(name: string, args: unknown)`: rejected; the brief says "or the cleanest equivalent", and a union with a switch keeps the compiler on the list of commands. (b) One channel per command: rejected; the preload would grow with each command and the isolation list with it. The record of the choice is the new decision `docs/decisions/0059-language-menu.md`.

### D2: The View menu is always there; the radio check is the language in use

- `menuTemplate` gets two options: `language: MenuLanguage` (the language of the window that has the focus, which the shell already computes in `refreshMenu` as `menuLanguage(hostLocale, languageOf(focused))`) and `chooseLanguage(code)`; and `hasWindow: boolean`. The View menu is built for every build: first the **Language** submenu with `{ id: 'language-en', type: 'radio', label: 'English', checked: language === 'en' }` and `{ id: 'language-fr', type: 'radio', label: 'Français', checked: language === 'fr' }`, both `enabled: hasWindow`; then, when `devToolsAllowed(packaged)`, a separator and the developer tools entry. The submenu label and the View label come from `electron/labels.ts` (`language`: "Language" / "Langue"; `view` exists). The two item names are constants, not label-table entries, because a language is always written in its own words.
- **Checked means the language in use**, not "the language the document records": a document that records none and a host that is French check "Français", as the interface is French. This is what the owner wants the menu to show ("show the current language checked") and it is what `refreshMenu` already knows.
- **The check must not lie.** A native radio item flips when it is clicked, whatever the page does with the command, and the page may ignore it (a modal dialog is open). So the click handler, after sending the command, forces one rebuild of the menu (`refreshMenu(undefined, { rebuild: true })`): the menu goes back to the language in use, and the usual rebuild that follows `setDocumentLanguage` moves the check if the page did change language. The rebuild is pure data and opens nothing (the existing contract). The existing early return in `refreshMenu` (same language, nothing to do) is bypassed by `rebuild`, as for the recent files.
- **Which window.** The click receives the window the menu was used from; the shell uses it, else the focused window, else nothing. With no window the items are disabled, and macOS rebuilds the menu when the last window closes (existing behavior), so the template needs only `hasWindow`.
- **Unpackaged only: developer tools.** Unchanged, moved below the submenu behind a separator.

### D3: The Properties selector is a native `<select>`, written by Apply, only when it changed

- A labelled `<select>` (`data-testid="properties-language"`) with two `<option>`s, English and Français (their own names from `LANGUAGES`, `src/i18n/index.ts`), placed between Author and Description. A native `<select>` is keyboard-operable, announces its label, and needs no new focus management in the dialog's Tab wrap.
- `PropertiesDialog` receives `language: Language` (the language of the window, which `BoardPage` already holds) and starts the selector at it every time the dialog opens. `onApply` receives `language` **only when the selector differs from the language shown at opening**. `BoardPage.applyProperties` calls `gateway.setProperties(values)` and then `gateway.setLanguage(code)` when given; neither pushes an undo step. This rule is what keeps "the application never invents a language": a document that records none, with a French host, shows "Français" and an Apply that left it alone writes nothing.
- **Why on Apply and not at once.** Every other control of the dialog is written by Apply and discarded by Cancel and Escape; a selector that acted at once would change the dialog's own words under the user's fingers and would make Cancel lie. The brief asks the selector to "change the language of the document"; Apply does, in the same gesture as the other fields. After Apply the dialog is closed, as `i18n` requires ("the language is switched with the dialog closed"), and opens in the new language.
- **Alternative rejected: two radio buttons.** Same behavior, more room, no benefit; a select scales to a third language if the owner ever asks.

### D4: Removing the control

- `LanguageCommand` leaves `src/app/topBar.ts`; `DisplayCommand` is `DisplaySwitch | DisplayButton`. `Toolbar.tsx` drops `LanguageControl`, the separator rule that followed it, and the `onLanguage` and `language` props that only it used (the page keeps `language` for translation). `toolbar.language` leaves both dictionaries; `properties.language` ("Language" / "Langue") is added. The `ui-language` pictogram, its key in `src/app/icons/keys.ts` and its row in `assets/pictos/README.md` go if nothing else draws them (`rg` at apply time; if something does, only the Toolbar use goes).
- **Bar width.** The one-row width of the bar (decision 0049: 580 px) drops by the width of the removed button and its separator, about 50 px; the existing scenarios (side by side at 620 by 360, wrapped at 500 by 360) must still hold. A measure at apply confirms it; if the Display group now fits at 500, the scenario's width moves to the new threshold with the reason in the commit.

### D5: Tests that named the control move to Properties; one helper

- `e2e/helpers/properties.ts` gets `chooseLanguage(page, code)`: open Properties, choose the option of the selector, press Apply, wait for the dialog to close. Every spec that pressed `language-button` (`i18n`, `icon-toolbar`, `base-toolbar`, `text-style`, `board-interaction`, `undo-redo`, and `e2e/helpers/gestures.ts`) calls it. These are edits with the same intention (the user changes language), reason in the commit message. The scenario "An arrow press with a menu open leaves the board alone" uses the zoom menu (`zoom-level`, `zoom-option-<n>`), which has the same focus and arrow behavior; its name does not change.
- `e2e-desktop/locale.spec.ts` and `e2e-desktop/export.spec.ts` choose the language with the menu through `chooseMenuItem(app, 'language-en' | 'language-fr')` of `e2e-desktop/helpers/menu.ts`. A new `e2e-desktop/view-menu.spec.ts` covers the View menu requirements.
- **Scenario names.** OpenSpec refuses a MODIFIED requirement that drops a scenario (repeated in `lifecycle-badges`, `base-hit-shadows`). In `icon-toolbar` two requirements had a scenario or five whose name states the removed button, so they are `REMOVED` and `ADDED` again under new names: "The top bar holds a File group and a Display group of switches" and "The remaining toolbar commands keep their behavior". The e2e describe blocks of those two names in `e2e/icon-toolbar.spec.ts` are renamed (and `e2e-desktop/toolbar.spec.ts` for the second); every other scenario keeps its name and its test. In the other specs every scenario keeps its name and only its wording moves from "the language control" to the two entries.

### D6: What the apply step must not change

- The core, the `.ttufx` codec, the `language` field and its normalization, the history, `HostAdapter.setDocumentLanguage` and the registry: untouched. A parity fixture must not change; none records the control (inputs are `setDocumentLanguage`, which the Properties selector and the command still send).
- The menu words and the labels of `electron/labels.ts` remain a copy of the page's rule for the choice of language (`languageFor`).

## Risks / Trade-offs

- **A native radio flips on click even when the page ignores the command** → forced menu rebuild after each click (D2), covered by "A language chosen under a modal dialog changes nothing".
- **A menu click can race a window that is closing** → `sendCommand` checks that the window exists and is not destroyed, and does nothing otherwise (the usual guard of the shell).
- **The preload gains a function that receives data from main** → it forwards the payload and nothing else, never the IPC event; the page validates; only the main process can `send` to a renderer; the isolation spec keeps the exact key list and the frozen object.
- **Existing tests are numerous** (about 40 uses of the old test ids) → one helper, edits with the same intention, and a repository search at the end of apply for `language-button`, `language-menu` and `language-option` that must return nothing.
- **A user on the web build who liked one-click language** → one more click and an Apply; the owner chose this (brief). The Properties button is in the File group, at the top left.
- **The bar may fit on one row at 500 px** → see D4; measured at apply.

## Migration Plan

No data migration: the `language` field and its rules do not change, an older file opens as before. The removal of the button needs no deprecation. Rollback is a revert of the change; no file written by this version differs from one written before.

## Open Questions

None that change the specs or the tasks. The choice of the number of the decision record (0058 is the next free one at the time of writing) is made at apply time by listing `docs/decisions/`.
