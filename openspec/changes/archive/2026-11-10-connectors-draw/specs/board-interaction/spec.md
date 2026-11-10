## ADDED Requirements

### Requirement: A press on a connection handle draws a connector

The system SHALL treat a press within 7 screen pixels of the centre of a connection handle of the selected shape (see "A selected element shows four connection handles" in `connectors`), and a press within 7 screen pixels of the centre of an end handle of a selected connector, as the start of a connector gesture of its own (see "Dragging a connection handle draws a connector" and "Dragging an end of a selected connector detaches and attaches it" in `connectors`). Such a press SHALL win over the shape under it, which it SHALL NOT select, move, resize or duplicate, and SHALL start no rectangle and no lasso, whatever modifier is held: Shift, Alt and Control SHALL change nothing to it. The handles SHALL be tried in this order at a press: the handles of the selected text box, the rotation handle, the eight resize handles, the end handles of a selected connector, the connection handles, and then the shapes. The gesture SHALL follow "Pointing before dragging": it starts once the pointer has moved 4 screen pixels or more, and a release before that is a click that changes nothing. Escape during the gesture SHALL give back the document and the selection of before the press — a connector being drawn is removed — and SHALL ignore the rest of the gesture, including the release. Hovering a shape that is not selected SHALL show no connection handle: the handles appear on a selected shape only, so that the board stays clean. While a connector is drawn or an end is moved, the non-overlap rules of `base-non-overlap` SHALL NOT apply (a connector is not a Base) and no element SHALL move or change size.

#### Scenario: A press on a connection handle over another shape draws
- **WHEN** a rectangle A is the only selected shape, a Post-it lies under its right connection handle, and the user presses that handle and drags the pointer 100 pixels to the right
- **THEN** a connector is drawn from the right anchor of A, and the Post-it is not selected and has not moved

#### Scenario: A small movement on a connection handle draws nothing
- **WHEN** a rectangle A is the only selected shape and the user presses its right connection handle, moves the pointer 3 pixels and releases
- **THEN** the document holds no connector, A is still the only selected shape, and the history holds no new step

#### Scenario: A modifier does not change a press on a connection handle
- **WHEN** a rectangle A is the only selected shape and the user draws from its right connection handle to an empty point three times, holding Alt the first time, Shift the second time and Control the third time, selecting A again before each gesture
- **THEN** the document holds three connectors attached to the right anchor of A, no copy of A, and no rectangle or lasso was drawn

#### Scenario: Escape cancels the drawing of a connector
- **WHEN** a rectangle A is the only selected shape, the user presses its right connection handle, drags 100 pixels, presses Escape before releasing, moves the pointer further and releases
- **THEN** the document holds no connector and A is the only selected shape

#### Scenario: Hovering an element shows no connection handle
- **WHEN** no shape is selected and the pointer rests over a rectangle
- **THEN** no connection handle is drawn

#### Scenario: Drawing between two Bases moves no Base
- **WHEN** the Base non-overlap rule is on, two empty Bases lie side by side, the first is selected, and the user draws from its right connection handle across the second Base and releases on the left connection handle of the second
- **THEN** both Bases have the place and the size they had before the gesture, and the connector is attached to the right anchor of the first and to the left anchor of the second
