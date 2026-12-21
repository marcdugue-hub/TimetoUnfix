# help-dialog Specification

## Purpose

Gives the user, inside the application, the two things that were only in the repository: how the
editor is driven (every keyboard combination and every gesture, grouped by task, named for the
platform) and what the application owes to others (the licenses and credits of its code, its
content, its fonts, its faces and its pictograms), with the version of the application.

## Requirements

### Requirement: The Help dialog opens from the top bar and from the question mark key

The system SHALL show a modal Help dialog that can be opened three ways and always shows the same
content: with the Help button of the File group of the top bar (see `icon-toolbar`), with the
Help entry of the application menu of the desktop app (see `desktop-shell`), and with the `?` key.
The `?` key SHALL open the dialog only when no shape is open for editing and no dialog is open; a
`?` typed while a shape is open SHALL stay in the text of that shape and SHALL open nothing. The
dialog SHALL be named "Help" in English and "Aide" in French (see `i18n`), and its Help button SHALL
carry the same name in the language of the interface. Opening the dialog SHALL NOT change the
document, the selection, the armed tool, the camera or the history. The Help button is a control of
the page, so a press on it ends a shape that is open for editing exactly as a press on any other
control of the page does (see `rich-text`). Only one dialog SHALL exist at a time: a second help
command while it is open SHALL change nothing.

#### Scenario: The Help button opens the dialog

- **WHEN** the board is opened and the user presses the Help button of the File group
- **THEN** the Help dialog is shown, it is named "Help", and it holds the Shortcuts tab and the Licenses and credits tab

#### Scenario: The question mark key opens the dialog

- **WHEN** the board is opened, no shape is open for editing and no dialog is open, and the user presses the `?` key
- **THEN** the Help dialog is shown on the Shortcuts tab

#### Scenario: A question mark typed in a text stays in the text

- **WHEN** a post-it is open for editing and the user types `?`
- **THEN** no dialog is shown and the post-it holds the character `?`

#### Scenario: A question mark does not open a second dialog

- **WHEN** the Help dialog is open and the user presses the `?` key
- **THEN** exactly one dialog is shown and it stays on the tab it was showing

#### Scenario: Opening the dialog leaves the session as it is

- **WHEN** a shape is selected, a creation tool is armed and the user presses the Help button
- **THEN** the shape is still selected, the tool is still armed, the document and the history are unchanged, and the dialog is shown

### Requirement: The Help dialog is modal and leaves the board and its history untouched

The system SHALL make the Help dialog modal: while it is open, a press on the board SHALL NOT reach
it and SHALL change neither the selection nor the document, and the keys and the clipboard events of
the board SHALL NOT act on the board or on its history. The dialog SHALL be closed by Escape and by
its close button, named "Close" in English and "Fermer" in French, and by nothing else. The focus
SHALL stay inside the dialog while it is open — Tab from its last control SHALL reach its first one
and Shift and Tab from its first SHALL reach its last — and closing the dialog SHALL put the focus
back on the Help button of the File group, whatever opened it. Opening and closing the dialog
SHALL add no undo step and SHALL change nothing in the document, the selection or the history.

#### Scenario: Escape closes the dialog

- **WHEN** the Help dialog is open and the user presses Escape
- **THEN** the dialog is closed, the focus is on the Help button, and the document and the history are unchanged

#### Scenario: The close button closes the dialog

- **WHEN** the Help dialog is open and the user presses its close button
- **THEN** the dialog is closed and the focus is on the Help button

#### Scenario: The focus stays inside the dialog

- **WHEN** the Help dialog is open and the user presses Tab until the last control of the dialog has the focus and then Tab again
- **THEN** the focus is on the first control of the dialog, and Shift and Tab from it reaches the last one

#### Scenario: The keyboard of the board does nothing while the dialog is open

- **WHEN** a shape is selected, the Help dialog is open and the user presses Delete and then the select-all shortcut
- **THEN** the shape is still selected, the document and the history are unchanged, and the dialog is still open

#### Scenario: A press on the board does not reach it while the dialog is open

- **WHEN** the Help dialog is open and the user presses the empty board
- **THEN** the selection is unchanged, the dialog is still open and no shape was created

#### Scenario: The dialog adds no undo step

- **WHEN** the user opens the Help dialog, presses its two tabs and closes it, and then presses the undo shortcut
- **THEN** the document and the history are as they were before the dialog was opened, with no step for the dialog

