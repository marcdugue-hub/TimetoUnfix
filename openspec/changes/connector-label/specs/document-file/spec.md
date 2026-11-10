## ADDED Requirements

### Requirement: The label of a connector travels in the file

The system SHALL write the label of a connector (see "The label of a connector sits on its line" in `connectors`) in `document.json` with the fields every text of a shape uses: its text in the `text` field of the shape, in the format of `rich-text` (see "The text of a shape travels in the file"), and its text color in `textColor`, written only when it is set (see "The font and the text color of a shape travel in the file"); and its fraction along the route in an optional `labelAt` of the `connector` field (see "A connector travels in the file"), a number between 0 and 1 written only when the connector carries a label and the fraction is not 0.5, its default. A connector that carries no label SHALL write no `text` and no `labelAt`, so that a file with no label is written exactly as before, and the format version SHALL NOT change. On opening, a `labelAt` that is missing or is not a number SHALL be read as 0.5, and a number below 0 or above 1 SHALL be read as 0 or 1; none of this SHALL refuse the file, show an error, add an undo step or mark the document as modified. Saving SHALL stay repeatable: two saves of the same document at the same time SHALL give the same bytes.

#### Scenario: A label survives a save and an open
- **WHEN** a page holds two rectangles joined by a connector that carries the label "Yes" in Red, slid to the fraction 0.25, and the user saves and opens the file in a new window
- **THEN** the new window draws the label "Yes" in `#bf3a39` at the fraction 0.25 of the route of the connector, with the line cut behind it

#### Scenario: A label is written with its text and its fraction
- **WHEN** the user saves the same document and reads `document.json`
- **THEN** the connector holds the `text` of its label, whose letters are "Yes", the `textColor` `#bf3a39`, and a `connector` field holding `"labelAt": 0.25`

#### Scenario: A label in the middle writes no fraction
- **WHEN** a connector carries the label "Yes" that was never slid, the user saves twice at the same time and reads `document.json`
- **THEN** its `connector` field holds no `labelAt`, and the two files are byte for byte identical

#### Scenario: A connector with no label writes no text
- **WHEN** a connector carries no label and the user saves and reads `document.json`
- **THEN** the connector holds no `text`, no `textColor` and no `labelAt`

#### Scenario: A fraction that cannot be read opens in the middle
- **WHEN** a `.ttufx` file is opened whose connector carries the text "Yes" and the `labelAt` `"half"`, and a second connector carries the text "No" and the `labelAt` 7
- **THEN** the file opens with no error and unmodified, the first label is drawn at the fraction 0.5 of its route and the second at the end of its route, the fraction 1
