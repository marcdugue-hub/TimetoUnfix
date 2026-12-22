## ADDED Requirements

### Requirement: The edited path of a connector travels in the file

The system SHALL write the manual path of a curve connector (see "An edited curve is the line of the connector everywhere" in `connectors`) as an optional `path` in its `connector` field, and `points` as its whole route. A connector with no manual path SHALL write no `path`, and the format version SHALL NOT change. A `path` that cannot be read, or on a connector that is not a curve, SHALL be dropped on opening, silently and with no step.

#### Scenario: An edited curve is written with its path
- **WHEN** the user inserts a knot at (320, 230) in the curve from the right anchor of a rectangle at (100, 100) to the left anchor of a rectangle at (380, 260), both 160 by 100, saves and reads `document.json`
- **THEN** the `connector` field holds `"route": "curve"`, a `path` whose `start` is `[50, 0]`, whose `end` is `[-50, 0]` and whose `knots` hold one knot `{"x": 320, "y": 230, "in": [-5, -40], "out": [5, 40]}`, and the seven `points` of its route

#### Scenario: An edited curve survives a save and an open
- **WHEN** the user saves that document and opens it in a new window
- **THEN** the new window draws the connector through the route (260, 150), (310, 150), (315, 190), (320, 230), (325, 270), (330, 310), (380, 310), still attached to the two rectangles, and selecting it shows the knot at (320, 230)

#### Scenario: A curve with no path writes no path
- **WHEN** the user draws a curve connector, saves twice at the same time and reads `document.json`
- **THEN** its `connector` field holds no `path`, and the two files are byte for byte identical

#### Scenario: A path that cannot be read opens as the automatic curve
- **WHEN** a `.ttufx` file is opened whose curve connector from the right anchor of a rectangle at (100, 100) to the left anchor of a rectangle at (380, 260) holds the `path` `{"start": [50, 0], "end": "left", "knots": 7}`
- **THEN** the file opens with no error, the route is (260, 150), (360, 150), (280, 310), (380, 310), the history holds no step, and the document is not marked as modified

#### Scenario: A path on a straight connector is dropped
- **WHEN** a `.ttufx` file is opened whose straight connector holds a `path`, and the user saves it
- **THEN** the connector is drawn as one segment and the saved `connector` field holds no `path`
