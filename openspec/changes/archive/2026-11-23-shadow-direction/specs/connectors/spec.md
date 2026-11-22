## ADDED Requirements

### Requirement: A selected connector shows its two end handles

The system SHALL draw a selected connector with a handle on each of its two ends, at the points where its route starts and ends, drawn in screen pixels so that their size does not follow the zoom, in place of the box outline, the eight resize handles and the rotation handle that a selected shape shows; it SHALL show none of these for a connector. A press within 7 screen pixels of the centre of an end handle SHALL start the drag of that end (see "Dragging an end of a selected connector detaches and attaches it") and SHALL win over the line, over the label and over every shape under it; a press elsewhere on the line SHALL select and drag the connector as before. A connector SHALL show neither the shape toolbar of `shape-toolbar` nor the shape style bar of `shapes`: a selection of connectors shows the connector style bar of "Selecting connectors shows the connector style bar", and the end handles stay drawn while it is shown. A double click on a connector, and Enter while it is the only selected shape, SHALL open its label for editing (see "A double click on a connector opens its label").

#### Scenario: A selected connector shows two end handles
- **WHEN** the user clicks the line of a connector from (300, 300) to (500, 400)
- **THEN** a handle is drawn at (300, 300) and one at (500, 400), and no resize handle, no rotation handle and no box outline is drawn for it

#### Scenario: Enter opens the empty label of a connector
- **WHEN** the user clicks the line of a connector that carries no label and then presses Enter
- **THEN** the label of the connector is open for editing, empty, and the connector is still the only selected shape

#### Scenario: A selected connector shows no shape toolbar
- **WHEN** the user clicks the line of a connector
- **THEN** no element with the test id `shape-toolbar` or `shape-style-toolbar` is shown, the connector style bar is shown, and the two end handles are drawn

## MODIFIED Requirements

### Requirement: Dragging an end of a selected connector detaches and attaches it

The system SHALL start the drag of one end of a selected connector when the user presses its end handle (see "A selected connector shows its two end handles") and moves the pointer 4 screen pixels or more. During the drag that end SHALL leave its anchor or its point and follow the pointer, free at the point of the pointer or attached by the rule of "An end snaps to the connection handle of an element", with the route computed again at each move; the other end SHALL NOT change. At the release the end SHALL stay as the last position of the pointer gives it: attached to the anchor of the target handle, or free at the pointer. The selection SHALL NOT change, the connector SHALL keep its place in the free stack, and no shape other than the connector SHALL change: the non-overlap rules of `base-non-overlap`, the magnet and the guides SHALL NOT apply, and moving an end SHALL never move or resize an element. A press on an end handle released before 4 screen pixels of movement SHALL change nothing and SHALL add no undo step. Escape during the drag SHALL give back the end and the route of the press, SHALL add no undo step, and SHALL ignore the rest of the gesture, including the release.

#### Scenario: Dragging an attached end leaves it free
- **WHEN** rectangles A at (100, 100) and B at (400, 100), both 160 by 100, are joined by an elbow connector from the right anchor of A to the left anchor of B, the connector is selected at 100 % zoom, and the user drags its end handle at (400, 150) to (500, 400), away from every shape, and releases
- **THEN** the connector still starts attached to the right anchor of A, ends free at (500, 400), its route is (260, 150), (500, 150), (500, 400), it is still the only selected shape, and A and B have not moved

#### Scenario: Dropping a free end on a handle attaches it
- **WHEN** an elbow connector goes from the right anchor of A to a free end at (500, 400), it is selected, and the user drags its end handle at (500, 400) to the bottom connection handle of B, at (480, 214), and releases
- **THEN** the connector ends attached to the bottom anchor of B, at (480, 200)

#### Scenario: Moving the start of a connector to another element
- **WHEN** a rectangle C of 160 by 100 lies at (100, 300), the connector from the right anchor of A to the left anchor of B is selected, and the user drags its start handle at (260, 150) to the right connection handle of C, at (274, 350), and releases
- **THEN** the connector starts attached to the right anchor of C, at (260, 350), and still ends attached to the left anchor of B

#### Scenario: A press on an end handle over an element drags the end
- **WHEN** the connector from the right anchor of A to the left anchor of B is selected and the user presses its end handle at (400, 150), on the edge of B, and drags the pointer 100 pixels down
- **THEN** the end of the connector follows the pointer, B is not selected and has not moved, and the connector is still the only selected shape

#### Scenario: A press on an end handle without moving changes nothing
- **WHEN** the connector from the right anchor of A to the left anchor of B is selected and the user presses its end handle, moves the pointer 3 pixels and releases
- **THEN** the connector still ends attached to the left anchor of B, it is still the only selected shape, and the history holds no new step

#### Scenario: Escape gives the end back
- **WHEN** the connector from the right anchor of A to the left anchor of B is selected, the user drags its end handle to (500, 400), presses Escape before releasing, moves the pointer further and releases
- **THEN** the connector ends attached to the left anchor of B, its route is (260, 150), (400, 150), and the history holds no new step

#### Scenario: An end is not attached to the anchor of the other end
- **WHEN** the connector from the right anchor of A to the left anchor of B is selected and the user drags its end handle to the right connection handle of A, at (274, 150), and releases
- **THEN** the connector still starts attached to the right anchor of A and ends free at (274, 150)

## REMOVED Requirements

### Requirement: A selected connector shows a handle on each end

**Reason**: Replaced by "A selected connector shows its two end handles" (change `shadow-direction`, issue #176): the scenario "A connector opens no text" kept a name that contradicts its THEN lines, and the validator refuses a renamed scenario inside a MODIFIED requirement and the same requirement name in REMOVED and ADDED.

**Migration**: The requirement text and every scenario are kept word for word; only the requirement name, the scenario name listed in the design (D6) change, and the note "(the scenario keeps its name, ...)" is removed. No behavior changes. Tests named after the old requirement are renamed after the new one.
