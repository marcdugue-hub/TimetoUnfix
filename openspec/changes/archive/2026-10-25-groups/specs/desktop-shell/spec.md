# Spec Delta

## ADDED Requirements

### Requirement: Group and Ungroup reach the board from the Edit menu

The system SHALL add a Group command and an Ungroup command to the Edit menu of the desktop app, after Duplicate, with their accelerators shown and not registered, in the pattern of Undo and Redo (`electron/menu-template.ts`, with its test): the key goes to the page and the page's own handler runs, so a command has one path and never runs twice. The menu SHALL write them in French when the locale of the host is French and in English otherwise, like the other entries. Choosing one with the mouse SHALL press its key in the focused window, so that it does exactly what the shortcut does, once, and each is one undoable step of the history of the board. While a shape is open for editing, the two commands belong to its text as the keys do.

#### Scenario: Group and Ungroup from the Edit menu
- **WHEN** two Crew bars are selected, the user chooses Group in the Edit menu, then chooses Ungroup
- **THEN** the two bars belong to one group after Group, the group is gone after Ungroup, and the history holds two steps

#### Scenario: The menu shows the accelerators of Group and Ungroup
- **WHEN** the application menu is read
- **THEN** the Group item shows `CmdOrCtrl+G` and does not register its accelerator, and the Ungroup item shows `Shift+CmdOrCtrl+G` and does not register its accelerator

#### Scenario: The French menu names Group and Ungroup
- **WHEN** the application starts on a host whose locale is French
- **THEN** the two Edit menu entries are written "Grouper" and "Dégrouper"

#### Scenario: A group command from the menu is one undo step
- **WHEN** the user chooses Group in the Edit menu for two selected bars and then presses undo once
- **THEN** the document holds no group and the two bars are free again
