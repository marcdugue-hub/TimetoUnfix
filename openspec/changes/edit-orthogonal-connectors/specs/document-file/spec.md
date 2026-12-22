## ADDED Requirements

### Requirement: The edited right-angle route of a connector travels in the file

The system SHALL write the manual route of a right-angle connector (see "An edited right-angle route is the line of the connector everywhere" in `connectors`) as an optional `waypoints` in its `connector` field, the list of its interior points as `[x, y]` pairs in document coordinates, and `points` as its whole route. A connector with no manual route SHALL write no `waypoints`, and the format version SHALL NOT change. The reading of a connector SHALL drop `waypoints` that cannot be read, that are empty, or two consecutive of which lie on neither one horizontal nor one vertical line (within one millionth of a document unit), and the server of an online board SHALL read the patches with that same reading; on opening, `waypoints` held by a connector whose route is not `elbow` SHALL be dropped too. Each drop SHALL be silent and add no step; the point next to each end SHALL slide to stay in line with it, as when its shape moves.

#### Scenario: An edited right-angle route is written with its waypoints
- **WHEN** the user Alt-clicks (330, 250) on the selected right-angle connector from the right anchor of a rectangle at (100, 100) to the left anchor of a rectangle at (400, 300), both 160 by 100, saves and reads `document.json`
- **THEN** the `connector` field holds `"route": "elbow"`, the `waypoints` `[[330, 150], [330, 250], [330, 350]]`, and the five `points` of its route

#### Scenario: An edited right-angle route survives a save and an open
- **WHEN** the user saves that document and opens it in a new window
- **THEN** the new window draws the connector through the route (260, 150), (330, 150), (330, 250), (330, 350), (400, 350), still attached to the two rectangles, and selecting it shows a point handle at (330, 250)

#### Scenario: A right-angle connector with no manual route writes no waypoints
- **WHEN** the user draws a right-angle connector, saves twice at the same time and reads `document.json`
- **THEN** its `connector` field holds no `waypoints`, and the two files are byte for byte identical

#### Scenario: Waypoints that cannot be read open as the automatic route
- **WHEN** a `.ttufx` file is opened whose right-angle connector from the right anchor of a rectangle at (100, 100) to the left anchor of a rectangle at (400, 300) holds the `waypoints` `"left"`
- **THEN** the file opens with no error, the route is (260, 150), (330, 150), (330, 350), (400, 350), the history holds no step, and the document is not marked as modified

#### Scenario: Waypoints that are not orthogonal are dropped on opening
- **WHEN** a `.ttufx` file is opened whose same right-angle connector holds the `waypoints` `[[330, 150], [360, 350]]`
- **THEN** the route is (260, 150), (330, 150), (330, 350), (400, 350), the history holds no step, and the document is not marked as modified

#### Scenario: Waypoints on a curve connector are dropped
- **WHEN** a `.ttufx` file is opened whose curve connector holds `waypoints`, and the user saves it
- **THEN** the connector is drawn as its curve and the saved `connector` field holds no `waypoints`
