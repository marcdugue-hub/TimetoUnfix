## ADDED Requirements

### Requirement: A connector belongs to the page of its elements

The system SHALL keep a connector (see `connectors`) and the shapes its ends are attached to on one page: an end SHALL only be attached to a shape of the page that holds the connector, and no gesture SHALL attach it to a shape of another page. Duplicating a page SHALL copy its connectors with its shapes, each attached end of a copy being attached to the copy of its shape at the same anchor and each free end staying free at the same point, under new ids; the original page SHALL NOT change. A copy pasted on another page SHALL follow "A copied connector keeps the attachments it can" in `clipboard`, and an attachment to another page read from a file SHALL open as a free end (see "A connector travels in the file" in `document-file`).

#### Scenario: Duplicating a page keeps the connectors attached to the copies
- **WHEN** the first page holds two rectangles joined by a connector and a connector with two free ends, and the user duplicates the page
- **THEN** the new page holds two rectangles, a connector attached to them at the same anchors and a connector with the same two free ends, none of their ids is an id of the first page, and the connectors of the first page are still attached to the rectangles of the first page

#### Scenario: Undoing a page duplicate removes its connectors
- **WHEN** the user duplicates a page that holds a connector and presses undo once
- **THEN** the copied page and its connector are gone and the first page still holds its connector, attached as before