### Requirement: The Help dialog holds two tabs

The system SHALL show the content of the dialog in two tabs, named "Shortcuts" and "Licenses and
credits" in English and "Raccourcis" and "Licences et crédits" in French, in that order: the
Shortcuts tab first and selected when the dialog opens, and the Licenses and credits tab after it.
Each tab SHALL show one list and nothing of the other: the Shortcuts tab SHALL show the shortcut
groups and no credit, and the Licenses and credits tab SHALL show the credits and no shortcut group.
The tabs SHALL be operable with the keyboard: Tab SHALL reach the tab list, the left and right
arrows SHALL move the selection from one tab to the other, and the selected tab SHALL be exposed to
assistive technology. The dialog SHALL scroll the list of the selected tab when the window is too
short to show it all, and its tab list and its close button SHALL stay visible while it scrolls.

#### Scenario: The dialog opens on the Shortcuts tab

- **WHEN** the Help dialog is opened and then closed and opened again
- **THEN** the Shortcuts tab is selected and its groups are shown each time

#### Scenario: A press switches the tab

- **WHEN** the Help dialog is open and the user presses the Licenses and credits tab
- **THEN** the credits are shown, no shortcut group is shown, and pressing the Shortcuts tab shows the groups again

#### Scenario: The tabs work with the keyboard

- **WHEN** the Help dialog is open, the focus is on the Shortcuts tab and the user presses the right arrow key
- **THEN** the Licenses and credits tab is selected and the credits are shown

#### Scenario: The dialog scrolls in a short window

- **WHEN** the window is 400 pixels high, the Help dialog is open on the Shortcuts tab and the user scrolls to its end
- **THEN** the last command of the Files group is visible, and the tab list and the close button are still visible

### Requirement: The Shortcuts tab lists the commands in groups

The system SHALL show the commands of the editor on the Shortcuts tab as ten groups, in this
order, each with a heading and a list of rows made of a label and its keys: **Selection**: select
(click), add to the selection (Shift and a click), rectangle selection (a drag on the board), lasso
selection (Control and a drag), duplicate by drag (Alt and a drag), select all, group, ungroup,
lock or unlock (the accelerator, Shift and L, see `shape-lock`), delete and cancel the drag (Escape); **Camera**: pan in Trackpad mode (the wheel), zoom in Trackpad mode (Control and the wheel), zoom in Mouse mode (the wheel), choose the navigation (a click on the Trackpad or Mouse button of the zoom controls, see `zoom-controls`), pan with the Hand (Space and a drag), pan with the middle button (a middle-button drag), zoom in (the accelerator and `=`), zoom out (the accelerator and `-`), zoom to 100 % (the accelerator and `0`), fit to content (Shift and 1), fit to the selection (Shift and 2), the Hand tool (H) and back to the selection tool (V), in that order (see `zoom-controls`, "The zoom shortcuts step and reset the zoom", and `board-interaction`, "Camera", "Space and a drag pan the board with a temporary Hand", "A middle-button drag pans the board", "Shift and 1 fits the content of the page", "Shift and 2 fits the selection", "The Hand tool pans the board with a primary drag" and "The Hand tool is left for the selection tool or a creation tool"); **Pages**: previous page (Page Up)
and next page (Page Down) (see `pages`, "Page Up and Page Down change the page"); **Presentation**:
start the presentation (the accelerator and Enter), next slide (Right, Down, Page Down, Space and a
click), previous slide (Left, Up, Page Up and Backspace), first slide (Home), last slide (End),
highlighter (H), erase the highlights (E) and end the presentation (Escape) (see `presentation`);
**History**: undo and redo; **Clipboard**: cut, copy, paste and duplicate; **Move**: move by one
step and move by ten steps; **Arrange**: bring to front (`]`), bring forward (Alt and `]`), send
backward (Alt and `[`), send to back (`[`) and open the context menu (a right click, Shift and F10,
the Menu key) (see `stacking-order`); **Text**: edit the text, bold, italic, underline, heading 1,
heading 2, heading 3, bullet list, align left, center, align right and finish editing; **Files**:
new, open, save, save as and export. The tab SHALL show these ten groups and no other of its own,
and every one of those commands SHALL have one row in its group, with no row without a label and no
row without keys. The rows, their labels and their keys SHALL come from one table of data of the
page, which the dialog SHALL map over, so that a command is documented once. The keys listed for a
command SHALL be the keys that the interface really applies to it: the keys of the Presentation
group SHALL come from the same table as the keys that the presentation applies.

