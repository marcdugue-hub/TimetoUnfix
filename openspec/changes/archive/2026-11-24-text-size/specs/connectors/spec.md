## MODIFIED Requirements

### Requirement: The label of a connector wraps at 200 units

The system SHALL lay out the label of a connector at the fixed font size of its kind, 14 document units, or at the imposed text size of the connector when it holds one (see `text-style`), with the line height 1.3, in the font of the system unless the connector holds a font read from a file (see `text-style`), and SHALL wrap its lines at a width of **200 document units**: a word that does not fit on the line goes to the next one, and a word wider than 200 is broken at that width. The field of the label SHALL be the box of its laid out lines: as wide as its widest line and never wider than 200, as high as its lines, and centred on the point of the label (see "The label of a connector sits on its line"); it SHALL grow and shrink with its text and with its size, so that a label at an imposed size is never cut, and SHALL never change the route, the ends or the box of the connector; the cut of the line follows the field (see "The line of a connector is cut behind its label"). The size of the field SHALL be measured by the page from the drawn text and SHALL reach the system as data of the recorded inputs, as the measure of every other text (decision 0013). The field SHALL have no fill and no outline: only its letters are drawn, and the board shows through between them.

#### Scenario: A short label is one line narrower than its maximum width
- **WHEN** the connector from the right anchor of A at (100, 100) to the left anchor of B at (400, 100), both 160 by 100, carries the label "Yes"
- **THEN** the field of the label is one line high, 18.2 document units within half a unit, narrower than 40 document units, and centred on (330, 150)

#### Scenario: A long label wraps at 200
- **WHEN** the same connector carries the label "The platform team funds the shared payment service every quarter of the year"
- **THEN** the field of the label is at most 200 document units wide and wider than 150, it is at least two lines high, every letter lies inside it, and it is still centred on (330, 150)

#### Scenario: The field follows the text
- **WHEN** the same connector carries the label "Yes", and the user opens it, adds " and no" at the end and leaves the edit mode
- **THEN** the field of the label is wider than before, still one line high, and still centred on (330, 150)

#### Scenario: The label is drawn with no fill and no outline
- **WHEN** the same connector carries the label "Yes"
- **THEN** the drawing of the label holds its letters and no filled surface and no outline around its field

#### Scenario: A label at an imposed size grows its field
- **WHEN** a connector carries the label "Yes" and the user gives it the size 40 in the toolbar of the open label and leaves the edit mode
- **THEN** "Yes" is drawn at 40, whole, the field of the label holds it, the line is cut behind the grown field, and the route and the ends of the connector have not moved

#### Scenario: A label at an imposed size still wraps at 200
- **WHEN** a connector carries a label of twenty words and the user gives it the size 24
- **THEN** the label is drawn at 24 on several lines, and its field is no wider than 200 units
