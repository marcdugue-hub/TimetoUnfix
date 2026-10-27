# Spec Delta

## MODIFIED Requirements

### Requirement: The menu follows the language of the document of the focused window

The page SHALL tell the shell the language that the document of its window records, or nothing when
the document records none, through one function of the host adapter, and the shell SHALL remember it
for the window that asked, as it remembers the title of that document. The application menu SHALL be
written in the language that the document of the focused window records, and in the language of the
host when that window records none, with the two tables of `electron/labels.ts` and the same rule as
the page (`i18n`: French for a French locale, whatever the region, and English otherwise). The shell
SHALL rebuild the menu when the focused window changes and when the document of the focused window
changes its language, so that each window shows the menu of its own document and two windows SHALL
show two menus in turn as the focus moves between them. When the application has no window — which
macOS allows (see "The application outlives its windows on macOS") — the menu SHALL be written in the
language of the host, and it SHALL be rebuilt in that language when the last window closes. A call
whose argument is neither `null` nor one of the two codes `fr` and `en`, and a call that does not
come from the page of the application, SHALL be ignored, as every call of the preload is
(`electron/ipc.ts`). Rebuilding the menu SHALL open no window, change no document, add no undo step
and read or write no file.

#### Scenario: A French host gives a French menu and page
- **WHEN** the application starts on a host whose locale is French, on a window whose document records no language
- **THEN** the menu entries File, Edit, Open, Save, Save As, Undo, Redo and Duplicate are written in French and the controls of the page are in French

#### Scenario: Another locale gives English
- **WHEN** the application starts on a host whose locale is German, on a window whose document records no language
- **THEN** the menu entries and the controls of the page are in English

#### Scenario: Desktop: the menu follows the language of the document
- **WHEN** in the desktop app on a host whose locale is French the user chooses English with the language control of the window
- **THEN** the menu entries Open, Save, Save As, Undo, Redo and Duplicate are written in English, the page is in English, and no other window is opened

#### Scenario: Desktop: an opened file brings its menu language
- **WHEN** in the desktop app on a host whose locale is French the user opens a file whose document records English, and that new window has the focus
- **THEN** the menu is written in English, and it is written in French again when the first window takes the focus back

#### Scenario: Desktop: the menu of a window without a language is the host's
- **WHEN** in the desktop app on a host whose locale is French a window shows a document that records no language
- **THEN** the menu is written in French, and it is still in French after the user chooses French with the language control and the document records it

#### Scenario: Desktop: two windows show two menus in turn
- **WHEN** in the desktop app a window whose document records French and a window whose document records English are both open, and the focus moves from one to the other
- **THEN** the menu is written in French while the first window has the focus and in English while the second has it, and neither document changes

#### Scenario: macOS: the menu with no window speaks the host language
- **WHEN** in the desktop app on a macOS host whose locale is French a window whose document records English closes, and it was the last window
- **THEN** the application is still running and the menu is written in French

## ADDED Requirements

### Requirement: The application receives the files of the system

The system SHALL receive the path of a document from the system, on every platform where the package
declares the `.ttufx` type (see `desktop-packaging`): through the `open-file` event on macOS, which
the shell SHALL also honour when it arrives before the application is ready, and through the first
launch argument that names a `.ttufx` file on Windows and Linux. The application SHALL hold a single
instance: a second launch SHALL hand the files of its own launch arguments to the running instance
through the second-instance notification and SHALL end without showing a window, so that one document
never gets two copies of the application. A launch with no file SHALL open one window, exactly as
before this change. Every path received this way SHALL be opened by the rule of "A file handed to the
application opens in a window", SHALL show no native file dialog, and SHALL change no other window,
no document and no history.

#### Scenario: A launch argument opens the file

- **WHEN** the desktop app is started with the path of a valid `.ttufx` file as its launch argument
- **THEN** one window shows the document of that file, its title names the file, and no native dialog is shown

#### Scenario: An open-file event opens the file

- **WHEN** the running application is handed the path of a valid `.ttufx` file through the `open-file` event of the system
- **THEN** a window shows the document of that file, and no other window changes its document

#### Scenario: A file handed before the start is opened once

- **WHEN** the system hands the path of a valid `.ttufx` file before the application is ready
- **THEN** exactly one window on that document opens once the application is ready, and the file is not opened a second time

#### Scenario: A second launch opens its file in the running instance

- **WHEN** the application is running with one window, and a second launch of the application is started with the path of a valid `.ttufx` file
- **THEN** a window of the running instance shows that document, and the second launch shows no window and has ended

#### Scenario: A launch with no file opens one window

- **WHEN** the desktop app is started with no file
- **THEN** exactly one window is open, as before this change

### Requirement: A file handed to the application opens in a window

