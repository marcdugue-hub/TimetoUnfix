## ADDED Requirements

### Requirement: A command chosen in a menu is the undo step of its shortcut

A command chosen in the context menu or in the board menu (see `stacking-order`) SHALL be recorded exactly as its shortcut is: Cut, Paste, Duplicate and Delete as one undo step each, which one Cmd/Ctrl+Z undoes and one Cmd/Ctrl+Shift+Z redoes; Copy, Select all, Fit to content and Zoom to 100 % as no step, keeping the redo stack. Opening and closing a menu SHALL add no step.

#### Scenario: Cut from the menu is undone in one step
- **WHEN** the user selects a Post-it, right clicks it, chooses Cut and presses Cmd/Ctrl+Z
- **THEN** the Post-it is back at its place, and Cmd/Ctrl+Shift+Z removes it again

#### Scenario: Paste from the menu is undone in one step
- **WHEN** the user copies a Post-it, right clicks an empty place, chooses Paste and presses Cmd/Ctrl+Z
- **THEN** the board holds the original Post-it alone, and Cmd/Ctrl+Shift+Z gives the pasted copy back

#### Scenario: Duplicate from the menu is undone in one step
- **WHEN** the user selects a Crew bar, right clicks it, chooses Duplicate and presses Cmd/Ctrl+Z
- **THEN** the board holds the original Crew bar alone, and Cmd/Ctrl+Shift+Z gives the copy back

#### Scenario: Delete from the menu is undone in one step
- **WHEN** the user selects two Post-its, right clicks one of them, chooses Delete and presses Cmd/Ctrl+Z
- **THEN** both Post-its are back at their places, and Cmd/Ctrl+Shift+Z removes them again

#### Scenario: The view commands of the board menu add no step
- **WHEN** the user creates a Post-it, presses Cmd/Ctrl+Z, then right clicks an empty place and chooses in turn Select all, Fit to content and Zoom to 100 %, each from a new right click
- **THEN** the history holds no new step and Cmd/Ctrl+Shift+Z gives the Post-it back
