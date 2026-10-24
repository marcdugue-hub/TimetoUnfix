# Spec Delta

## REMOVED Requirements

### Requirement: The fill is chosen among six swatches
**Reason**: The toolbar now offers a white fill as well, between "No fill" and the five greys, so both the name and the count of the requirement change, and the scenario "The six swatches are in order" cannot be carried over under its name.
**Migration**: The requirement is replaced by "The fill is chosen among seven swatches", which keeps "A new Base has no fill", "Choosing a grey sets the fill", "The current fill is marked", "Choosing the current fill adds no step" and "No fill removes the fill" unchanged. "The six swatches are in order" becomes "The seven swatches are in order", and "Choosing White sets a white fill", "Choosing White is one undo step", "Pressing White again adds no step" and "No fill removes a white fill" state the new swatch.

## MODIFIED Requirements

### Requirement: Selecting one Base shows its toolbar

The system SHALL show the Base toolbar when exactly one Base, of any of the four types, is selected, no gesture is running (no drag, no resize, no rectangle and no lasso) and the label of the Base is not open for editing. It SHALL be placed above the Base, or below it when there is no room above, kept inside the board, drawn in screen pixels so that its size does not follow the zoom, and following the Base when the camera moves, after a move and after a resize. It SHALL leave a gap of at least 12 screen pixels between itself and the edge of the Base it faces, farther than the 6 screen pixels within which a resize handle is hit, so that the eight handles stay reachable (see `shape-resize`). A press on the toolbar SHALL NOT change the selection and SHALL NOT start a drag, a click or a selection on the board. It SHALL hold eleven icon-only buttons, in this order: the four buttons of the type toggle, then the seven fill swatches; each SHALL have an accessible name and a tooltip in the language of the interface and SHALL contain no visible word. It SHALL NOT be shown with no selection, with several shapes selected, or when the only selected shape is not a Base. It SHALL be reachable and operable with the keyboard (Tab, then Enter or Space).

#### Scenario: The toolbar appears on selection
- **WHEN** the user clicks the outline of a Base
- **THEN** a toolbar is shown above it, centered on it, holding the four type buttons and then the seven fill swatches, and the Base is the only selected shape

#### Scenario: The toolbar appears when the Base is clicked inside
- **WHEN** the user clicks inside a Base, away from its outline and from its members
- **THEN** the Base is the only selected shape and its toolbar is shown

#### Scenario: The toolbar is shown for each Base type
- **WHEN** the user selects in turn a Base of each of the four types
- **THEN** the toolbar is shown each time, with the button of the type of that Base pressed

#### Scenario: The toolbar goes under the Base when there is no room
- **WHEN** a Base lies at the top edge of the board and the user selects it
- **THEN** the toolbar is shown below the Base, inside the board, at least 12 screen pixels under its bottom edge

#### Scenario: The toolbar stays inside the board
- **WHEN** a Base lies at the right edge of the board and the user selects it
- **THEN** the whole toolbar is inside the board, next to the Base

#### Scenario: The toolbar leaves the top handles reachable
- **WHEN** the toolbar is shown above a selected Base and the user presses 4 screen pixels above the middle of its top edge
- **THEN** the bottom edge of the toolbar is at least 12 screen pixels above the top edge of the Base, and the press starts a resize of the Base and not a press on the toolbar

#### Scenario: The toolbar has no visible text
- **WHEN** the Base toolbar is shown
- **THEN** each of its eleven buttons has an accessible name and no button contains visible text

#### Scenario: The toolbar is not shown for another kind
- **WHEN** the user selects a Crew bar
- **THEN** no Base toolbar is shown

#### Scenario: The toolbar is not shown for two shapes
- **WHEN** the user selects a Base and a Crew bar together
- **THEN** no Base toolbar is shown

#### Scenario: The toolbar is not shown with no selection
- **WHEN** a Base is selected and the user clicks the empty canvas
- **THEN** no Base toolbar is shown

#### Scenario: The toolbar hides while the Base is dragged and follows it after the drop
- **WHEN** the user presses the outline of a selected Base and drags it
- **THEN** no Base toolbar is shown during the drag, and it is shown again above the Base at its new place after the release

