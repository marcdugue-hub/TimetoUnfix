## MODIFIED Requirements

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
has no window, which macOS allows, the two items SHALL be disabled. After the Language submenu the
View menu SHALL hold a separator and then the two entries that change the page (see "The View menu
changes the page"). The entry that opens the developer tools SHALL stay in the View menu, after
another separator, in an unpackaged application only, and SHALL be absent from a packaged one.

#### Scenario: The View menu exists in a packaged application
- **WHEN** the application menu of a packaged application is read
- **THEN** a View menu sits between the Edit menu and the Window menu, its first entry is the Language submenu, then come a separator, Previous page and Next page, and it holds no developer tools entry

#### Scenario: The developer tools stay in the unpackaged View menu
- **WHEN** the application menu of an unpackaged application is read
- **THEN** the View menu holds the Language submenu, then a separator, Previous page and Next page, then a separator, then the developer tools entry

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

### Requirement: A menu command with no key reaches the page through a typed command channel

The system SHALL carry a menu command that has no key to the page of the focused window through one channel from the shell to the page, and the channel SHALL be typed and closed: a command SHALL be one of a short list of names, each with an argument of a fixed kind, and the list holds two commands today: **set the language**, whose argument is one of the two codes `fr` and `en`, and **step the page**, whose argument is one of the two directions `previous` and `next` (see "The View menu changes the page"). The commands that have a key (undo, redo, duplicate, group, ungroup, select all, save, save as, open, export, help) SHALL keep reaching the page as key presses and SHALL NOT use the channel (decision 0017). The two page entries are the one exception the owner chose: their keys, Page Up and Page Down, belong to the page when it has the focus, but the entries of the menu SHALL use the channel, so that they act on the window whatever has the focus in it, an open text included. The shell SHALL build a command from the item of the menu that was chosen and from nothing the page sent, SHALL send it to the focused window only, and SHALL send nothing when no window exists. The page SHALL receive commands through one function of the host adapter (`document-file`), so that the preload still exposes exactly the functions of the host adapter and nothing else, frozen (see "The page is isolated from the system"); the page SHALL check every command it receives, name and argument, before acting, and SHALL ignore a command whose name is not in the list, whose argument is not of the expected kind, or that carries a field the list does not give it, without changing the document, the history or the interface, and without a message. A command SHALL carry no path, no file, no bytes and no free text, so the page still never learns a path. In the web build, which has no menu, the channel SHALL never deliver a command. A command SHALL act through the same gateway method as the control it replaces and SHALL add no input to the editor that the Properties dialog or the page list does not also use.

#### Scenario: A valid command is applied
- **WHEN** the shell sends the set-language command with `fr` to a window whose document records English
- **THEN** the document of the window records `fr` and its interface is in French

#### Scenario: A valid step-page command is applied
- **WHEN** the shell sends the step-page command with `next` to a window whose document holds two pages, the first current
- **THEN** the second page is current in that window, and the history holds no new step

#### Scenario: An unknown command is ignored
- **WHEN** the page receives a command named `reload`, or a set-language command whose argument is `de`, a number or nothing, or a step-page command whose argument is `up`, a number or nothing, or a command of either name that carries an extra field
- **THEN** the document, the current page, the history and the interface of the window are unchanged and no message is shown

#### Scenario: The channel reaches the focused window only
- **WHEN** two windows are open, the second has the focus, and the user chooses a language in the menu
- **THEN** only the second window receives the command and changes its language

#### Scenario: The preload still exposes only the host adapter
- **WHEN** the page lists what the preload exposed in a window of the desktop app
- **THEN** it finds exactly the functions of the host adapter, including the one that receives commands, nothing else, and the object is frozen

#### Scenario: A command carries no path
- **WHEN** the user chooses a language and then Next page in the menu, and the page reads every value that the channel gave it
- **THEN** each value is a command name with a language code or a direction, and none contains a path, a folder, bytes or free text

#### Scenario: The commands with a key still press it
- **WHEN** the user chooses Undo in the Edit menu
- **THEN** the page receives the key press of the shortcut and receives no command through the channel

#### Scenario: The web build receives no command
- **WHEN** the board is opened in the web build
- **THEN** the host adapter never delivers a command, the language changes only through the Properties dialog, and the page changes only through the page list and the keys

## ADDED Requirements

### Requirement: The View menu changes the page

The system SHALL give the View menu of the desktop app two entries after the Language submenu and a separator: **Previous page** and **Next page**, written "Page précédente" and "Page suivante" in French, with the same rule of language as the rest of the menu. They SHALL show the accelerators `PageUp` and `PageDown` and SHALL NOT register them, so that the keys go to the page, whose own handler applies them (see `pages`, "Page Up and Page Down change the page"), and a key never runs twice. Choosing an entry SHALL send the step-page command, `previous` or `next`, through the command channel (see "A menu command with no key reaches the page through a typed command channel") to the window it was chosen in, else to the focused window, and to that window only. The page SHALL then switch to the page before or after the current page, as Page Up and Page Down do, with no wrap at the ends: on the first page Previous page, and on the last page Next page, SHALL do nothing. Unlike the keys, the entries SHALL act while a shape is open for editing or the focus is in a text field: the page ends the edit first (see `pages`, "Switching the current page"), then switches. An entry chosen while a modal dialog of the page is open SHALL change nothing. Choosing an entry SHALL NOT be an undo step, SHALL NOT mark the document as changed and SHALL open no window. When the application has no window, which macOS allows, the two entries SHALL be disabled.

#### Scenario: Desktop: Next page and Previous page from the View menu
- **WHEN** in the desktop app a window holds a document of two pages with the first current, and the user chooses Next page in the View menu and then Previous page
- **THEN** the second page is current after Next page and the first page after Previous page, the page control shows their names, the history holds no new step, and no other window exists

#### Scenario: The View menu shows the page entries and their accelerators
- **WHEN** the application menu is read
- **THEN** the View menu holds, after the Language submenu and a separator, the entries Previous page and Next page, in that order, showing `PageUp` and `PageDown`, and neither registers its accelerator

#### Scenario: The French View menu names the page entries
- **WHEN** the application starts on a host whose locale is French and the user chooses Français in the Language submenu of the View menu
- **THEN** the two entries are written "Page précédente" and "Page suivante"

#### Scenario: Desktop: a page entry ends an open text
- **WHEN** in the desktop app a post-it of the first page of two is open for editing with the text "Plan", and the user chooses Next page in the View menu
- **THEN** no shape is open for editing, the second page is current, and the post-it of the first page holds "Plan"

#### Scenario: Desktop: a page entry under a modal dialog changes nothing
- **WHEN** in the desktop app the Help dialog is open on the first page of two and the user chooses Next page in the View menu
- **THEN** the first page is still current and the dialog is still open

#### Scenario: Desktop: Previous page on the first page does nothing
- **WHEN** in the desktop app the first page of two is current and the user chooses Previous page in the View menu
- **THEN** the first page is still current and the history holds no new step

#### Scenario: macOS: the page entries are disabled with no window
- **WHEN** in the desktop app on a macOS host the last window is closed and the View menu is read
- **THEN** Previous page and Next page are disabled
