## MODIFIED Requirements

### Requirement: Alt and a drag duplicate a shape

The system SHALL duplicate shapes when the user presses the primary button on a shape with Alt held (Option on macOS) and moves the pointer 4 screen pixels or more. The duplicated shapes SHALL be the selection when the pressed shape is selected at the press, and the pressed shape alone otherwise, whether or not it belongs to a group; each of them SHALL be duplicated with everything it contains, at every depth, as "Duplicating the selection" in `clipboard` states. The originals SHALL stay where they are and change nothing. The copies SHALL be inserted the way a duplicate of `clipboard` inserts them, with new ids and with the same groups, parents and placement of a Base by the non-overlap rule, and SHALL then be selected and moved with the pointer from the press point, by the same rules as a drag of the selection: the magnet, the guides and the clamps of `base-non-overlap` apply, and a copied Base is treated by the rule as a created Base. The press SHALL NOT select, move, resize or open the pressed shape, and Alt SHALL be read at the press only: releasing it during the gesture changes nothing. The gesture SHALL be one undo step, from the insertion to the drop, and the release SHALL end it. Escape during it SHALL remove the copies and leave the document and the selection as they were before the press. A press with Alt released before the threshold SHALL be a click without a copy, selecting the pressed shape as a click does. A press with Alt on the background SHALL behave as a press without Alt (see "Selecting with a rectangle"), a press on a resize handle SHALL still resize, and a press with a creation tool armed SHALL still create the armed shape. Alt SHALL win over Shift on a shape: with both held the press duplicates, and no rectangle is drawn. A press with Alt on a **connector** SHALL NOT duplicate it: a drag that starts there SHALL move the connector, or the selection that holds it, exactly as the same drag without Alt does, and a click there SHALL select it as a click does, except the Alt click and the Alt Shift click of path editing on a selected curve or right-angle connector (see "An Alt click on the line of the curve inserts a knot", "An Alt Shift click on an interior knot removes it", "An Alt click on a segment of a right-angle connector inserts a point" and "An Alt Shift click on a point of a right-angle connector removes it" in `connectors`). An Alt drag that starts on another shape SHALL still duplicate the selection, the connectors it holds included (see "A copied connector keeps the attachments it can" in `clipboard`); the duplicate shortcut and copy and paste SHALL still copy connectors.

#### Scenario: An Alt drag on a shape duplicates it
- **WHEN** the user holds Alt, presses on a Crew bar that holds two avatars and drags the pointer 200 pixels to the right
- **THEN** a second Crew bar with two new avatars exists 200 pixels to the right, the two avatars belong to the new bar, and the original bar and its avatars are where they were and have not changed

#### Scenario: The copies are selected and the original is not
- **WHEN** the user holds Alt, presses on a free Crew bar and drags it 200 pixels to the right
- **THEN** only the new Crew bar is selected, and the original is still on the board

#### Scenario: An Alt drag on a selected shape duplicates the selection
- **WHEN** two Crew bars are selected and the user holds Alt, presses on one of them and drags 100 pixels
- **THEN** two new bars exist 100 pixels to the right and only the two new bars are selected

#### Scenario: An Alt drag on a shape of a group duplicates the shape alone
- **WHEN** two Crew bars form a group, the group is not selected, and the user holds Alt, presses on one of the bars and drags 100 pixels
- **THEN** one new bar exists 100 pixels away, it belongs to no group, the group still holds its two bars, and no group was added to the document

#### Scenario: An Alt drag inside a Base duplicates the Base
- **WHEN** a Base holds a Crew bar as member and the user holds Alt, presses on the empty inside of the Base and drags 120 pixels
- **THEN** a second Base with a second Crew bar as member exists and is the only selected shape, the copy overlaps no other Base, and the first Base and its member have not moved

#### Scenario: An Alt drag on the background draws a rectangle
- **WHEN** a Base is selected, the user holds Alt, presses on the background and drags a rectangle over a Crew bar
- **THEN** a rectangle is drawn, only the Crew bar is selected, and no shape was added

#### Scenario: A copied Base starts beside the Bases it would overlap
- **WHEN** the non-overlap rule is on and the user holds Alt and drags a Base by a few pixels
- **THEN** the copy overlaps no other Base when it is inserted, keeps the same offset from its members as the original, and follows the pointer from there

#### Scenario: An Alt click selects the shape and adds no copy
- **WHEN** a Base is selected and the user holds Alt, presses on a Turf, moves the pointer 3 pixels and releases
- **THEN** the Turf is the only selected shape, no shape was added, and the document holds no new step

#### Scenario: Alt and Shift together duplicate
- **WHEN** a Base is selected and the user holds Alt and Shift, presses on a Crew bar and drags 100 pixels
- **THEN** a new Crew bar exists 100 pixels away, only the new bar is selected, and no rectangle is drawn

#### Scenario: An Alt press on a resize handle still resizes
- **WHEN** a Base is selected and the user holds Alt and drags its bottom right handle
- **THEN** the Base is resized and no rectangle is drawn

#### Scenario: A modifier changes nothing with a creation tool armed
- **WHEN** the user presses the Governance Crew tile and then holds Alt and clicks the empty canvas
- **THEN** one Governance Crew is created and no rectangle is drawn

#### Scenario: An Alt drag on a connector moves it and adds no copy
- **WHEN** a connector has a free start at (300, 300) and a free end at (500, 400), the magnet is off, and the user holds Alt, presses its line and drags 100 pixels to the right at 100 % zoom
- **THEN** no shape was added, the connector is the only selected shape, its ends are at (400, 300) and (600, 400), and one undo gives back its former ends

#### Scenario: An Alt drag on a selected connector moves the selection
- **WHEN** the same connector and a free Crew bar are selected, and the user holds Alt, presses the line of the connector and drags 100 pixels to the right
- **THEN** no shape was added and the connector and the Crew bar have both moved 100 document units to the right

#### Scenario: An Alt drag on another shape still duplicates the selected connector
- **WHEN** two rectangles and the connector that joins them are selected, and the user holds Alt, presses one of the rectangles and drags 200 pixels to the right
- **THEN** two new rectangles and a new connector joining them exist, and only the three copies are selected

#### Scenario: An Alt drag on a selected right-angle connector moves it and adds no copy
- **WHEN** a right-angle connector has a free start at (300, 300) and a free end at (500, 400), is the only selected shape, the magnet is off, and the user holds Alt, presses its line at (340, 300), away from its handles, and drags 100 pixels to the right at 100 % zoom
- **THEN** no shape was added, no point was inserted, its ends are at (400, 300) and (600, 400), and one undo gives back its former ends
