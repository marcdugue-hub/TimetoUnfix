# Spec Delta

## ADDED Requirements

### Requirement: An image keeps the ratio of its picture when it is resized

The system SHALL let the user resize an image with the eight handles of this spec under one rule: the box of an image keeps the ratio it has when the gesture begins, width over height, which is the ratio of its picture unless an earlier resize changed it (it never does, since the ratio is kept). A corner handle SHALL keep the opposite corner in place and give the box the size asked along its diagonal, with the ratio kept; a left or right edge handle SHALL keep the opposite edge in place, give the box the width asked and grow the height equally on both sides of its vertical center; a top or bottom edge handle SHALL keep the opposite edge in place, give the box the height asked and grow the width equally on both sides of its horizontal center. The ratio is kept with or without Shift, and Alt SHALL still resize about the center. The minimum size SHALL be 24 on the shorter side, so that the longer side is at least 24 times the ratio of the picture; there SHALL be no maximum. The resize SHALL be one undo step and Escape SHALL cancel it like any resize. The size commands of `selection-composition` (same width, same height) SHALL leave an image as they leave an avatar or a star, so that no command changes its ratio. The picture SHALL fill the box. An image SHALL keep its size when the Base that holds it is scaled by a resize of that Base, as an avatar does, and SHALL stay a member of that Base. The rule is read from the definition of the kind and not from its name (see `shape-definitions`).

#### Scenario: A corner handle keeps the ratio
- **WHEN** the user drags the bottom right handle of an image of 200 by 100 by 40 pixels to the right and 10 down at 100 % zoom
- **THEN** the image is twice as wide as high, its top left corner has not moved, and its width is larger than 200

#### Scenario: A side handle keeps the ratio
- **WHEN** the user drags the right handle of an image of 200 by 100 by 20 pixels to the right
- **THEN** the image is 220 wide and 110 high, its left edge has not moved and its vertical center has not moved

#### Scenario: A top or bottom handle keeps the ratio
- **WHEN** the user drags the bottom handle of an image of 200 by 100 by 10 pixels down
- **THEN** the image is 220 wide and 110 high, its top edge has not moved and its horizontal center has not moved

#### Scenario: Shift changes nothing
- **WHEN** the user drags the bottom right handle of an image of 200 by 100 with Shift held, and then again without it
- **THEN** the two results are equal

#### Scenario: Alt resizes about the center and keeps the ratio
- **WHEN** the user drags the bottom right handle of an image of 200 by 100 by 40 pixels to the right with Alt held
- **THEN** the center of the image has not moved and the image is twice as wide as high

#### Scenario: An image stops at 24 on its shorter side
- **WHEN** the user drags the bottom right handle of an image of 200 by 100 far towards its top left corner
- **THEN** the image is 48 by 24 and its top left corner has not moved

#### Scenario: A square image stops at 24 by 24
- **WHEN** the user drags the bottom right handle of an image of 100 by 100 far towards its top left corner
- **THEN** the image is 24 by 24

#### Scenario: Resizing an image is one undo step
- **WHEN** the user enlarges an image with a handle, presses undo once, then redo once
- **THEN** the image is back at its former size after the undo and at the enlarged size after the redo

#### Scenario: Escape cancels the resize of an image
- **WHEN** the user presses a handle of an image, moves the pointer, and presses Escape
- **THEN** the image has its former size and the history holds no new step

#### Scenario: A size command leaves an image as it is
- **WHEN** the user selects a Crew bar and Shift-clicks an image of 200 by 100, then presses "Same width"
- **THEN** the image is still 200 by 100 and the Crew bar has not changed

#### Scenario: An image keeps its size when its Base is resized
- **WHEN** a Base holds an image of 200 by 100 and the user enlarges the Base with a corner handle
- **THEN** the image is still 200 by 100 and is still a member of the Base

#### Scenario: The picture fills the resized box
- **WHEN** the user enlarges an image with a handle
- **THEN** the picture is drawn on the whole box of the image with the ratio of the box
