## MODIFIED Requirements

### Requirement: The shape toolbar holds the lock button

The system SHALL end the shape toolbar of an unlocked Crew, Forum or Turf (see "Selecting one Crew, Forum or Turf shows its toolbar") with a divider and the shared lock button of "Every formatting bar ends with the lock button" in `shape-lock` (Lucide `lock` glyph, named Lock, `data-testid="lock-button"`), as every formatting bar does. Pressing it SHALL lock the shape (one undo step, see `undo-redo`) and SHALL keep it selected. A locked Crew, Forum or Turf SHALL show no shape toolbar: it SHALL show the lock bar of "A locked selection shows the lock bar alone" in `shape-lock`, whose Unlock button unlocks the shape and shows the whole shape toolbar again.

#### Scenario: The lock button locks the Crew
- **WHEN** the user selects a Platform Crew and presses the Lock button of its shape toolbar
- **THEN** the Crew is locked, still selected, a padlock is drawn on it, no shape toolbar is shown, and the lock bar holds the Unlock button alone

#### Scenario: The unlock button gives the whole toolbar back
- **WHEN** a locked Turf is selected and the user presses the Unlock button of the lock bar
- **THEN** the Turf is unlocked, no lock bar is shown, and its shape toolbar holds its type buttons, the icon color, font, text color and text size buttons and the Lock button last
