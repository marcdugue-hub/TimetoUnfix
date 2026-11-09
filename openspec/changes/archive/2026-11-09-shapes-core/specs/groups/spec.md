## ADDED Requirements

### Requirement: A free shape is grouped like any shape

The system SHALL let the user group, ungroup, select, move, copy and delete the free shapes of `shapes` with the rules of this capability, as any shape: a free shape MAY be grouped with other free shapes, with free elements and with unFIX elements; a click on it selects its whole group; a drag of the group moves it with the group, as one undo step; grouping SHALL NOT change its parent, its place in the paint order or its style. A double click on a free shape of a selected group SHALL open its text, as for any shape of a group.

#### Scenario: Two free shapes grouped move together
- **WHEN** the user selects an oval and a rectangle, presses the group shortcut, and drags the oval 80 pixels to the right
- **THEN** the oval and the rectangle have both moved by 80 document units, and one undo puts both back

#### Scenario: A click on a grouped free shape selects its group
- **WHEN** a diamond and a Crew bar form a group and the user clicks the diamond
- **THEN** the diamond and the Crew bar are the selected shapes

#### Scenario: A double click edits a free shape of a group
- **WHEN** a triangle belongs to a selected group and the user double clicks it and types "Risk"
- **THEN** the triangle is open for editing, it is the only selected shape, and it holds "Risk"
