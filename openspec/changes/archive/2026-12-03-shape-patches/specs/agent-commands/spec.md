## ADDED Requirements

### Requirement: The step of a command is recorded shape by shape

The system SHALL record the step of a command that changes the shapes of a page as one operation per shape it created, changed, deleted or moved in the paint order, never as the whole list of the shapes of the page, so that its patch, its undo and its redo touch only those shapes: a shape another participant created or changed on the same page after the command SHALL stay as that participant left it. Without remote changes, undo SHALL still give back the exact shapes from before the command and redo the exact shapes from after it, with their ids and places in the paint order.

#### Scenario: The patch of a command names only the shapes it changed
- **GIVEN** a page holding three Post-its
- **WHEN** a command moves one of them
- **THEN** the patch of the command holds one operation, which puts that Post-it at its new place

#### Scenario: Undo of a command keeps a shape another participant created
- **WHEN** a command creates the Base "Acme" with two Crews, a remote patch then puts a Post-it on the same page, and the user presses Cmd/Ctrl+Z
- **THEN** the board draws neither the Base nor the Crews, and still draws the Post-it

#### Scenario: Undo and redo of a command give back the paint order
- **GIVEN** a page holding four Post-its
- **WHEN** a command deletes the second, an `arrange` command brings the first to the front, the user presses Cmd/Ctrl+Z twice and then Cmd/Ctrl+Shift+Z twice
- **THEN** after the two undos the page holds the four Post-its in their first order, and after the two redos it holds three, the first one on top, as after the commands
