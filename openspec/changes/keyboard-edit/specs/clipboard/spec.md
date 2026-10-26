# Spec Delta

## ADDED Requirements

### Requirement: Pasting the same copy again cascades

The system SHALL keep a memory of the last paste, so that a user who pastes the same clipboard content again with the pointer at the same place sees the copies instead of stacking them. When the clipboard holds the content of the previous paste and the paste center equals the center of that paste, the pasted group SHALL be placed 24 document units further right and 24 further down than the previous paste of that content, cumulatively: the second paste 24 units away, the third 48, and so on. Each paste SHALL otherwise follow the rules of "Pasting shapes": the center of the pasted group, with its cumulative offset, is the point the paste would put at the pointer, and the non-overlap rule then places a group that holds a Base beside the Bases it would overlap. The memory SHALL hold one content and one place, and SHALL be dropped when the clipboard content changes, when the paste center changes, when another content is pasted, and when another command changes the document (a move, a resize, a creation, a deletion, a duplicate, a cut, a group command, a composition command, an undo or a redo). The cascade SHALL belong to the paste alone: the duplicate command (Cmd/Ctrl+D) SHALL keep its own 24-unit offset and SHALL neither read nor write the memory. Each paste SHALL remain one undo step, and reading the clipboard SHALL change nothing.

#### Scenario: Three pastes at the same place cascade by 24

- **WHEN** the clipboard holds a copy of a Crew bar and the user presses the paste shortcut three times with the pointer resting on the same point of the board
- **THEN** the three new bars are 24 and 48 document units right and down from the first one, only the last pasted bar is selected, and the history holds three steps

#### Scenario: A paste after the pointer moved starts again

- **WHEN** the clipboard holds a copy of a Crew bar, the user pastes it at a point, pastes it again at another point, and then pastes it again at the first point
- **THEN** the second paste is at its own point with no offset, and the third is at the first point with no offset

#### Scenario: Another copy resets the cascade

- **WHEN** the user pastes a copy of a Crew bar twice at the same point, copies a Turf, and pastes the Turf at that same point
- **THEN** the Turf is at the point with no offset, and a later paste of the Crew bar at the point starts again with no offset

#### Scenario: Another command resets the cascade

- **WHEN** the user pastes a copy of a Crew bar, drags the pasted bar, and pastes the same copy again at the same point
- **THEN** the second paste is at the point with no offset

#### Scenario: The cascade moves no shape already on the board

- **WHEN** the user pastes a copy of a Crew bar three times at the same point
- **THEN** the first and the second pasted bar have not moved when the third is added, and no other shape of the document has moved
