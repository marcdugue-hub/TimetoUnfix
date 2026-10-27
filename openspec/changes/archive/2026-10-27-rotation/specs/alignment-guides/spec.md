# Spec Delta

## MODIFIED Requirements

### Requirement: A move snaps to the alignment lines of the other shapes

While a move gesture runs and the guides setting is on, the system SHALL take the axis-aligned bounding box of the moved set and its six lines: left, center and right (vertical lines) and top, middle and bottom (horizontal lines). The moved set SHALL be the selection with its units: a group SHALL count for its bounding box, and a Base SHALL carry its members, which are part of the moved set and SHALL never be references. The references SHALL be every other shape taken alone, and the parent Base of the moved shapes, each with the same six lines over the axis-aligned box of its turned outline (see `rotation`), which is the box of the shape when it carries no angle. On each axis independently, the system SHALL find the smallest distance between a moved line and a reference line of the same orientation, and when that distance is at most 6 screen pixels converted with the camera zoom, it SHALL move the whole moved set by that distance so that the two lines coincide. Several candidates at the same smallest distance SHALL all give a guide. After the shift, every moved line and every reference line that coincide within 0.01 of a document unit SHALL give one guide. The two axes SHALL be independent, so a move MAY shift on one axis only, or on both. The computation SHALL be made afresh at every pointer move, from the pointer position and the state at the press, and SHALL never accumulate.

#### Scenario: A left edge snaps to the left edge of another shape
- **WHEN** two Crew bars stand apart and the user drags one so that its left edge would land 4 document units to the right of the other's left edge at 100 %
- **THEN** the moving bar stops with its left edge on the other's left edge, and one vertical guide is drawn on that line

#### Scenario: A center snaps to the center of another shape
- **WHEN** two Crew bars stand apart and the user drags one so that its centre would land 5 document units to the left of the other's centre at 100 %
- **THEN** the moving bar stops with its centre on the other's centre, and one vertical guide is drawn on that line

#### Scenario: A middle snaps to the middle of another shape
- **WHEN** two Crew bars stand one above the other and the user drags the upper one down so that its middle would land 4 document units above the other's middle at 100 %
- **THEN** the moving bar stops with its middle on the other's middle, and one horizontal guide is drawn on that line

#### Scenario: A dragged shape snaps to its parent Base
- **WHEN** a Crew bar is a member of a Base and the user drags the bar alone so that its top edge would land 4 document units below the top edge of the box of its Base at 100 %
- **THEN** the bar stops with its top edge on the top edge of the Base's box, and one horizontal guide is drawn on that line

#### Scenario: A Base and its members snap as one block
- **WHEN** a Base whose member overhangs its left edge is dragged so that the left edge of the bounding box of the Base and the member would land 4 document units to the right of another Base's left edge at 100 %
- **THEN** the bounding box's left edge is on the other Base's left edge, the Base and its member have moved by the same offset, and one vertical guide is drawn

#### Scenario: Two guides are drawn at once
- **WHEN** the user drags a bar so that its left edge comes within the threshold of another bar's left edge and its top edge comes within the threshold of a third bar's top edge
- **THEN** both alignments are taken, and one vertical and one horizontal guide are drawn

#### Scenario: No guide beyond the threshold
- **WHEN** the user drags a bar so that its left edge stops 7 screen pixels to the right of another bar's left edge at 100 %
- **THEN** the bar stops where the pointer puts it and no guide is drawn

#### Scenario: The threshold follows the zoom
- **WHEN** the camera is at 200 % and the user drags a bar so that its left edge would land 4 document units from another bar's left edge, and does the same at 100 %
- **THEN** at 200 % the bar stops where the pointer puts it with no guide, because 8 screen pixels is beyond the threshold, and at 100 % its left edge is on the other's left edge with one vertical guide, because 4 screen pixels is within it

#### Scenario: A turned Post-it aligns on the box of its turned outline
- **WHEN** a Post-it carries the angle 30 and the user drags it so that the left edge of the axis-aligned bounding box of its turned outline would land 4 document units to the right of another bar's left edge at 100 %
- **THEN** it stops with that left edge on the bar's left edge, and one vertical guide is drawn on that line
