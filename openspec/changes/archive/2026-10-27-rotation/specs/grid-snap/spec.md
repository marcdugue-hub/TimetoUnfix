# Spec Delta

## MODIFIED Requirements

### Requirement: The magnet snaps to the nearest grid point

While the magnet setting is on, the system SHALL snap a gesture to the nearest grid point, with no distance threshold: on each axis independently, the value SHALL become the multiple of 20 closest to the unsnapped value. For a shape that carries an angle (see `rotation`), the value that lands on the grid SHALL be the top-left corner of the axis-aligned bounding box of its turned outline, as for the box of a shape that carries none, and the edges of a shape whose angle is not 0 SHALL NOT snap when it is resized. A snap SHALL be computed from the unsnapped pointer position of each pointer move, never accumulated, so that a shape follows the pointer in steps and does not drift. On an axis where an alignment guide applies (see `alignment-guides`), the magnet SHALL NOT snap, because the guide wins on that axis; on the other axis the magnet SHALL still snap, from the same unsnapped pointer. Commands that place or move shapes without a pointer gesture — a duplicate, a paste, a composition command (see `selection-composition`) and a keyboard nudge where the board offers one — SHALL NOT snap.

#### Scenario: A drag lands on the nearest grid point
- **WHEN** the magnet is on and the user drags a shape whose top-left is at (100, 100) by 13 pixels to the right and 7 pixels down at 100 % zoom
- **THEN** its top-left is at (120, 100), the nearest grid point on each axis

#### Scenario: The nearest point is chosen with no threshold
- **WHEN** the magnet is on and the user drags a shape whose top-left is at (103, 103) by 1 pixel to the right and 1 pixel down
- **THEN** its top-left is at (100, 100), the nearest grid point, although the pointer has moved only 1 pixel

#### Scenario: The snap is computed from the pointer and not accumulated
- **WHEN** the magnet is on, the shape starts on a grid point, and the user moves the pointer 6 pixels, then 18 pixels, then 6 pixels from the press before releasing at 100 % zoom
- **THEN** the top-left of the shape is back at its starting grid point, because the last pointer position is 6 units away and snaps to it

#### Scenario: A duplicate is not snapped
- **WHEN** the magnet is on and the user duplicates a shape whose top-left is on a grid point
- **THEN** the copy is 24 document units to the right and 24 down from the original, off the grid

#### Scenario: A paste is not snapped
- **WHEN** the magnet is on and the user pastes a shape with the pointer over the board
- **THEN** the pasted shape is placed where the paste puts it, with no snap to a grid point

#### Scenario: A composition command is not snapped
- **WHEN** the magnet is on and the user aligns a shape left on a reference whose left edge is not on a grid point
- **THEN** the shape takes the left edge of the reference, off the grid

#### Scenario: A guide wins over the magnet on its axis
- **WHEN** the magnet and the guides are on and the user drags a shape so that its left edge would land 4 document units from the left edge of another shape that is not on a grid point
- **THEN** the left edge is on the other shape's left edge, off the grid, and one vertical guide is drawn

#### Scenario: The magnet still snaps on the other axis
- **WHEN** the magnet and the guides are on and the user drags a shape so that a vertical guide applies on one axis while no alignment is within the threshold on the other axis
- **THEN** the aligned edge is on the guide line and the other coordinate is a multiple of 20

#### Scenario: The magnet lands the box of a turned shape on the grid
- **WHEN** the magnet is on, a Post-it carries the angle 30 and the user drags it by 13 pixels to the right and 7 pixels down at 100 % zoom
- **THEN** the top-left corner of the axis-aligned bounding box of its turned outline is at a multiple of 20 on both axes, and the Post-it has moved by the same offset as that box
