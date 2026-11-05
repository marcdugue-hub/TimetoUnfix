# alignment-guides Specification

## Purpose

Defines the alignment guides that help the user line up the shapes of a board while a move or a resize runs: the six alignment lines of a box and of its neighbouring shapes, the distance threshold, the snapping of the moved set and of the dragged edges, the matching of a width and of a height, the one-pixel magenta lines and the size markers the user sees, and the document setting that turns them on or off. The guides are an editor aid: they add no rule of the unFIX model (`unfix/02-lire-le-schema.md`, "Not established" states no alignment rule, and `unfix/17-regles-implicites.md` states none either).

## Requirements

### Requirement: The guides are a document setting that is on by default

The system SHALL keep the guides in a document setting, `guides`, in the document and in the file (see `document-file`), on by default, so that a new document and a file written before the setting existed both have the guides on. The user SHALL turn the setting on and off with a switch of the settings panel of the Display group (see `icon-toolbar`, "The Display group is one button that unfolds a panel of the behavior settings"), which SHALL take effect at once, SHALL NOT be an undo step, SHALL NOT change another setting and SHALL move no shape. With the setting off, a move and a resize SHALL NOT shift an edge or a size onto an alignment, and no guide and no size marker SHALL be drawn. No modifier key SHALL suspend the guides: the only control that turns them off is the switch. Alt starts a rectangle selection (see `board-interaction`) and is never an exception for the guides, and Shift and Alt keep only the effects that "A resize snaps the dragged edges and the sizes to the other shapes" gives them; neither ever stops the edge alignment.

#### Scenario: The guides are on in a new document
- **WHEN** the board is opened
- **THEN** the guides switch is on and exposed as `aria-checked="true"`, and a move that comes within the threshold of an alignment snaps and draws a guide

#### Scenario: The guides switch off stops the snapping and the guides
- **WHEN** the user turns the guides switch off and drags a shape so that its left edge would land within the threshold of another shape's left edge
- **THEN** the shape stops where the pointer puts it, off the other's left edge, and no guide is drawn

#### Scenario: Turning the guides switch moves nothing
- **WHEN** shapes are on the board with one of them selected and the user turns the guides switch off and then on
- **THEN** no shape has moved or changed size, the selection is unchanged, and the history holds no new step

#### Scenario: The guides switch changes no other setting
- **WHEN** the user turns the guides switch off
- **THEN** the Base non-overlap, member resize, member scaling, shadows, grid and snap switches keep their state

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

### Requirement: A resize snaps the dragged edges and the sizes to the other shapes

While a resize gesture runs and the guides setting is on, the system SHALL snap only the edges the dragged handle moves: a vertical dragged edge to the left, center and right lines of the other shapes, and a horizontal dragged edge to their top, middle and bottom lines, taken over the axis-aligned box of each reference with its rotation ignored, excluding the shapes the gesture moves. The opposite edges SHALL stay where they are. In addition, the new width SHALL snap to the width of another shape when the difference is at most the threshold, and the new height to the height of another shape likewise, which SHALL draw a dimension marker on both shapes (see "The guides are drawn while the gesture runs"). When an edge alignment and a size match are both within the threshold on one axis, the smaller distance SHALL win, measured between the dragged edge and the reference line for an alignment and between the new size and the reference size for a size match; on a tie the edge alignment SHALL win. The threshold SHALL be 6 screen pixels converted with the camera zoom, and the computation SHALL be made afresh at every pointer move from the state at the press. With Alt held the dragged edge SHALL still snap, and the opposite edge SHALL move by the same amount so that the center stays where it is. With Shift held on a corner the dragged edges SHALL still snap and the ratio SHALL be applied after the snap, so that the ratio decides the final size when the snap and the ratio disagree. Neither modifier SHALL ever match a size. The minimum size of the kind SHALL be applied after the snap and SHALL win over it.

#### Scenario: A dragged edge snaps to the aligned edge of another shape
- **WHEN** the user drags the right handle of a bar so that its right edge would land 4 document units from the left edge of another bar at 100 %
- **THEN** the right edge is on that line, the left edge of the resized bar has not moved, and one vertical guide is drawn on that line

