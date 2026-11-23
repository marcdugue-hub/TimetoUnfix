## MODIFIED Requirements

### Requirement: The File menu opens the Export dialog

The system SHALL put an **Export** command in the File menu of the desktop app, immediately after Save As, with the accelerator `CmdOrCtrl+Shift+X` shown and not registered, in the pattern of the other commands (`electron/menu-template.ts`, with its test): the key goes to the page of the focused window, whose own handler opens the dialog, so the command has one path and never opens two dialogs. Choosing the entry with the mouse SHALL press its key in the focused window. The entry SHALL be written "Export" in English and "Exporter" in French, with the same rule of language as the rest of the menu. The shell has no knowledge of the content of the document, so the entry stays enabled whatever the document holds, and the page decides with the rule of the Export button (see "The Export button and its shortcut open the Export dialog from any page" in `export`): on a document where no page holds a shape other than frames the page SHALL ignore the key, and on an empty page of a document whose another page holds such a shape the key SHALL open the dialog on that page (see "The Export dialog opened on an empty page exports the other pages" in `export`). Choosing it SHALL open no application window, SHALL change nothing in the document, the current page, the selection or the history, and SHALL add no undo step.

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

#### Scenario: The menu entry on an empty page opens the dialog
- **WHEN** in the desktop app the focused window holds a document whose first page holds a Crew bar and whose second page, empty, is current, and the user chooses Export in the File menu
- **THEN** the Export dialog opens in the focused window and shows the message "Nothing to export", the second page is still current, no other application window exists, and the document and the history are unchanged
