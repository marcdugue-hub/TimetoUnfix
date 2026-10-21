# Spec Delta

## MODIFIED Requirements

### Requirement: Undo and redo work from the menu and the keyboard

The system SHALL keep undo and redo working through the keyboard (Cmd+Z and Cmd+Shift+Z on macOS, Ctrl+Z, Ctrl+Shift+Z and Ctrl+Y elsewhere) and through the application menu, whatever the platform does with menu accelerators. A menu command SHALL do exactly what the keyboard shortcut does: one gesture is one undoable step, with the same effect on selection and on the editing of a text. The same SHALL hold for Duplicate, Save, Save As and Open: each menu entry SHALL do what its shortcut does, once. Save, Save As and Open SHALL leave no step in the history.

#### Scenario: Undo from the keyboard
- **WHEN** the user moves a shape with a drag, then presses the undo shortcut of the platform
- **THEN** the shape is back where it was, and one step is left to redo

#### Scenario: Redo from the keyboard
- **WHEN** the user has undone a drag and presses the redo shortcut of the platform
- **THEN** the shape is where the drag left it

#### Scenario: Undo and redo from the menu
- **WHEN** the user moves a shape with a drag, then chooses Undo and then Redo in the Edit menu
- **THEN** the shape goes back, then returns to where the drag left it, one step each

#### Scenario: The shortcut is not run twice
- **WHEN** the user presses the undo shortcut once after two drags
- **THEN** exactly one drag is undone

#### Scenario: Duplicate, Save and Open from the keyboard
- **WHEN** the user presses the Duplicate, Save and Open shortcuts of the platform
- **THEN** Duplicate does what its command does in the browser, once; Save and Open each ask the shell for exactly one native dialog (a first Save, with no file yet), and the page shows no file chooser or download of its own

#### Scenario: Save, Save As and Open from the File menu
- **WHEN** the user chooses Save, Save As and Open in the File menu
- **THEN** each does what its shortcut does, once, and the history is unchanged

### Requirement: The page is isolated from the system

The system SHALL run the page without access to Node.js, with context isolation and the renderer sandbox on, and SHALL expose to the page only a small named set of functions through the preload: those of the host adapter (`document-file`) and nothing else. The page SHALL NOT be able to navigate away from the application protocol, open other windows, or obtain a permission such as the camera, the microphone or the location. The page SHALL NOT be able to learn or choose a path of the file system: a file it receives carries a name, bytes and an opaque reference that only the shell understands, and the shell decides where a file is read or written, from the dialogs the user answers. The shell SHALL ignore a call that does not come from its own page, or whose arguments are not of the expected kind and size.

#### Scenario: The page has no Node.js
- **WHEN** the page reads `require`, `process` and `module`
- **THEN** none is defined

#### Scenario: The preload exposes only its named API
- **WHEN** the page lists what the preload exposed
- **THEN** it finds exactly the documented functions (the host adapter's) and nothing else, and the object is frozen

#### Scenario: The window cannot leave the application
- **WHEN** the page tries to navigate to a web address, or to open a new window
- **THEN** nothing happens: the window still shows the editor and no other window exists

#### Scenario: The page never receives a path
- **WHEN** the user opens a file through the native dialog and saves it in place, and the page reads every value it was given
- **THEN** none contains the path or the folder of the file: the name is the file name alone, and the reference is not a path

#### Scenario: A malformed call is ignored
- **WHEN** the page calls a preload function with arguments of the wrong kind (bytes that are not bytes, an unknown save mode, an address that is not a string, bytes over the size limit)
- **THEN** the call fails or does nothing, no dialog is shown and no file is written

## ADDED Requirements

### Requirement: Save and Open use the native dialogs of the shell

The system SHALL show, for Save (when the window has no file yet), Save As and Open, the native save and open dialogs of the operating system, attached to the window that asked, and SHALL offer `.ttufx` files in them. A path that is chosen without the extension `.ttufx` SHALL get it. A file SHALL be written in a way that leaves the previous file intact when the write fails. A dialog that is canceled SHALL change nothing.

#### Scenario: The dialogs offer .ttufx files
- **WHEN** the user chooses Open, and then Save As, with the dialogs stubbed
- **THEN** the open dialog and the save dialog are each shown once, with a filter for the extension `ttufx`, and the save dialog suggests the name of the document

#### Scenario: A name without the extension gets it
- **WHEN** the user saves and the dialog answers a path whose name is `plan`
- **THEN** the file is written as `plan.ttufx`, and the window is named `plan.ttufx`

#### Scenario: A canceled dialog changes nothing
- **WHEN** the user chooses Save As or Open and cancels the dialog
- **THEN** no file is written, no window is opened, and the document, its history and the name of its file are as they were

### Requirement: Windows are real windows that know their file

The system SHALL open a document in a new application window, to which the shell hands the document without delay and without any dependence on a browser's popup rules, so that the answer is never `blocked`. A new window SHALL start blank when it was not opened for a document. The title of a window that has a file SHALL name that file.

#### Scenario: Open gives a real window
- **WHEN** the user opens a valid file through the native dialog
- **THEN** a second application window shows the document of the file and the first window is unchanged

#### Scenario: A window is never blocked
- **WHEN** the user opens a valid file ten times in a row
- **THEN** ten windows are opened, the alert for a blocked window is never shown, and each shows the document of the file

#### Scenario: A window opened without a document starts blank
- **WHEN** the application starts
- **THEN** the window holds a new, empty document and its title is the name of the application

#### Scenario: The title names the file
- **WHEN** a file named `plan.ttufx` is opened, and then saved as `other.ttufx`
- **THEN** the title of the new window names `plan.ttufx` after the open and `other.ttufx` after the save

### Requirement: Links open outside the application

The system SHALL open an address that a text holds in the system's own application (the browser or the mail client), when the user presses the accelerator key on the link, and SHALL open no address whose scheme is not `http`, `https` or `mailto`, whatever asks. The scheme SHALL be checked again by the shell, because the page is not trusted to check it. No application window SHALL be opened for a link.

#### Scenario: A link opens outside
- **WHEN** the user presses the accelerator key on a link of a text
- **THEN** the shell asks the system to open that address once, and no other window of the application exists

#### Scenario: Another scheme is refused by the shell
- **WHEN** the page asks the shell to open an address with the scheme `file`, `javascript`, `ftp` or an unknown one
- **THEN** nothing is opened

### Requirement: The menu and the page follow the language of the host

The system SHALL take the locale of the page from the host, and SHALL write the application menu in French when the locale of the host is French (`fr`, whatever the region) and in English for any other locale, with the same rule as the page (`i18n`). The menu SHALL use the same locale as the page at start; a change of language made later in a window with the language control SHALL change that window only.

#### Scenario: A French host gives a French menu and page
- **WHEN** the application starts on a host whose locale is French
- **THEN** the menu entries File, Edit, Open, Save, Save As, Undo, Redo and Duplicate are written in French and the controls of the page are in French

#### Scenario: Another locale gives English
- **WHEN** the application starts on a host whose locale is German
- **THEN** the menu entries and the controls of the page are in English
