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

#### Scenario: The preload exposes the clipboard functions
- **WHEN** the page lists what the preload exposed in a window of the desktop app
- **THEN** it finds the functions that read and write the clipboard among the functions of the host adapter, and nothing else beyond them, and the object is frozen
