## ADDED Requirements

### Requirement: A connector travels in the file

The system SHALL write a connector (see `connectors`) in `document.json` as a shape of the kind `connector`, with its id, its place in the paint order of its page, its group and its style fields as any shape, its box being the box of its route, and with an optional `connector` field that only a connector holds: `from` and `to`, its two ends, each holding the point `x` and `y` where the end lies and, for an attached end, the id of its shape in `shape` and its anchor in `anchor` (`top`, `right`, `bottom` or `left`); `route`, `elbow` or `straight`; and `points`, the route as it was last drawn. A shape that is not a connector SHALL hold no `connector` field, so that a file with no connector is written exactly as before, and the format version SHALL NOT change. On opening, the system SHALL read each end back as it was written and SHALL then, once and in memory, turn into a free end at the point it holds every attached end whose `shape` names no shape of the same page, names a shape of a kind that is not connectable, or whose `anchor` is missing or not one of the four words; a `route` that is missing or is not one of the two words SHALL be read as `elbow`; and the route of every connector SHALL be computed again from its ends, whatever `points` the file holds. None of this SHALL refuse the file, show an error, add an undo step or mark the document as modified; the next save writes what was read and normalised. A `connector` field that cannot be read at all on a shape of the kind `connector` SHALL make that shape a connector with two free ends at the corners of its box, top left to bottom right. Saving SHALL stay repeatable: two saves of the same document at the same time SHALL give the same bytes.

#### Scenario: A connector survives a save and an open
- **WHEN** a page holds two rectangles joined by an elbow connector from the right anchor of the first to the left anchor of the second and a straight connector with two free ends, the user saves and opens the file in a new window
- **THEN** the new window holds the two connectors with the same ids, the same ends, anchors and routes, the elbow one attached to the two rectangles, and dragging one rectangle there moves the end of the connector with it

#### Scenario: A connector is written with its ends and its route
- **WHEN** the user saves a document holding an elbow connector from the right anchor of a rectangle `shape-1` to a free end at (500, 400), and reads `document.json`
- **THEN** the connector holds the kind `connector`, a `connector` field whose `from` holds `"shape": "shape-1"`, `"anchor": "right"` and the point of that anchor, whose `to` holds `"x": 500`, `"y": 400` and no `shape`, the `route` `elbow` and the `points` of its route, and no other shape of the file holds a `connector` field

#### Scenario: An attachment to a missing element opens as a free end
- **WHEN** a `.ttufx` file is opened whose connector has its end attached to the shape `crew-9`, which the file does not hold, at the point (480, 300)
- **THEN** the file opens with no error, the connector has a free end at (480, 300), the history holds no step, and the document is not marked as modified

#### Scenario: An attachment to a shape of another page opens as a free end
- **WHEN** a `.ttufx` file of two pages is opened whose connector on the first page is attached to a shape of the second page
- **THEN** the file opens with no error and that end of the connector is free at the point the file holds for it

#### Scenario: An attachment to a kind that cannot be attached opens as a free end
- **WHEN** a `.ttufx` file is opened whose connector has an end attached to an avatar
- **THEN** that end is free at the point the file holds for it, and the avatar is unchanged

#### Scenario: An unknown route opens as elbow
- **WHEN** a `.ttufx` file is opened whose connector holds the route `curved` and two ends attached to two rectangles
- **THEN** the connector is drawn with the elbow route, and a save writes `elbow`

#### Scenario: The route of an opened connector is computed again
- **WHEN** a `.ttufx` file is opened whose elbow connector joins the right anchor of a rectangle at (100, 100) to the left anchor of a rectangle at (400, 300), both 160 by 100, and holds the points (0, 0), (10, 10)
- **THEN** the route of the connector is (260, 150), (330, 150), (330, 350), (400, 350)

#### Scenario: A file without connectors is written as before
- **WHEN** the user saves the same document holding no connector twice at the same time
- **THEN** no shape of `document.json` has a `connector` field and the two files are byte for byte identical