#### Scenario: The seven groups follow one another in order

- **WHEN** the Help dialog is open on the Shortcuts tab
- **THEN** the seven groups Selection, Camera, History, Clipboard, Move, Text and Files follow one another in that order, with the Pages and the Presentation groups between Camera and History and the Arrange group between Move and Text, so that the tab shows Selection, Camera, Pages, Presentation, History, Clipboard, Move, Arrange, Text and Files, each with a heading and a list of rows

#### Scenario: Every command of the main groups has an entry

- **WHEN** the Help dialog is open on the Shortcuts tab
- **THEN** every command named in the groups of this requirement has one row, in the group of its task, and no group holds a row for a command that is not named there

#### Scenario: Every row shows a label and its keys

- **WHEN** the Help dialog is open on the Shortcuts tab
- **THEN** no row is empty, every row of the tab shows a label and a key or a gesture, and no two rows of the tab share the same label

#### Scenario: The Files group has a row for export
- **WHEN** the Help dialog is open on the Shortcuts tab
- **THEN** the Files group holds the rows new, open, save, save as and export, in that order, and the export row shows Cmd+Shift+X on macOS and Ctrl+Shift+X on another system

#### Scenario: The Pages group lists the page shortcuts
- **WHEN** the Help dialog is open on the Shortcuts tab
- **THEN** the Pages group comes right after the Camera group and holds two rows, previous page and next page, in that order, showing "Page Up" and "Page Down" on every system

#### Scenario: The Arrange group lists the stacking shortcuts
- **WHEN** the Help dialog is open on the Shortcuts tab
- **THEN** the Arrange group comes right after the Move group and holds five rows, bring to front, bring forward, send backward, send to back and open the context menu, in that order, showing "]", "Alt+]", "Alt+[", "[" and "Right click, Shift+F10, Menu" on every system

#### Scenario: The Presentation group lists the presentation keys
- **WHEN** the Help dialog is open on the Shortcuts tab in English
- **THEN** the Presentation group comes right after the Pages group and holds eight rows, in that order: start the presentation showing "Cmd+Enter" on macOS and "Ctrl+Enter" on another system, next slide showing "Right, Down, Page Down, Space, Click", previous slide showing "Left, Up, Page Up, Backspace", first slide showing "Home", last slide showing "End", highlighter showing "H", erase the highlights showing "E", and end the presentation showing "Escape"

#### Scenario: The Selection group lists the lock shortcut
- **WHEN** the Help dialog is open on the Shortcuts tab in English
- **THEN** the Selection group holds the row lock or unlock between ungroup and delete, showing "Shift+Cmd+L" on macOS and "Shift+Ctrl+L" on another system

#### Scenario: The Camera group lists the navigation gestures
- **WHEN** the Help dialog is open on the Shortcuts tab in English
- **THEN** the Camera group holds thirteen rows, in that order: pan in Trackpad mode showing "Wheel", zoom in Trackpad mode showing "Control+Wheel", zoom in Mouse mode showing "Wheel", the navigation choice showing "Click" with a label that names the Trackpad and Mouse buttons at the bottom right, pan with the Hand showing "Space+Drag", pan with the middle button showing "Middle drag", zoom in, zoom out, zoom to 100 %, fit to content, fit to the selection, the Hand tool showing "H", and back to the selection tool showing "V" on every system

#### Scenario: The Camera group lists the zoom and fit shortcuts
- **WHEN** the Help dialog is open on the Shortcuts tab in English, on macOS and then on another system
- **THEN** the rows between the middle-button row and the Hand row show "Cmd+=", "Cmd+-", "Cmd+0", "Shift+1" and "Shift+2" on macOS, and "Ctrl+=", "Ctrl+-", "Ctrl+0", "Shift+1" and "Shift+2" on another system, in that order

### Requirement: The shortcut keys are the ones of the platform

