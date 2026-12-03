## ADDED Requirements

### Requirement: The shape toolbar holds the lock button

The system SHALL end the shape toolbar of a Crew, a Forum and a Turf (see "Selecting one Crew, Forum or Turf shows its toolbar") with a divider and the lock button of `shape-lock`, shown with the Lucide `lock` glyph and named Lock for an unlocked shape. Pressing it SHALL lock the shape (one undo step, see `undo-redo`) and SHALL keep it selected. For a locked shape, the toolbar SHALL hold the lock button alone, shown with the Lucide `lock-open` glyph and named Unlock, and pressing it SHALL unlock the shape and show the whole toolbar again. The button SHALL carry `data-testid="shape-toolbar-lock"`, SHALL have no visible text, and SHALL be reachable and operable with the keyboard like the other buttons of the toolbar.

#### Scenario: The lock button locks the Crew
- **WHEN** the user selects a Platform Crew and presses the Lock button of its toolbar
- **THEN** the Crew is locked, still selected, a padlock is drawn on it, and its toolbar holds the Unlock button alone

#### Scenario: The unlock button gives the whole toolbar back
- **WHEN** a locked Turf is selected and the user presses the Unlock button of its toolbar
- **THEN** the Turf is unlocked and its toolbar holds its type buttons, the icon color, font and text color buttons and the Lock button again
