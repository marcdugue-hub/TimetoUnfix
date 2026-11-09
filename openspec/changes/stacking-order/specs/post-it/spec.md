## MODIFIED Requirements

### Requirement: A post-it is a free shape

The system SHALL treat the Post-it as the only free shape of the board (see `shape-definitions`): the only kind that is neither a container nor can be contained, hit on its whole surface, with no parent, no members and no footprint, drawn in the free stack of `stacking-order`, in front of every unFIX element; among the free elements its place is the one the document holds, which the user changes with the commands of `stacking-order`, and a new post-it goes on top of the free stack. A post-it SHALL move, be selected, be deleted and be created like the other shapes, and the Base non-overlap rule SHALL NOT apply to it.

#### Scenario: A post-it moves alone over a Base
- **WHEN** a post-it lies over a Base with members and the user drags the post-it
- **THEN** only the post-it moves, it follows the pointer without stopping, and the Base and its members do not move

#### Scenario: A post-it stays in front
- **WHEN** a post-it is created over a Crew bar and a Turf
- **THEN** the post-it is drawn in front of both, and a click on the overlapping area selects the post-it

#### Scenario: A post-it can be sent below an image
- **WHEN** a post-it lies over an image that it overlaps and the user selects the post-it and presses `[`
- **THEN** the post-it is before the image in the paint order, it is still after every unFIX shape, and a click on the overlapping area selects the image

#### Scenario: Delete removes a selected post-it
- **WHEN** a post-it is selected and the user presses Delete
- **THEN** the post-it is removed from the document and from the drawing
