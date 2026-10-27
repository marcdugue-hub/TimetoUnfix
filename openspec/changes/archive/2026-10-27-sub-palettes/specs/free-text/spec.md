# Spec Delta

## MODIFIED Requirements

### Requirement: Selecting one free text shows its text toolbar

The system SHALL show the text toolbar of `post-it` when exactly one free text is selected, no
gesture is running (no drag, no resize, no rotation, no rectangle and no lasso) and its text is not
open for editing, with the same placement, the same hiding rules, the same keyboard support and the
same two sub-menus, and SHALL carry `data-testid="post-it-toolbar"` with the same component. Each of
the two sub-menus SHALL open in the secondary palette of "Every sub-menu of a toolbar opens in a
secondary palette" in `shape-toolbar`, so that opening one SHALL NOT change the size or the place of
the toolbar. For a free text that carries an angle (see `rotation`), the toolbar SHALL be placed
above the axis-aligned bounding box of its turned outline, or below it when there is no room, at the
same distance, and SHALL follow that box when the shape turns, after a move and after a resize. It
SHALL NOT be shown with no selection, with several shapes selected, for another kind, or while the
text of the free text is open for editing, when the toolbar of the open text takes over (see
`rich-text`).

#### Scenario: The free text toolbar appears on selection

- **WHEN** the user clicks a free text that is not open for editing
- **THEN** a toolbar is shown above it, holding the font button then the text color button, and the
  free text is the only selected shape

#### Scenario: The free text toolbar keeps its size when a palette opens

- **WHEN** a free text is selected, the user notes the box of its toolbar, and presses the text
  color button
- **THEN** the text color palette is shown above the toolbar, and the toolbar has the same box as
  before

#### Scenario: The free text toolbar hides while the text is open

- **WHEN** the user double clicks a selected free text so that its text is open for editing
- **THEN** no text toolbar of the free text is shown, the toolbar of the open text is shown, and the
  text toolbar is back after the user leaves the edit mode

#### Scenario: The free text toolbar hides while the free text is dragged

- **WHEN** the user presses a selected free text and drags it
- **THEN** no text toolbar is shown during the drag, and it is shown again above the free text after
  the release

#### Scenario: The free text toolbar is not shown for another kind

- **WHEN** the user selects a Crew bar
- **THEN** no free text toolbar is shown

#### Scenario: The free text toolbar follows the camera

- **WHEN** a free text is selected and the user pans the camera
- **THEN** the toolbar stays above the free text

#### Scenario: A press on the free text toolbar keeps the selection

- **WHEN** a free text is selected and the user presses the font button
- **THEN** the free text is still the only selected shape and the font palette is open

#### Scenario: The toolbar of a turned free text stays above its turned box

- **WHEN** a free text carries the angle 30 and the user selects it
- **THEN** the bottom edge of the text toolbar is at least 12 screen pixels above the top edge of
  the axis-aligned bounding box of its turned outline, and the whole toolbar is inside the board