The system SHALL name the accelerator key of the platform in the rows of the Shortcuts tab: "Cmd"
on macOS and "Ctrl" on every other system, in the combination of the row. The physical Control key
that starts a lasso SHALL be written "Control" on every platform, since it is not the accelerator
key and Cmd does not draw a lasso on macOS. The other keys SHALL keep the name written on them:
Shift, Alt, Escape, Delete, Backspace, Enter, Space, Home, End, Page Up, Page Down, F10, Menu, the
four arrows, the two brackets `]` and `[`, the letters, and the names of the mouse gestures (click,
right click and drag). Save As SHALL show the accelerator key with Shift, redo SHALL show the
combinations that its platform really applies, and the start of the presentation SHALL show the
accelerator key with Enter. The keys shown SHALL be those of the table of the requirement above,
rendered for the platform of the session, and the table SHALL be checked against the bindings of the
key handler of the page, of the presentation and of the core.

#### Scenario: The accelerator reads Cmd on macOS and Ctrl elsewhere

- **WHEN** the Help dialog is open on the Shortcuts tab
- **THEN** the row of select all shows "Cmd+A" on macOS and "Ctrl+A" on another system, and no row of the tab shows the other spelling of the accelerator

#### Scenario: The Control key of the lasso stays Control

- **WHEN** the Help dialog is open on the Shortcuts tab of a macOS session
- **THEN** the row of the lasso shows "Control" and its keys hold no "Cmd"

#### Scenario: Redo shows the combinations of its platform

- **WHEN** the Help dialog is open on the Shortcuts tab
- **THEN** the redo row shows Shift and the accelerator key with Z on macOS, and the same combination with Z and the accelerator key with Y on another system

#### Scenario: The page keys keep their names

- **WHEN** the Help dialog is open on the Shortcuts tab, on macOS and then on another system
- **THEN** the row of the previous page shows "Page Up" and the row of the next page shows "Page Down" both times, with no accelerator key

#### Scenario: The stacking keys keep their names
- **WHEN** the Help dialog is open on the Shortcuts tab, on macOS and then on another system
- **THEN** the row of bring forward shows "Alt+]" and the row of the context menu shows "Right click, Shift+F10, Menu" both times, with no accelerator key

#### Scenario: The presentation keys keep their names
- **WHEN** the Help dialog is open on the Shortcuts tab, on macOS and then on another system
- **THEN** the row of the next slide shows "Space" and the rows of the first and the last slide show "Home" and "End" both times, with no accelerator key, and the row of the start of the presentation shows the accelerator of the platform with "Enter"

### Requirement: The Licenses tab credits every part of the application

The system SHALL show, on the Licenses and credits tab, one credit per part of the application, in
this order, each with its name, its author or source, its license and a link: the application,
"TimeToUnfix", by "Marc Dugué, Le sens de l'IA", under "MIT OR Apache-2.0", linking to
`https://github.com/marcdugue-hub/TimetoUnfix`; the unFIX content and diagram conventions, by
"unFIX / M3K", under "CC BY-NC-SA", linking to `https://unfix.com/`; the official unFIX cards bundled for the cards dialog
(see `unfix-cards`), named "Official unFIX cards", by "unFIX / M3K (© M3K)", under "CC BY-NC-SA", linking to
`https://unfix.com/`; the fonts Inter, Lora, Caveat
and JetBrains Mono, from `@fontsource`, under "SIL OFL 1.1", linking to `https://fontsource.org/`;
the font of the Google sign-in button, "Roboto", from `@fontsource`, under "SIL OFL 1.1", linking to
`https://fontsource.org/fonts/roboto`; the font of the Microsoft sign-in button, "Selawik", from
"Microsoft", under "SIL OFL 1.1", linking to `https://github.com/microsoft/Selawik`;
the avatars, "Fluent Emoji", from Microsoft, under "MIT", linking to
`https://github.com/microsoft/fluentui-emoji`; the pictograms of Lucide, under "ISC", linking to
`https://lucide.dev/`; the pictograms of Tabler Icons, under "MIT", linking to
`https://tabler.io/icons`; and the drawings of the project, from "TimeToUnfix", under "MIT", linking
to `https://github.com/marcdugue-hub/TimetoUnfix`. These ten SHALL be the credits of the tab
today, and no credit SHALL name a license that the repository does not hold (see `assets/README.md`,
`assets/pictos/README.md`, `assets/fonts/selawik/LICENSE.txt`, `package.json` and `unfix/10-sources-et-limites.md`). The credits SHALL
come from one table of data of the page, so that a later part of the application adds one entry.
The names of the licenses, the authors, the sources and the links SHALL NOT change with the
language of the interface; the words around them SHALL follow it.

