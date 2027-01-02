# 0059 — The language in the View menu and in Properties, and a typed command channel

- **Date**: 2026-11-05
- **Status**: Accepted (owner's brief of issue #128)
- **Change**: `language-menu` (issue #128)
- **Builds on** 0017 and 0018 (menu commands are key presses; the main-to-page channel was removed
  "until the first command that has no key"), 0041 and 0042 (the language of the document, not an
  undo step, marks the document modified) and 0049 (the width of the top bar)

## Context

The language is a property of the document. The owner removed the language button from the top bar
and wants the language chosen in the application menu (View, then Language) and in the Properties
dialog, the latter so that the web build, which has no native menu, keeps a way to change it. A
menu entry for a language has no key to press: it is the first command that needs a channel from
the shell to the page.

## Decisions

1. **A closed, typed command channel (D1).** `ttufx:command`, main to page, payload `HostCommand`,
   a union with one member today, `{ name: 'setLanguage', language: 'en' | 'fr' }`. The shell
   (`electron/ipc.ts`: `parseHostCommand`, `sendCommand`) and the page (`src/host/index.ts`:
   `parseHostCommand`) both check name, exact keys and argument; an unknown name, a bad argument or
   an extra field is dropped with no message. The shell builds the command from the chosen menu item
   (a constant), never from anything the page sent, and sends to one window only (the window of the
   click, else the focused one). A command carries no path, no bytes, no free text. *Rejected*:
   injecting an invented key (a shortcut nobody asked for, to list in Help and to answer in the
   web build); `executeJavaScript` or `postMessage` (free-form data into the page); one channel per
   command (the preload and its isolation list would grow with each command).
2. **One more function of the host adapter (D1).** `HostAdapter.onCommand(listener)` returns a
   remover; the preload exposes `onCommand` (it registers `ipcRenderer.on`, passes the payload and
   never the IPC event, ignores a listener that is not a function), so the preload still exposes
   exactly the functions of `HostAdapter`, frozen. The web host never delivers a command.
   `BoardPage` subscribes in an effect and calls `BoardGateway.command(command)`: an exhaustive
   `switch` on the union (a new command is a compile error until handled) that ignores a command
   while a `dialog[open]` exists, as the board ignores the keyboard under a modal dialog.
3. **The View menu exists in every build (D2).** Its first entry is the Language submenu with two
   radio items, `language-en` ("English") and `language-fr` ("Français"), named in their own words
   whatever the menu language (constants, not label-table entries); the checked one is the
   language in use by the focused window (the document's, else the host's). The developer tools stay
   after a separator, unpackaged only. The items are disabled without a window (macOS).
4. **The radio check must not lie (D2).** A native radio flips on click whatever the page does with
   the command (a modal dialog may ignore it). After sending the command, `chooseLanguage` forces one
   `refreshMenu(undefined, { rebuild: true })`: the menu goes back to the language in use, and the
   rebuild that follows `setDocumentLanguage` moves the check when the page did change language.
5. **The Properties selector is written by Apply, and only when it moved (D3).** A native labelled
   `<select>` (English, Français) between Author and Description, started at the language of the
   window each time the dialog opens. `onApply` carries `language` only when the selector differs
   from the language shown at opening, so a document that records none still records none after an
   unrelated Apply. `BoardPage.applyProperties` calls `setProperties` then `setLanguage`. Neither is
   an undo step; the document is marked modified as for any change of language (0042, unchanged).
   *Rejected*: a selector that acts at once (it would change the words of the dialog under the
   user's fingers and make Cancel lie).
6. **The control leaves (D4).** `LanguageCommand`, `LanguageControl`, its separator, the
   `toolbar.language` key, the `ui-language` pictogram (file, key, README row) are removed;
   `properties.language` ("Language" / "Langue") is added. In `icon-toolbar` two requirements are
   removed and added again under new names ("The top bar holds a File group and a Display group of
   switches", "The remaining toolbar commands keep their behavior") because the former validator refused a
   MODIFIED requirement that drops a scenario; the e2e describe blocks follow.
7. **Width of the bar, measured at apply (D4).** With the button and its separator gone, the File
   group is 226 px and the Display group 298 px wide: one row needs 12 + 226 + 8 + 298 + 12 = 556
   px. The scenarios at 620 by 360 (one row) and 500 by 360 (wrapped) both still hold (a window of
   540, 520, 500 and 480 px wraps), so their widths did not move.
8. **Tests (D5).** `chooseLanguage` (e2e helper) now goes through Properties; the desktop specs use
   `chooseMenuItem(app, 'language-fr')`. A scenario that switches language with something open (a
   text, a palette, a font menu) cannot do it through a modal dialog, which closes those things; it
   delivers the command of the View menu in the web build through a minimal `window.ttufx`
   installed before load (`installHostCommands`, `sendLanguageCommand`). The Export dialog
   scenarios, which switched behind an open modal dialog, replace the document through the test
   hook with the same one recording the language.

## Consequences

- The next menu command without a key is one more member of `HostCommand`, one more `case` in
  `BoardGateway.command`, and its own tests; no new mechanism.
- The web build changes language in two steps (Properties, Apply), and a text open for editing
  closes when the dialog opens: the owner chose this.
- Nothing changes in the core, the codec, the history or the format (version 1).