#### Scenario: A width snaps to the width of another shape
- **WHEN** the user drags the right handle of a bar so that its width would be 4 document units away from the width of another bar, with no alignment line that close
- **THEN** the width is the width of the other bar, and a dimension marker is drawn along the width of both bars

#### Scenario: A height snaps to the height of another shape
- **WHEN** the user drags the bottom handle of a bar so that its height would be 4 document units away from the height of another bar, with no alignment line that close
- **THEN** the height is the height of the other bar, and a dimension marker is drawn along the height of both bars

#### Scenario: The smaller distance wins on an axis
- **WHEN** on one axis an alignment line is 2 document units away and a size match is 5 document units away, and then the two distances are swapped
- **THEN** the nearer of the two is taken: the dragged edge lands on the line with a guide in the first case, and the size matches with a marker in the second

#### Scenario: An edge alignment wins at a tie
- **WHEN** on one axis an alignment line and a size match are both 4 document units away
- **THEN** the dragged edge lands on the line with a guide, and no dimension marker is drawn

#### Scenario: With Alt the dragged edge still snaps
- **WHEN** the user drags the right handle of a bar with Alt held so that its right edge would land 4 document units from the left edge of another bar
- **THEN** the right edge is on that line, the left edge has moved by the same amount so that the center has not moved, and one vertical guide is drawn

#### Scenario: With Alt no size is matched
- **WHEN** the user drags the right handle of a bar with Alt held so that its width would be 4 document units away from the width of another bar, with no alignment line that close
- **THEN** the width stops where the pointer puts it and no dimension marker is drawn

#### Scenario: With Shift no size is matched
- **WHEN** the user drags the bottom right handle of a bar with Shift held so that its width would be within the threshold of the width of another bar
- **THEN** the bar keeps its ratio and no dimension marker is drawn

#### Scenario: The minimum size wins over the guides
- **WHEN** the user drags the bottom handle of a post-it toward a bar that is 40 document units high, so that the height the pointer gives is within the threshold of 40, below the minimum height of 60 of the post-it
- **THEN** the post-it stops at 60 document units high, and no dimension marker is drawn

### Requirement: The guides are drawn while the gesture runs

The system SHALL draw a guide as a line of one screen pixel, in the magenta `#ff2d95`, running from the farthest to the nearest extent of the shapes it relates on the cross axis, plus a margin of 8 screen pixels at each end, above the shapes and below the selection outline, and ignoring every pointer event so that a press never lands on a guide. Several guides SHALL be drawn together. A size match SHALL be drawn as a dimension marker on both shapes: a line along the edge of each shape with an end tick at each end, in the same colour and of one screen pixel too. The guides and the markers SHALL exist only while a move or a resize gesture runs: they SHALL disappear on the release of the pointer, on Escape, and when the guides setting is off. The page SHALL draw what the core returns and SHALL decide no alignment itself.

#### Scenario: A guide is one magenta screen pixel
- **WHEN** a move draws a guide
- **THEN** the guide is a line drawn with a stroke of one screen pixel in `#ff2d95`

#### Scenario: A guide is one screen pixel wide at every zoom
- **WHEN** the camera is at 400 % and a move draws a guide
- **THEN** the guide is still one screen pixel wide, whatever the zoom

#### Scenario: A guide spans the two shapes and a margin of 8 pixels
- **WHEN** a vertical guide joins two bars whose boxes span 100 to 240 document units on the vertical axis at 100 %
- **THEN** the guide runs from 92 to 248 document units, 8 screen pixels beyond each shape

#### Scenario: The guides are drawn above the shapes and below the selection outline
- **WHEN** a move with a selection draws a guide
- **THEN** the guide is drawn over the shapes and under the selection outline in the drawing order

#### Scenario: The guides are not hit by the pointer
- **WHEN** a move draws a guide
- **THEN** the drawing of the guides ignores pointer events, so that a press never hits a guide

#### Scenario: Guides vanish on release
- **WHEN** the user drags a shape to an alignment, so that a guide is drawn, and releases the pointer
- **THEN** no guide is drawn and the shape stays at the aligned position

#### Scenario: Escape removes the guides
- **WHEN** the user drags a shape to an alignment, so that a guide is drawn, and presses Escape before releasing
- **THEN** no guide is drawn and the shape is back at the position it had before the gesture
