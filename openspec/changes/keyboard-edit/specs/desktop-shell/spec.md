# Spec Delta

## ADDED Requirements

### Requirement: Select All reaches the board from the Edit menu

The system SHALL add a Select All command to the Edit menu of the desktop app, after Paste and before the separator that precedes Duplicate, with the accelerator `CmdOrCtrl+A` shown and not registered, in the pattern of the other commands (`electron/menu-template.ts`, with its test): the key goes to the page of the focused window, whose own handler selects every shape (see "Selecting every shape with the keyboard" in `board-interaction`), so the command has one path and never runs twice. Choosing the entry with the mouse SHALL press its key in the focused window, and it SHALL do exactly what the shortcut does, once, without adding an undo step. The entry SHALL be written "Select All" in English and "Tout sélectionner" in French, like the other entries of the menu, with the same rule of language as the page (`i18n`). While a shape is open for editing, the command SHALL belong to its text, as the key does.

#### Scenario: Select All from the Edit menu selects every shape

- **WHEN** in the desktop app the document holds two Bases and the user chooses Select All in the Edit menu
- **THEN** both Bases are selected and the history holds no step

#### Scenario: The menu shows the accelerator of Select All

- **WHEN** the application menu is read
- **THEN** the Select All item shows `CmdOrCtrl+A`, does not register its accelerator, and comes after Paste in the Edit menu

#### Scenario: The French Edit menu names Select All

- **WHEN** the application starts on a host whose locale is French
- **THEN** the entry is written "Tout sélectionner"