#### Scenario: The Licenses tab lists every credit

- **WHEN** the Help dialog is open on the Licenses and credits tab
- **THEN** the tab shows exactly ten credits, in this order: the application, the unFIX content and diagram conventions, the official unFIX cards, the fonts, Roboto, Selawik, the avatars, Lucide, Tabler Icons and the drawings of the project

#### Scenario: Each credit names its license and its source

- **WHEN** the Help dialog is open on the Licenses and credits tab
- **THEN** each of the ten credits shows its name, its author or source and its license, and no field of a credit is empty

#### Scenario: The application credit names its author and its license

- **WHEN** the Help dialog is open on the Licenses and credits tab
- **THEN** the first credit is named "TimeToUnfix", its author is "Marc Dugué, Le sens de l'IA" and its license is "MIT OR Apache-2.0"

#### Scenario: The unFIX credit names unFIX and its license

- **WHEN** the Help dialog is open on the Licenses and credits tab
- **THEN** the credit of the content and diagram conventions names "unFIX / M3K" and the license "CC BY-NC-SA"

#### Scenario: The fonts credit names the four fonts

- **WHEN** the Help dialog is open on the Licenses and credits tab
- **THEN** the credit of the fonts names Inter, Lora, Caveat and JetBrains Mono, and the license "SIL OFL 1.1"

#### Scenario: The avatars credit names Fluent Emoji

- **WHEN** the Help dialog is open on the Licenses and credits tab
- **THEN** the credit of the avatars names "Fluent Emoji" and the license "MIT"

#### Scenario: The pictograms credit names Lucide, Tabler and the drawings of the project

- **WHEN** the Help dialog is open on the Licenses and credits tab
- **THEN** one credit names Lucide under the license "ISC", one names Tabler Icons under the license "MIT", and one names the drawings of the project under the license "MIT"

#### Scenario: The credits do not change with the language

- **WHEN** the Help dialog is open on the Licenses and credits tab in French and then in English
- **THEN** the ten names, authors or sources, licenses and links are written the same way in both languages

#### Scenario: The cards credit names the cards and their license

- **WHEN** the Help dialog is open on the Licenses and credits tab
- **THEN** the third credit is named "Official unFIX cards", its source is "unFIX / M3K (© M3K)" and its license is "CC BY-NC-SA"

#### Scenario: The sign-in fonts credits name Roboto and Selawik

- **WHEN** the Help dialog is open on the Licenses and credits tab
- **THEN** the fifth credit is named "Roboto", its source is "@fontsource" and its license is "SIL OFL 1.1", and the sixth is named "Selawik", its source is "Microsoft" and its license is "SIL OFL 1.1"

### Requirement: The credits open their links outside the application

The system SHALL give every credit of the Licenses and credits tab one link to the address of its
source, and pressing it SHALL open that address outside the application through the host adapter,
SHALL leave the page on the editor with the dialog open, and SHALL NOT open an application window.
The address opened SHALL be the one of the credit, over `https`, and the shell SHALL open nothing
else (`desktop-shell`).

#### Scenario: A link opens outside the page

- **WHEN** the Help dialog is open on the Licenses and credits tab and the user presses the link of the unFIX credit
- **THEN** the address `https://unfix.com/` is opened outside the application, the page still shows the editor with the dialog open, and no application window was opened

#### Scenario: Every credit has its own link

- **WHEN** the Help dialog is open on the Licenses and credits tab
- **THEN** each of the ten credits holds one link, and the links are the ten addresses of the credits (the unFIX content and the official cards share the address of the publisher)

### Requirement: The dialog shows the version of the application

The system SHALL show the version of the application in the Help dialog, on both tabs, next to the
name of the product, **TimeToUnfix**, as the version written in `package.json`, with no version of the
document and no other number. The dialog
SHALL name the version in the language of the interface.

#### Scenario: The version is the one of the application

- **WHEN** the Help dialog is open on the Shortcuts tab
- **THEN** it shows the version of `package.json` once, and the Licenses and credits tab shows the same version

#### Scenario: The version is shown with the product name

- **WHEN** the Help dialog is open on the Shortcuts tab and then on the Licenses and credits tab
- **THEN** the line of the version starts with `TimeToUnfix` on both tabs, and no text of the dialog says `unFIX board`
