# Spec Delta

## MODIFIED Requirements

### Requirement: A post-it is a free shape

The system SHALL treat the Post-it as the only free shape of the board (see `shape-definitions`): the only kind that is neither a container nor can be contained, hit on its whole surface, with no parent, no members and no footprint, drawn in front of every other kind. A post-it SHALL move, be selected, be deleted and be created like the other shapes, and the Base non-overlap rule SHALL NOT apply to it.

#### Scenario: A post-it moves alone over a Base
- **WHEN** a post-it lies over a Base with members and the user drags the post-it
- **THEN** only the post-it moves, it follows the pointer without stopping, and the Base and its members do not move

#### Scenario: A post-it stays in front
- **WHEN** a post-it is created over a Crew bar and a Turf
- **THEN** the post-it is drawn in front of both, and a click on the overlapping area selects the post-it

#### Scenario: Delete removes a selected post-it
- **WHEN** a post-it is selected and the user presses Delete
- **THEN** the post-it is removed from the document and from the drawing
