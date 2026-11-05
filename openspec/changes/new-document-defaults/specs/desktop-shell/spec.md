## ADDED Requirements

### Requirement: The menu follows the language of the document of the focused window, English by default

The page SHALL tell the shell the language that the document of its window records, or nothing when
the document records none, through one function of the host adapter, and the shell SHALL remember it
for the window that asked, as it remembers the title of that document. The application menu SHALL be
written in the language that the document of the focused window records, and in English when that
window records none, with the two tables of `electron/labels.ts` and the same rule as the page
(`i18n`: the locale of the host chooses nothing). The shell
SHALL rebuild the menu when the focused window changes and when the document of the focused window
changes its language, so that each window shows the menu of its own document and two windows SHALL
show two menus in turn as the focus moves between them. When the application has no window — which
macOS allows (see "The application outlives its windows on macOS") — the menu SHALL be written in
English, and it SHALL be rebuilt in English when the last window closes, whatever the language the
closed window recorded and whatever the locale of the host. A call
whose argument is neither `null` nor one of the two codes `fr` and `en`, and a call that does not
come from the page of the application, SHALL be ignored, as every call of the preload is
(`electron/ipc.ts`). Rebuilding the menu SHALL open no window, change no document, add no undo step
and read or write no file.

#### Scenario: A French host gives an English menu and page
- **WHEN** the application starts on a host whose locale is French, on a window whose document records no language
- **THEN** the menu entries File, Edit, Open, Save, Save As, Undo, Redo and Duplicate are written in English and the controls of the page are in English

#### Scenario: Another locale gives English
- **WHEN** the application starts on a host whose locale is German, on a window whose document records no language
- **THEN** the menu entries and the controls of the page are in English

#### Scenario: Desktop: the menu follows the language of the document
- **WHEN** in the desktop app on a host whose locale is French the user chooses Français in the Language submenu of the View menu of the window
- **THEN** the menu entries Open, Save, Save As, Undo, Redo and Duplicate are written in French, the page is in French, and no other window is opened

#### Scenario: Desktop: an opened file brings its menu language
- **WHEN** in the desktop app on a host whose locale is French the user opens a file whose document records French, and that new window has the focus
- **THEN** the menu is written in French, and it is written in English again when the first window, which records no language, takes the focus back

#### Scenario: Desktop: the menu of a window without a language is English
- **WHEN** in the desktop app on a host whose locale is French a window shows a document that records no language
- **THEN** the menu is written in English, and it is still in English after the user chooses English in the Language submenu of the View menu and the document records it

#### Scenario: Desktop: two windows show two menus in turn
- **WHEN** in the desktop app a window whose document records French and a window whose document records English are both open, and the focus moves from one to the other
- **THEN** the menu is written in French while the first window has the focus and in English while the second has it, and neither document changes

#### Scenario: macOS: the menu with no window speaks English
- **WHEN** in the desktop app on a macOS host whose locale is French a window whose document records French closes, and it was the last window
- **THEN** the application is still running and the menu is written in English

## MODIFIED Requirements

### Requirement: The File menu starts a new document

The system SHALL put a New command at the top of the File menu of the desktop app, before Open, with the accelerator `CmdOrCtrl+N` shown and not registered, in the pattern of the other commands (`electron/menu-template.ts`, with its test): the key goes to the page of the focused window, whose own handler opens the window, so New has one path and never opens two windows. Choosing the entry with the mouse SHALL press its key in the focused window. The entry SHALL be written "New" in English and "Nouveau" in French, like the other entries of the menu. The window it opens SHALL be a real application window, to which the shell hands no document and no file: it starts on the starting board of `starter-board`, the shell shows no native dialog for it, it is never blocked, and the window where the user asked stays as it is. Under the test hook, a window the shell opens without a document starts blank, and the New window follows that rule.

#### Scenario: New from the File menu opens a window

- **WHEN** in the desktop app the user chooses New in the File menu
- **THEN** a second application window opens on exactly one Strongly Aligned Base, no native dialog is shown, and the first window still shows its own document

