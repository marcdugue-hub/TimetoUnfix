# Spec Delta

## MODIFIED Requirements

### Requirement: Selecting one Base shows its toolbar

The system SHALL show the Base toolbar when exactly one Base, of any of the four types, is selected, no gesture is running (no drag, no resize, no rectangle and no lasso) and the label of the Base is not open for editing. It SHALL be placed above the Base, or below it when there is no room above, kept inside the board, drawn in screen pixels so that its size does not follow the zoom, and following the Base when the camera moves, after a move and after a resize. It SHALL leave a gap of at least 12 screen pixels between itself and the edge of the Base it faces, farther than the 6 screen pixels within which a resize handle is hit, so that the eight handles stay reachable (see `shape-resize`). A press on the toolbar SHALL NOT change the selection and SHALL NOT start a drag, a click or a selection on the board. It SHALL hold fourteen buttons, in this order: the four buttons of the type toggle, then the seven fill swatches, then the icon color button of "The Base toolbar holds the icon color sub-menu", then a divider and the font and the text color buttons of "The Base toolbar holds the font and the text color sub-menus"; each SHALL have an accessible name and a tooltip in the language of the interface and SHALL contain no visible word. When the Base carries a text box (see `text-box`), the toolbar SHALL hold a fifteenth button after them and after a divider: the reset button of `text-box`, with the same name, test id, marking and undo step as there. A box in the auto mode of `text-box`, which hugs the text and is not stored, SHALL NOT be a text box for that button: a Base whose label hugs its text SHALL show fourteen buttons. It SHALL NOT be shown with no selection, with several shapes selected, or when the only selected shape is not a Base. It SHALL be reachable and operable with the keyboard (Tab, then Enter or Space).

#### Scenario: The toolbar appears on selection
- **WHEN** the user clicks the outline of a Base
- **THEN** a toolbar is shown above it, centered on it, holding the four type buttons, then the seven fill swatches, then the icon color button, then the font and the text color buttons, and the Base is the only selected shape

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
- **THEN** each of its fourteen buttons has an accessible name and no button contains visible text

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
