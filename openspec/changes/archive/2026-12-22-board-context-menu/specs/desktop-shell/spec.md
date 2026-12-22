## MODIFIED Requirements

### Requirement: The context menu and the stacking keys work in the desktop app

The system SHALL open, in the desktop app, the context menu of the page (see `stacking-order`) on a right click on the selection, and the board menu on a right click on an empty place, and SHALL show no native context menu of the shell over the board, so that the board has one context menu on every system. The four keys of `stacking-order` (`]`, Alt+], Alt+[, `[`) and the keys that open the menu (Shift+F10, the Menu key) SHALL reach the page of the focused window as in the browser: the application menu SHALL register no accelerator for them. The commands of the menus SHALL NOT be added to the application menu by this change; the stacking commands need no `HostAdapter` call and no message of the shell, and Copy, Cut and Paste use the clipboard functions of "The menus use the clipboard of the system in the desktop app".

#### Scenario: A right click opens the page's context menu in the desktop app
- **WHEN** in the desktop app a Post-it is selected and the user right clicks it
- **THEN** the page's context menu shows its ten items, Cut, Copy, Paste, Duplicate, the four stacking commands, Lock and Delete, and no native menu of the shell is open

#### Scenario: The bracket key reorders in the desktop app
- **WHEN** in the desktop app a Post-it lies under an image that overlaps it, the user selects the Post-it and presses `]`
- **THEN** the Post-it is after the image in the paint order, and one undo puts it back before the image

## ADDED Requirements

### Requirement: The menus use the clipboard of the system in the desktop app

The host adapter SHALL give the page, in the desktop app, one function that reads the clipboard of the system (its plain text, its HTML and its picture, without asking the user) and one that writes a plain text on it, both done by the shell; the menus of `stacking-order` SHALL use them for Copy, Cut and Paste. Paste SHALL be disabled when the clipboard holds nothing the board can paste.

#### Scenario: Paste from the menu pastes the clipboard of the system in the desktop app
- **WHEN** in the desktop app the clipboard of the system holds the text "Plan", the user right clicks an empty place of the board and chooses Paste
- **THEN** one free Text whose text is "Plan" is added, centered on the point of the right click, and it is the only selected shape

#### Scenario: Copy from the menu fills the clipboard of the system in the desktop app
- **WHEN** in the desktop app the user selects a Post-it, right clicks it and chooses Copy
- **THEN** the clipboard of the system holds a text that this application recognizes as a copy of one Post-it

#### Scenario: Paste is disabled on an empty clipboard in the desktop app
- **WHEN** in the desktop app the clipboard of the system is empty and the user right clicks an empty place of the board
- **THEN** the item Paste of the board menu is disabled, and pressing it leaves the menu open

#### Scenario: The shell passes on no item of the clipboard over the file limit
- **WHEN** in the desktop app the clipboard of the system holds a picture larger than the largest file the shell reads (`MAX_FILE_BYTES`) and a text, and the page reads the clipboard
- **THEN** the read holds the text and no picture, and the shell never reads the bytes of the picture

#### Scenario: The preload exposes the clipboard functions
- **WHEN** the page lists what the preload exposed in a window of the desktop app
- **THEN** it finds the functions that read and write the clipboard among the functions of the host adapter, and nothing else beyond them, and the object is frozen
