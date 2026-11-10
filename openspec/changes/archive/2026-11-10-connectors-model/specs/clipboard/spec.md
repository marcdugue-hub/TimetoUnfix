## ADDED Requirements

### Requirement: A copied connector keeps the attachments it can

The system SHALL copy a connector (see `connectors`) when it is part of what is copied, cut, duplicated with the shortcut or with a drag with Alt (see "Alt and a drag duplicate a shape" in `board-interaction`), as any shape: the copy of the connector SHALL keep its route kind, its style fields and its place among the copies in the paint order. An end attached to a shape **that is also copied** SHALL be attached to the copy of that shape, at the same anchor; an end attached to a shape **left out of the copy** SHALL become a free end at the point where it lay, and a free end SHALL stay free; the ends of the copy are then moved with the copies (by the offset of a duplicate, by the placement of a paste, by the pointer of a drag with Alt), and the route of the copy is computed again. In the text of the clipboard, an attached end SHALL name its shape by the id local to the copy; an end that names a shape that is not in the copy, a shape that is not connectable or no shape at all SHALL be pasted as a free end at the point it holds, and the paste SHALL NOT be refused for it. A copy SHALL hold only the connectors that are selected or inside a selected group: copying shapes SHALL NOT add the connectors that join them. A cut SHALL put on the clipboard what a copy of the same selection holds and SHALL then delete, with the cut shapes, the connectors attached to them (see "Deleting an element deletes the connectors attached to it" in `shape-lifecycle`), in the same undo step, the connectors that were not selected leaving no copy on the clipboard. These rules SHALL hold when the copy is pasted on another page or in another document, where the attached ends point to the pasted shapes. Each paste, duplicate and drag with Alt SHALL stay one undo step.

#### Scenario: A duplicate of two joined elements and their connector stays joined
- **WHEN** two rectangles and the connector that joins them are selected and the user presses the duplicate shortcut
- **THEN** a second connector joins the two new rectangles at the same anchors, 24 document units to the right and 24 down from the first, and the first connector is unchanged

#### Scenario: A connector duplicated alone has free ends
- **WHEN** a connector attached at both ends is the only selected shape and the user presses the duplicate shortcut
- **THEN** a new connector exists with two free ends, each 24 units to the right and 24 down from the matching end of the first, and no rectangle was added

#### Scenario: A copy of a connector with one of its elements keeps that end
- **WHEN** a rectangle A and the connector from A to a rectangle B are selected, the user copies them and pastes with the pointer over the board
- **THEN** the pasted connector starts on the anchor of the pasted A and its other end is free, at the place of the end on B moved by the offset of the paste

#### Scenario: Copying joined shapes copies no connector
- **WHEN** two rectangles joined by a connector are selected without it, and the user copies them and pastes
- **THEN** two rectangles are pasted and no connector is added

#### Scenario: A copy pasted on another page keeps its attachments
- **WHEN** two rectangles and the connector that joins them are copied on the first page and pasted on the second page
- **THEN** the second page holds two rectangles and a connector attached to them, with ids that the first page does not have, and the first page is unchanged

#### Scenario: A cut deletes the connectors of the cut shapes
- **WHEN** rectangles A and B are joined by a connector, the user selects A alone, cuts it, and pastes it
- **THEN** the cut removes A and the connector in one step, and the paste adds a rectangle and no connector

#### Scenario: An Alt drag of joined elements keeps them joined
- **WHEN** two rectangles and the connector that joins them are selected and the user holds Alt, presses one of the rectangles and drags 200 pixels to the right
- **THEN** a new connector joins the two new rectangles, the originals and their connector have not changed, and one undo removes the three copies

#### Scenario: An end that names no copied shape is pasted free
- **WHEN** the clipboard holds a copy of this application with a connector whose end names a shape that is not in the copy, and the user pastes it
- **THEN** the connector is pasted with that end free at the point the copy holds for it, moved by the offset of the paste, and no error is shown