#### Scenario: The toolbar hides while the Base is resized and follows the new top edge
- **WHEN** the user selects a Base and drags its bottom right handle
- **THEN** no Base toolbar is shown during the resize, and it is shown again above the Base, clear of the top handles, after the release

#### Scenario: The toolbar hides while the label is open
- **WHEN** the user double clicks the label of a selected Base so that its text is open for editing
- **THEN** no Base toolbar is shown, and it is back after the user leaves the edit mode

#### Scenario: The toolbar follows the camera
- **WHEN** a Base is selected and the user pans the camera
- **THEN** the toolbar stays above the Base

#### Scenario: A press on the toolbar keeps the selection
- **WHEN** a Base is selected and the user presses a button of its toolbar
- **THEN** the Base is still the only selected shape and the toolbar is still shown

#### Scenario: The toolbar works with the keyboard
- **WHEN** a Base is selected and the user presses Tab until a type button has the focus, then presses Enter
- **THEN** the type of the Base changes

## ADDED Requirements

### Requirement: The fill is chosen among seven swatches

The system SHALL offer seven fill buttons in a row, in this order: "No fill", "White" (`#ffffff`), then the greys `#e8e8e8`, `#d4d4d4`, `#bfbfbf`, `#a6a6a6` and `#8c8c8c`. Each button SHALL show its color, as a square of that color, and "No fill" as a square with no fill; each SHALL have an accessible name and a tooltip in the language of the interface and SHALL contain no visible word. When the Base holds one of those colors, the button of that color SHALL be the only fill button shown as pressed (`aria-pressed`); when it holds no fill, "No fill" SHALL be pressed; when it holds a color that the toolbar does not offer (a document written by another version or by hand), no fill button SHALL be pressed, and the fill SHALL be kept and drawn. Pressing a fill button SHALL set the fill of the selected Base to that color, or remove the fill for "No fill", and SHALL be one undo step (see `undo-redo`). Pressing the button of the fill the Base already has SHALL change nothing and SHALL add no undo step. A new Base SHALL have no fill. The fill SHALL NOT change the kind, the size, the position, the label, the parent, the members or the place in the paint order of the Base.

#### Scenario: A new Base has no fill
- **WHEN** the user creates a Base with its palette tile
- **THEN** the Base holds no fill, nothing is drawn inside its outline, and "No fill" is pressed

#### Scenario: The seven swatches are in order
- **WHEN** the Base toolbar is shown in English
- **THEN** its last seven buttons are named "No fill", "White", "Lightest grey", "Light grey", "Medium grey", "Dark grey" and "Darkest grey", in that order

#### Scenario: Choosing a grey sets the fill
- **WHEN** a Base is selected and the user presses the "Medium grey" button
- **THEN** the inside of the ellipse is filled with `#bfbfbf` and the document holds that fill for the Base

#### Scenario: Choosing White sets a white fill
- **WHEN** a Base is selected and the user presses the "White" button
- **THEN** the inside of the ellipse is drawn white, the document holds the fill `#ffffff` for the Base, and the "White" button is the only fill button shown as pressed

#### Scenario: The current fill is marked
- **WHEN** a Base with the fill `#a6a6a6` is selected
- **THEN** the "Dark grey" button is the only fill button shown as pressed

#### Scenario: Choosing White is one undo step
- **WHEN** a Base with no fill is selected, the user presses "White" and then presses undo once
- **THEN** the Base has no fill again, and one redo gives it the white fill back

#### Scenario: Choosing the current fill adds no step
- **WHEN** the user gives a Base the fill `#d4d4d4`, presses that button again, and presses undo once
- **THEN** the Base has no fill: the undo reverted the fill, not a second step for the same fill

#### Scenario: Pressing White again adds no step
- **WHEN** the user gives a Base the white fill, presses "White" again, and presses undo once
- **THEN** the Base has no fill: the undo reverted the fill, not a second step for the same fill

#### Scenario: No fill removes the fill
- **WHEN** a Base with the fill `#8c8c8c` is selected and the user presses the "No fill" button
- **THEN** nothing is drawn inside its outline, the document holds no fill for it, and "No fill" is pressed

#### Scenario: No fill removes a white fill
- **WHEN** a Base with the white fill is selected and the user presses the "No fill" button
- **THEN** nothing is drawn inside its outline and the document holds no fill for it
