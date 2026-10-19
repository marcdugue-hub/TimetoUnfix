# board-interaction Specification

## Purpose

Defines how the user selects and moves shapes on the board with the mouse and keyboard: the pointing-before-dragging rule, moving a Base with its members, canceling a gesture, and the camera. It carries over the feel of the interaction ergonomics catalog (`docs/research/tldraw-ergonomics.md`) into behavior we own.

## Requirements

### Requirement: Selecting shapes

The system SHALL select a shape when the user clicks it, and SHALL clear the selection when the user clicks empty canvas. A Base SHALL be hit by its outline, within 3 screen pixels, and not by its empty interior, so that members and the canvas inside a Base stay reachable. A member SHALL be hit anywhere on its surface, including the part that extends beyond the outline of its Base (L3 in `unfix/02-lire-le-schema.md`). Holding Shift SHALL add the clicked shape to the selection, or remove it if already selected. The selected shapes SHALL be drawn with a visible selection outline.

#### Scenario: Click on a Base outline selects it
- **WHEN** the user clicks on the outline of a Base
- **THEN** that Base becomes the only selected shape and a selection outline is drawn around it

#### Scenario: Click inside an empty Base clears the selection
- **WHEN** a shape is selected and the user clicks inside a Base at a point covered by no member
- **THEN** no shape is selected

#### Scenario: Click on a member selects the member
- **WHEN** the user clicks a Crew bar that is a member of a Base
- **THEN** that member becomes the only selected shape and its Base is not selected

#### Scenario: Overhanging part of a member is hit
- **WHEN** the user clicks the part of a member that lies outside the outline of its Base
- **THEN** that member becomes selected

#### Scenario: Click on empty canvas clears the selection
- **WHEN** a shape is selected and the user clicks the canvas outside every shape
- **THEN** no shape is selected

#### Scenario: Shift-click extends the selection
- **WHEN** a Base is selected and the user Shift-clicks the outline of a second Base
- **THEN** both Bases are selected

#### Scenario: Shift-click removes from the selection
- **WHEN** two Bases are selected and the user Shift-clicks the outline of one of them
- **THEN** only the other Base remains selected

### Requirement: Pointing before dragging

The system SHALL treat a press that moves less than 4 screen pixels before release as a click, and SHALL start a drag only once the pointer has moved 4 screen pixels or more from the press point. The threshold is measured in screen pixels at every zoom level. Once a drag has started, the shapes SHALL move by the full displacement of the pointer since the press point, so that no part of the movement is lost to the threshold.

#### Scenario: Small movement is a click
- **WHEN** the user presses on a Base outline, moves the pointer 3 pixels and releases
- **THEN** the Base is selected and has not moved

#### Scenario: Movement past the threshold starts a drag
- **WHEN** the user presses on a Base outline, moves the pointer 40 pixels to the right and releases
- **THEN** the Base has moved right by 40 screen pixels from its original position

#### Scenario: Threshold does not depend on zoom
- **WHEN** the camera is zoomed to 200 % and the user presses on a Base outline, moves the pointer 3 screen pixels and releases
- **THEN** the Base has not moved

#### Scenario: Press on an unselected shape selects it then drags it
- **WHEN** a Base is selected and the user presses on the outline of another Base and drags it
- **THEN** the second Base is the only selected shape and it moves

### Requirement: Moving a Base with its members

The system SHALL move every member of a Base by the same offset as the Base when the Base moves. Moving a member alone SHALL NOT move its Base or the other members. When several shapes are selected, pressing on any of them and dragging SHALL move the whole selection by the same offset.

#### Scenario: Members follow their Base
- **WHEN** the user drags a Base that has two members
- **THEN** the Base and both members have moved by the same offset

#### Scenario: A member moves alone
- **WHEN** the user drags a member of a Base
- **THEN** only that member moves and the Base and the other members stay in place

#### Scenario: A selection moves as a whole
- **WHEN** two Bases are selected and the user drags one of them
- **THEN** both Bases and their members move by the same offset

### Requirement: Canceling a gesture

The system SHALL restore the state from before a drag when the user presses Escape during it, and SHALL ignore the rest of that gesture, including the pointer release.

#### Scenario: Escape restores positions
- **WHEN** the user drags a Base with its members, presses Escape while the pointer is still down, then releases
- **THEN** the Base and its members are at their positions from before the drag

#### Scenario: Pointer moves after Escape do nothing
- **WHEN** the user presses Escape during a drag and keeps moving the pointer before releasing
- **THEN** no shape moves

### Requirement: Camera

The system SHALL pan the camera with the mouse wheel or trackpad scroll, and SHALL zoom with Ctrl plus the wheel or a pinch, around the pointer position so that the point under the pointer stays where it is. Zoom SHALL stay between 5 % and 800 %. Shapes keep their document coordinates whatever the camera does.

#### Scenario: Wheel pans the canvas
- **WHEN** the user scrolls the wheel down by 100 pixels over the canvas
- **THEN** every shape appears 100 screen pixels higher and no shape has moved in the document

#### Scenario: Ctrl and wheel zoom around the pointer
- **WHEN** the user zooms in with Ctrl and the wheel while the pointer is over a given point of a Base
- **THEN** the Base appears larger and that point of the Base is still under the pointer

#### Scenario: Zoom is bounded
- **WHEN** the user zooms out repeatedly with Ctrl and the wheel
- **THEN** the zoom stops at 5 %, and likewise stops at 800 % when zooming in
