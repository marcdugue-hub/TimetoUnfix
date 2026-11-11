## ADDED Requirements

### Requirement: Dragging the label of a connector slides it along its line

The system SHALL move the label of a connector (see "The label of a connector sits on its line" in `connectors`) with the same gesture as the movable text of a shape (see "Dragging inside the text box moves it"), kept captive to the line: when the user presses the field of the label and moves the pointer 4 screen pixels or more, the system SHALL slide the label along the route of the connector. At each move, the **wanted centre** SHALL be the centre the field had at the press moved by the offset of the pointer since the press, in document units, and the label SHALL take the fraction `t` of the **nearest point of the route** to that wanted centre, measured along the route from its start, between 0 and 1; when two points of the route are as near, the one nearer to the start wins. The field SHALL be drawn at its new place at every step of the drag, its centre always on the line. Only the fraction of the label SHALL change: the text, the ends, the attachments, the route and the style of the connector, and every other shape, SHALL NOT change; the magnet, the alignment guides and the modifiers Shift and Alt SHALL have no effect on the slide. The press SHALL select the connector as a click on its label does (see "A click on the label of a connector selects the connector" in `connectors`) when it is not selected, and SHALL keep the selection when it is; the slide SHALL move no other selected shape. The connector style bar and the end handles SHALL be hidden during the slide and SHALL be shown again after the release. Escape during the slide SHALL give the label back the fraction it had at the press, SHALL add no undo step, SHALL keep the redo stack and SHALL ignore the rest of the gesture, including the release. A slide released at the fraction the label had at the press SHALL add no undo step. A connector SHALL carry no text box: its label has no outline of a text box, no resize handle and no reset button, and the fraction is the only place it keeps.

#### Scenario: The label slides along a straight run
- **WHEN** rectangles A at (100, 100) and B at (400, 100), both 160 by 100, are joined by an elbow connector from the right anchor of A to the left anchor of B, it carries the label "Yes" centred on (330, 150), and the user presses the centre of the field and moves the pointer 30 pixels to the right and 40 pixels down at 100 % zoom without releasing, then releases
- **THEN** before the release the field is already centred on (360, 150), after the release it is still there, the connector holds the fraction 5/7 within one thousandth, its ends and its route are unchanged, and A and B have not moved

#### Scenario: The label slides around a corner
- **WHEN** an elbow connector goes from the right anchor of a rectangle A at (100, 100) of 160 by 100 to a free end at (500, 400), with the route (260, 150), (500, 150), (500, 400), it carries the label "Yes" centred on (500, 155), and the user drags the field 100 pixels down at 100 % zoom and releases
- **THEN** the field is centred on (500, 255) and the connector holds the fraction 345/490 within one thousandth

#### Scenario: The label stops at the end of the line
- **WHEN** the connector from the right anchor of A to the left anchor of B carries the label "Yes" centred on (330, 150), and the user drags the field 200 pixels to the right at 100 % zoom and releases
- **THEN** the field is centred on (400, 150), the end of the route, and the connector holds the fraction 1

#### Scenario: A drag across the line keeps the label on it
- **WHEN** the connector from the right anchor of A to the left anchor of B carries the label "Yes" centred on (330, 150), and the user drags the field 80 pixels up at 100 % zoom and releases
- **THEN** the field is still centred on (330, 150) and the history holds no new step

#### Scenario: The label slides along a curve
- **WHEN** rectangles A at (100, 100) and B at (380, 260), both 160 by 100, are joined by a curve connector from the right anchor of A to the left anchor of B, it carries the label "Yes", and the user drags its field 60 pixels to the right at 100 % zoom and releases
- **THEN** the centre of the field lies on the curve the board draws, within half a document unit, the connector holds a fraction larger than 0.5, and the route is unchanged

#### Scenario: A press on the label of an unselected connector slides it
- **WHEN** nothing is selected, the connector from the right anchor of A to the left anchor of B carries the label "Yes", and the user presses the centre of its field and drags 30 pixels to the right at 100 % zoom
- **THEN** the field slides along the line, the connector is the only selected shape, and it has not moved

#### Scenario: The selection and the other shapes stay during the slide
- **WHEN** the rectangle A and the connector from A to B, which carries the label "Yes", are selected, and the user drags the field of the label 30 pixels to the right and releases
- **THEN** A has not moved, A and the connector are still selected, and the field is centred on (360, 150)

#### Scenario: The style bar hides during the slide
- **WHEN** the connector carries the label "Yes" and is the only selected shape, and the user drags the field of its label 30 pixels to the right without releasing, then releases
- **THEN** no connector style bar and no end handle is shown during the drag, and both are shown again after the release

#### Scenario: Escape cancels the slide
- **WHEN** the connector carries the label "Yes" centred on (330, 150), the user drags its field 30 pixels to the right, presses Escape while the pointer is still down, moves the pointer further and releases
- **THEN** the field is centred on (330, 150) again, the connector holds the default fraction, and the history holds no new step

#### Scenario: A press on the label without moving changes nothing
- **WHEN** the connector carries the label "Yes" and the user presses the centre of its field, moves the pointer 3 pixels and releases
- **THEN** the field has not moved, the connector is selected and the history holds no new step

#### Scenario: A connector carries no text box
- **WHEN** a connector carries the label "Yes" and is the only selected shape, and the user clicks its field
- **THEN** no text box outline, no text box handle and no reset button is shown, and the document holds no text box for the connector