#### Scenario: The File menu shows the accelerator of New

- **WHEN** the application menu is read
- **THEN** the first item of the File menu is New, it shows `CmdOrCtrl+N`, and it does not register its accelerator

#### Scenario: The French File menu names New

- **WHEN** the application starts on a host whose locale is French and the user chooses Français in the Language submenu of the View menu
- **THEN** the first entry of the File menu is written "Nouveau"

### Requirement: Windows are real windows that know their file

The system SHALL open a document in a new application window, to which the shell hands the document
without delay and without any dependence on a browser's popup rules, so that the answer is never
`blocked`. A file that an open window of the application already holds SHALL NOT be opened again:
the shell brings that window forward and opens nothing (see "A file is open in at most one window"),
and every other valid file SHALL open its own window. A new window that was not opened for a
document SHALL start on the starting board of `starter-board`, not on an empty document. When the
test hook is on, such a window SHALL start blank, so that a test controls its document from an
empty board. The title of a window SHALL name the title of its document when the document has one,
and otherwise its file, then the name of the application (see "The document title reaches the
window title"); a window is named after its file until its page gives it a title.

#### Scenario: Open gives a real window
- **WHEN** the user opens a valid file through the native dialog
- **THEN** a second application window shows the document of the file and the first window is
  unchanged

#### Scenario: A window is never blocked
- **WHEN** the user opens ten different valid files in a row
- **THEN** ten windows are opened, the alert for a blocked window is never shown, and each shows the
  document of its file

#### Scenario: A window opened without a document starts blank
- **WHEN** the application starts with the test hook on and no document
- **THEN** the window holds a new, empty document and its title is the name of the application

#### Scenario: A window opened without a document starts on the starting board
- **WHEN** the application starts normally, with no document and no test hook
- **THEN** the window holds the starting document of `starter-board`, one Strongly Aligned Base, and its title is the name of the application

#### Scenario: The title names the file
- **WHEN** a file named `plan.ttufx` is opened, and then saved as `other.ttufx`
- **THEN** the title of the new window names `plan.ttufx` after the open and `other.ttufx` after the save

### Requirement: Group and Ungroup reach the board from the Edit menu

The system SHALL add a Group command and an Ungroup command to the Edit menu of the desktop app, after Duplicate, with their accelerators shown and not registered, in the pattern of Undo and Redo (`electron/menu-template.ts`, with its test): the key goes to the page and the page's own handler runs, so a command has one path and never runs twice. The menu SHALL write them in French when the focused window records French and in English otherwise, like the other entries (see "The menu follows the language of the document of the focused window, English by default"). Choosing one with the mouse SHALL press its key in the focused window, so that it does exactly what the shortcut does, once, and each is one undoable step of the history of the board. While a shape is open for editing, the two commands belong to its text as the keys do.

#### Scenario: Group and Ungroup from the Edit menu
- **WHEN** two Crew bars are selected, the user chooses Group in the Edit menu, then chooses Ungroup
- **THEN** the two bars belong to one group after Group, the group is gone after Ungroup, and the history holds two steps

#### Scenario: The menu shows the accelerators of Group and Ungroup
- **WHEN** the application menu is read
- **THEN** the Group item shows `CmdOrCtrl+G` and does not register its accelerator, and the Ungroup item shows `Shift+CmdOrCtrl+G` and does not register its accelerator

#### Scenario: The French menu names Group and Ungroup
- **WHEN** the application starts on a host whose locale is French and the user chooses Français in the Language submenu of the View menu
- **THEN** the two Edit menu entries are written "Grouper" and "Dégrouper"

#### Scenario: A group command from the menu is one undo step
- **WHEN** the user chooses Group in the Edit menu for two selected bars and then presses undo once
- **THEN** the document holds no group and the two bars are free again

### Requirement: Select All reaches the board from the Edit menu

The system SHALL add a Select All command to the Edit menu of the desktop app, after Paste and before the separator that precedes Duplicate, with the accelerator `CmdOrCtrl+A` shown and not registered, in the pattern of the other commands (`electron/menu-template.ts`, with its test): the key goes to the page of the focused window, whose own handler selects every shape (see "Selecting every shape with the keyboard" in `board-interaction`), so the command has one path and never runs twice. Choosing the entry with the mouse SHALL press its key in the focused window, and it SHALL do exactly what the shortcut does, once, without adding an undo step. The entry SHALL be written "Select All" in English and "Tout sélectionner" in French, like the other entries of the menu, with the same rule of language as the page (`i18n`). While a shape is open for editing, the command SHALL belong to its text, as the key does.

#### Scenario: Select All from the Edit menu selects every shape

- **WHEN** in the desktop app the document holds two Bases and the user chooses Select All in the Edit menu
- **THEN** both Bases are selected and the history holds no step

#### Scenario: The menu shows the accelerator of Select All

- **WHEN** the application menu is read
- **THEN** the Select All item shows `CmdOrCtrl+A`, does not register its accelerator, and comes after Paste in the Edit menu

#### Scenario: The French Edit menu names Select All

- **WHEN** the application starts on a host whose locale is French and the user chooses Français in the Language submenu of the View menu
- **THEN** the entry is written "Tout sélectionner"

### Requirement: The Help menu opens the Help dialog

The system SHALL give the application menu a **Help menu**, last in the menu bar on every platform,
which holds one entry today. The entry SHALL be written "Help" in English and "Aide" in French, with
the same rule of language as the rest of the menu: English for a window whose document records no
language, and the menu of each window follows the language of its own window afterwards. Choosing the entry SHALL open the
Help dialog of `help-dialog` in the focused window, exactly as the Help button and the `?` key do,
once: in the pattern of the other commands (`electron/menu-template.ts`, with its test) the entry
SHALL send the `?` key to the page of the focused window, whose own handler opens the dialog, so the
command has one path and can never open two dialogs. The entry SHALL show no accelerator and SHALL
register none, since the `?` key is a character and not a combination. Choosing it SHALL open no
application window, SHALL leave the document, the selection and the history as they were, and SHALL
add no undo step.

#### Scenario: Help from the menu opens the dialog

- **WHEN** in the desktop app the user chooses Help in the Help menu
- **THEN** the Help dialog opens on the Shortcuts tab in the focused window, no other application window exists, and the document and the history are unchanged

#### Scenario: The Help menu is the last menu of the bar

- **WHEN** the application menu is read
- **THEN** a Help menu is the last menu of the bar, it holds one entry named "Help", and that entry shows no accelerator

#### Scenario: The French menu names Help

- **WHEN** the application starts on a host whose locale is French and the user chooses Français in the Language submenu of the View menu
- **THEN** the last menu of the bar is named "Aide" and its entry is written "Aide"

#### Scenario: The dialog of the menu is one dialog

- **WHEN** in the desktop app the user chooses Help in the Help menu twice
- **THEN** exactly one Help dialog is open in the window, and it stays on the tab it was showing

### Requirement: The application outlives its windows on macOS

On macOS the shell SHALL keep the application running when its last window closes, so that the menu
bar still answers, and it SHALL open a blank window — by the rule of a window opened without a
document (`starter-board`, or the blank window of the test hook) — when the user activates the
application with no window, as a click on its Dock icon does. The **New** command SHALL work with no
window: choosing it SHALL open a window on the starting board, exactly as it does with a window open.
A file handed to the application with no window SHALL open in a new window (see "A file handed to the
application opens in a window"), and an entry of the recent files SHALL too. Quitting SHALL still
work with no window, and SHALL quit at once when no document is modified. On Windows and Linux the
application SHALL still quit when its last window closes. Closing the last window SHALL NOT write a
file, SHALL NOT add an undo step and SHALL NOT change the document of that window, which the question
of "Closing a modified window asks" already protects.

#### Scenario: macOS: the last window closed keeps the application running

- **WHEN** in the desktop app on macOS the user closes the only window, whose document is not modified
- **THEN** no dialog is shown, the window is closed, and the application is still running with no window

#### Scenario: macOS: a Dock click opens a blank window

- **WHEN** the desktop app on macOS has no window and the system activates the application
- **THEN** one window opens, on the starting board (exactly one Strongly Aligned Base, in view) or blank under the test hook, and its title is the name of the application

#### Scenario: macOS: New works with no window

- **WHEN** the desktop app on macOS has no window and the user chooses New in the File menu
- **THEN** one window opens on exactly one Strongly Aligned Base, and no native dialog is shown

#### Scenario: macOS: a recent file opens with no window

- **WHEN** the desktop app on macOS has no window and the user chooses an entry of the Open Recent submenu
- **THEN** one window opens on the document of that file, and the application still holds one window

#### Scenario: Windows and Linux quit with the last window

- **WHEN** in the desktop app on Windows or on Linux the user closes the only window, whose document is not modified
- **THEN** the application has quit

### Requirement: The File menu opens the Export dialog

The system SHALL put an **Export** command in the File menu of the desktop app, immediately after Save As, with the accelerator `CmdOrCtrl+Shift+X` shown and not registered, in the pattern of the other commands (`electron/menu-template.ts`, with its test): the key goes to the page of the focused window, whose own handler opens the dialog, so the command has one path and never opens two dialogs. Choosing the entry with the mouse SHALL press its key in the focused window. The entry SHALL be written "Export" in English and "Exporter" in French, with the same rule of language as the rest of the menu. The shell has no knowledge of the content of the document, so the entry stays enabled whatever the document holds; on an empty document the page SHALL ignore the key (see `export`). Choosing it SHALL open no application window, SHALL change nothing in the document, the selection or the history, and SHALL add no undo step.

#### Scenario: Export from the File menu opens the dialog
- **WHEN** in the desktop app a window holds a Crew bar and the user chooses Export in the File menu
- **THEN** the Export dialog opens in the focused window, no other application window exists, and the document and the history are unchanged

#### Scenario: The File menu shows Export after Save As
- **WHEN** the application menu is read
- **THEN** the item that follows Save As in the File menu is Export, it shows `CmdOrCtrl+Shift+X`, and it does not register its accelerator

#### Scenario: The French File menu names Export
- **WHEN** the application starts on a host whose locale is French and the user chooses Français in the Language submenu of the View menu
- **THEN** the entry of the File menu is written "Exporter"

#### Scenario: The menu entry opens one dialog
- **WHEN** in the desktop app the user chooses Export in the File menu twice
- **THEN** exactly one Export dialog is open in the window

#### Scenario: The menu entry on an empty document does nothing
- **WHEN** in the desktop app the focused window holds no shape and the user chooses Export in the File menu
- **THEN** no dialog opens and no window is created

### Requirement: The View menu holds a Language submenu

The system SHALL give the application menu a **View menu**, between the Edit menu and the Window
menu, in every build, packaged or not. It SHALL be written "View" in English and "Affichage" in
French, with the same rule of language as the rest of the menu (see "The menu follows the language
of the document of the focused window, English by default"). Its first entry SHALL be a **Language** submenu, written
"Language" in English and "Langue" in French, holding two radio items: **English** and
**Français**, each written in its own language whatever the language of the menu (see `i18n`). The
checked item SHALL be the language of the window that has the focus, that is the language that its
document records and, when it records none, English (see `i18n`; the locale of the host chooses
nothing), so that the menu always shows the language that the interface uses. The menu is rebuilt
when the focus moves between windows and when the language of the focused window changes (see "The
menu follows the language of the document of the focused window, English by default"), so that it shows the checked
item of the window the user is looking at. Choosing an item SHALL change the language of the
document of the focused window, and of that window only, through the command channel (see "A menu
command with no key reaches the page through a typed command channel"), with the effect that the
language selector of the Properties dialog has (see `document-properties`): the document records
the chosen language (see `document-file`), the interface of the window, the menu, the legend and
the dialogs of the shell are written in it at once and without a reload, and the shapes, the
settings, the selection, the armed tool, the camera and an open text stay exactly as they were.
Choosing a language SHALL NOT be an undo step and SHALL put nothing in the history, SHALL mark the
document modified as every change of its language does (see `undo-redo`), and SHALL open no window.
A language chosen while a modal dialog of the page is open (Properties, Help, Cards) SHALL change
nothing, and the menu SHALL go on showing the language that the window uses. When the application
has no window, which macOS allows, the two items SHALL be disabled. The entry that opens the
developer tools SHALL stay in the View menu, after a separator, in an unpackaged application only,
and SHALL be absent from a packaged one.

#### Scenario: The View menu exists in a packaged application
- **WHEN** the application menu of a packaged application is read
- **THEN** a View menu sits between the Edit menu and the Window menu, its first entry is the Language submenu, and it holds no developer tools entry

#### Scenario: The developer tools stay in the unpackaged View menu
- **WHEN** the application menu of an unpackaged application is read
- **THEN** the View menu holds the Language submenu, then a separator, then the developer tools entry

#### Scenario: The View menu holds two radio items and checks the current one
- **WHEN** the application starts on a host whose locale is French, on a window whose document records no language, and the Language submenu is read
- **THEN** it holds two radio items named "English" and "Français", "English" is checked and "Français" is not, and the View menu and the submenu are written "View" and "Language"

#### Scenario: The items carry their own names
- **WHEN** the Language submenu is read on a host whose locale is French and then on a host whose locale is English
- **THEN** the two items are named "English" and "Français" both times, and only the names of the View menu and of the submenu change

#### Scenario: Choosing a language in the menu changes the document, the interface, the menu and the legend
- **WHEN** in the desktop app on a host whose locale is French a window holds a legend and a Governance Crew, and the user chooses Français in the Language submenu of the View menu
- **THEN** the document of the window records `fr`, the interface of the window is in French, the menu entries are written in French with "Français" checked, the legend reads "Légende" and "Crew gouvernance", and no other application window exists

#### Scenario: Choosing a language in the menu leaves the session as it is
- **WHEN** a Crew bar is selected, a creation tool is armed, the camera has moved and a Governance Crew is open for editing, and the user chooses the other language in the menu
- **THEN** the selection, the armed tool, the camera, the shapes, the settings and the open text are as they were, and the document records the chosen language

#### Scenario: Choosing a language in the menu is not an undo step
- **WHEN** the user drags a Base, saves, and chooses the other language in the menu, and then presses undo once
- **THEN** the history held one step before and after the choice, the document was marked modified by the choice, the undo took the Base back, and the document still records the chosen language

#### Scenario: With two windows the menu follows the focused window
- **WHEN** a window whose document records French and a window whose document records English are both open, and the focus moves from one to the other and back
- **THEN** "Français" is the checked item while the first window has the focus and "English" while the second has it, and neither document changes

#### Scenario: The menu acts on the focused window only
- **WHEN** two windows record French, the second has the focus, and the user chooses English in the menu
- **THEN** the second window records English and its interface is in English, and the first window still records French and is still in French

#### Scenario: A language chosen under a modal dialog changes nothing
- **WHEN** the Properties dialog is open in a window that records French and the user chooses English in the menu
- **THEN** the document still records French, the interface is still in French, the dialog is still open, and "Français" is still the checked item

#### Scenario: The Properties selector and the menu agree
- **WHEN** in the desktop app the user chooses Français in the menu and then opens the Properties dialog, and then applies English in the dialog
- **THEN** the Language selector showed "Français" when the dialog opened, and after Apply the document records `en` and "English" is the checked item of the menu

#### Scenario: macOS: the language items are disabled with no window
- **WHEN** in the desktop app on a macOS host the last window is closed and the Language submenu is read
- **THEN** the two items are disabled

## REMOVED Requirements

### Requirement: The menu follows the language of the document of the focused window
**Reason**: A window without a language, and the application with no window, use English instead of the host locale, so three scenarios that named the host language are replaced.
**Migration**: Read "The menu follows the language of the document of the focused window, English by default".
