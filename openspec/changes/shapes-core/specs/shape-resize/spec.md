## MODIFIED Requirements

### Requirement: Modifier keys while resizing

The system SHALL keep the aspect ratio of the shape while Shift is held and a corner handle is dragged; the dragged corner SHALL follow the pointer along the diagonal. A kind whose definition states a canonical proportion (the four free shapes of `shapes`) SHALL instead be given that proportion while Shift is held on a corner, whatever ratio its box had at the press: Shift **forces** the proportion of these kinds, the width being the larger of the width and the height that the pointer gives, the height times the proportion, and the height the width divided by the proportion (see "Shift forces the canonical proportion on a corner while resizing" in `shapes`). The system SHALL resize about the center of the shape while Alt is held, so that the opposite side moves by the same amount in the other direction. Shift and Alt together SHALL do both. Shift SHALL have no effect on an edge handle. The modifier keys SHALL be read at every pointer move, so that pressing or releasing one in the middle of the drag changes the result from then on.

#### Scenario: Shift keeps the ratio
- **WHEN** the user drags the bottom right handle of a 200 by 100 post-it 100 pixels to the right and 10 down with Shift held
- **THEN** the post-it keeps the ratio 2 to 1 and its top left corner has not moved

#### Scenario: Alt resizes from the center
- **WHEN** the user drags the right handle of a post-it 40 pixels to the right with Alt held
- **THEN** its width grows by 80 and its center has not moved

#### Scenario: Shift and Alt together
- **WHEN** the user drags a corner handle with Shift and Alt held
- **THEN** the ratio is kept and the center has not moved

#### Scenario: Shift has no effect on an edge
- **WHEN** the user drags the bottom handle 50 pixels down with Shift held
- **THEN** the height grows by 50 and the width has not changed

#### Scenario: A modifier pressed in the middle applies from then on
- **WHEN** the user drags a corner handle, presses Shift while still dragging, and releases the pointer
- **THEN** the final size has the ratio of the shape before the drag

#### Scenario: Shift forces the proportion of a free shape
- **WHEN** the user drags the bottom right handle of a 160 by 100 rectangle 40 pixels to the right and 10 down with Shift held
- **THEN** the rectangle is 200 by 200, a square, and its top left corner has not moved, while a 200 by 100 post-it dragged the same way keeps the ratio 2 to 1