The shell SHALL open a path it is handed — by the system, or by an entry of the recent files — with
the rules of the Open command: a file that an open window already holds SHALL open no second window,
SHALL bring that window to the front and restore it first when it is minimized (see "A file is open
in at most one window"), and every other valid file SHALL open its own window. When the application
has exactly one window, and that window was opened for no document, holds no file and its page
reports no modification — a window that is blank and untouched — the shell SHALL hand the document
to that same window instead of opening a second one; a window that holds a document, a saved or
modified one, SHALL NOT be replaced. The path SHALL be checked before any window opens: a path that
does not exist, a file that cannot be read and a file over the size limit SHALL open no window and
SHALL be reported in one native message, attached to the focused window when there is one, in the
language of that window (see `i18n`): the message SHALL say whether the file no longer exists or
could not be opened. A path chosen in the recent files SHALL also leave their list (see
`document-file`). A file that is read but is not a valid document SHALL open its window,
which shows the refusal of `document-file`, and SHALL leave the other windows as they are. Opening a
file this way SHALL NOT show a file chooser, SHALL NOT change an existing document, its history or
its selection, SHALL NOT add an undo step, and SHALL put the file at the top of the recent files.

#### Scenario: The only blank window takes the file

- **WHEN** the application has one window that was opened for no document and that nobody changed, and it is handed the path of a valid `.ttufx` file
- **THEN** the application still has one window, and that window shows the document of the file and goes by its name

#### Scenario: A window that holds a document is not replaced

- **WHEN** the application has one window that shows the document of a file, and it is handed the path of another valid `.ttufx` file
- **THEN** a second window shows the second document, and the first window still shows its own document

#### Scenario: A modified window is not replaced

- **WHEN** the application has one window whose document was changed since it was opened, and it is handed the path of a valid `.ttufx` file
- **THEN** a second window shows the document of that file, and the first window still shows its changed document

#### Scenario: A file already open comes to the front

- **WHEN** a window of the application shows `plan.ttufx` and the application is handed the path of `plan.ttufx` again
- **THEN** no second window on that file is opened, that window has the focus and is restored if it was minimized, and no other document changes

#### Scenario: A path that cannot be read opens no window

- **WHEN** the application is handed the path of a file that does not exist
- **THEN** no window is opened by it, the windows that exist are unchanged, and one message says in the language of the window that the file no longer exists

#### Scenario: The window of an invalid file says why

- **WHEN** the application is handed the path of a file that is not a valid document
- **THEN** a window opens on that file and says there that it is not a valid document, and the windows that exist are unchanged

### Requirement: The File menu opens the recent files

The File menu SHALL hold an **Open Recent** submenu after Open and before Save, which lists the
files that `document-file` remembers, most recent first, each written as the name of its file, then a
separator and a **Clear menu** entry; the clear entry SHALL be disabled while the list is empty.
Choosing an entry SHALL do what a file handed to the application does (see "A file handed to the
application opens in a window"): it SHALL follow the same path as Open, so a file another window
holds focuses that window, the only blank untouched window takes the document, and a file that no
longer exists is reported and removed from the list. **Clear menu** SHALL empty the submenu and the
list of the shell, and SHALL change nothing else: no window, no document, no file and no undo step.
The submenu SHALL be written in the language of the focused window (see `i18n`), and it SHALL be
rebuilt when the list changes and when the focused window changes, so that a file just opened or
saved appears at once and two windows of two languages show the submenu in their own words in turn.

#### Scenario: Open Recent lists the file of an Open

- **WHEN** in the desktop app the user opens `plan.ttufx` through the Open dialog
- **THEN** the Open Recent submenu of the File menu holds one entry, written `plan.ttufx`, and it comes after Open and before Save

#### Scenario: Open Recent lists the file of a Save

- **WHEN** in the desktop app the user saves a new document as `plan.ttufx`, then changes it and saves it as `other.ttufx`
- **THEN** the Open Recent submenu holds `other.ttufx` first and `plan.ttufx` second

#### Scenario: Choosing a recent file opens it

- **WHEN** the user chooses an entry of the Open Recent submenu whose file exists
- **THEN** a window shows the document of that file, no native dialog is shown, and the entry stays first in the submenu

#### Scenario: A recent file that is already open focuses its window

- **WHEN** a window of the application shows `plan.ttufx` and the user chooses its entry in the Open Recent submenu of another window
- **THEN** no second window on that file is opened, the window that shows it has the focus, and the document of the window where the user chose is unchanged

#### Scenario: A recent file that no longer exists is removed with a message

- **WHEN** the file of an entry of the Open Recent submenu is deleted, and the user chooses that entry
- **THEN** one message says that the file no longer exists, no window is opened, and the entry is gone from the submenu

#### Scenario: Clear menu empties the recent files

- **WHEN** the Open Recent submenu holds files and the user chooses Clear menu
- **THEN** the submenu holds no file, its clear entry is disabled, and no window is opened, no document changes and no file is written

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
- **THEN** one window opens, on the starting board or blank under the test hook, and its title is the name of the application

#### Scenario: macOS: New works with no window

- **WHEN** the desktop app on macOS has no window and the user chooses New in the File menu
- **THEN** one window opens on exactly one Fully Integrated Base, and no native dialog is shown

#### Scenario: macOS: a recent file opens with no window

- **WHEN** the desktop app on macOS has no window and the user chooses an entry of the Open Recent submenu
- **THEN** one window opens on the document of that file, and the application still holds one window

#### Scenario: Windows and Linux quit with the last window

- **WHEN** in the desktop app on Windows or on Linux the user closes the only window, whose document is not modified
- **THEN** the application has quit
