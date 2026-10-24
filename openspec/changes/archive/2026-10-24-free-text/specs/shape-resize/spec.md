# Spec Delta

## ADDED Requirements

### Requirement: The handles of a free text change its width or enter its fit mode

The system SHALL show the eight handles of `shape-resize` on a selected free text and SHALL treat them with the same threshold, modifier keys, Escape and arithmetic as for every resizable kind. The minimum size of a free text SHALL be 40 units wide and one line (20.8 units) high. The left and right middle handles SHALL change the width only and SHALL keep the layout mode (see `free-text`): in the auto mode the height is the wrapped text and follows the width, and in the fit mode the height is kept and the font is fitted again. The top, bottom and corner handles SHALL put the free text in the fit mode as the drag starts, and the box SHALL take the size the drag gives, its height raised to the text at the font size of 8 when the text needs it and never lowered. The change of mode SHALL be part of the same gesture, the same Escape and the same undo step as the resize. A free text whose height is the wrapped text SHALL NOT be described as fitted by a width drag.

#### Scenario: A selected free text shows eight handles
- **WHEN** the user selects a free text
- **THEN** eight handles are shown, four at the corners and four in the middle of the edges, each 8 screen pixels wide

#### Scenario: The width handle keeps the auto mode
- **WHEN** the user drags the right handle of an auto free text 100 pixels to the left and releases
- **THEN** its width is 100, its font size is still 16, and a text typed afterwards wraps and grows its height with no height handle dragged

#### Scenario: The height handle enters the fit mode
- **WHEN** the user drags the bottom handle of a free text 80 pixels down and releases
- **THEN** its height grows by 80 and its font size is fitted to the new box, larger than 16

#### Scenario: Shift keeps the ratio and enters the fit mode
- **WHEN** the user drags the bottom right handle of a 200 by 20.8 free text 100 pixels to the right and 41.6 down with Shift held
- **THEN** the free text keeps the ratio of 200 to 20.8 and it is in the fit mode

#### Scenario: Alt resizes a free text about its center
- **WHEN** the user drags the right handle of a 200 wide auto free text 40 pixels to the right with Alt held
- **THEN** its width grows by 80, its center has not moved, and its font size is still 16

#### Scenario: Escape cancels a free text resize and its mode
- **WHEN** the user drags the bottom handle of a free text, presses Escape, and then releases the pointer
- **THEN** the free text has the size and the font size it had before the drag, and its text wraps its height again as in the auto mode

#### Scenario: A free text stops at 40 wide
- **WHEN** the user drags the right handle of a free text far to the left of its left edge
- **THEN** the free text is 40 wide, its left edge has not moved, and it is not mirrored

#### Scenario: A small movement on a handle is a click
- **WHEN** the user presses the bottom handle of a free text and releases it after moving 3 pixels
- **THEN** the size and the layout mode of the free text have not changed and the history holds no new step
