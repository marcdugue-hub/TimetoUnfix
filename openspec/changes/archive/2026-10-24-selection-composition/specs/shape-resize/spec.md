# Spec Delta

## MODIFIED Requirements

### Requirement: The members of a Base are scaled with it

When a Base is resized while the member scaling setting is on (see below), the system SHALL scale every member of that Base with the same factors as the box of the Base: a factor of the new width to the old width, and a factor of the new height to the old height. The position of a member SHALL be taken relative to the box of the Base before the gesture and scaled by those factors, and its size SHALL be multiplied by them, so that a member keeps its place inside the Base and grows or shrinks with it. The same scaling SHALL apply when a composition command changes the width or the height of a Base (see `selection-composition`), with a factor of 1 on the side the command does not change, so that only the width, or only the height, of a member follows. An avatar, which cannot be resized (see `avatars`), SHALL keep its size and only its center SHALL follow the scale. A member SHALL never go below the minimum size of its kind: below it the member keeps that minimum size and its scaled center. The scaling SHALL be computed from the state at the start of the gesture at every pointer move, so that the members follow the pointer exactly and nothing of an earlier move sticks. The Base and its members SHALL be one gesture and one undo step (see `undo-redo`), and Escape SHALL restore all of them. A resize SHALL NOT create, delete or reparent a shape, and SHALL NOT change the paint order.

#### Scenario: Members grow with the Base
- **WHEN** the user drags the bottom right handle of a Base that holds a Platform Crew by 100 pixels to the right and 50 down at 100 % zoom
- **THEN** the Crew is wider and taller, its left and top edges have moved by the same factors as the Base box, and it is still a member of the Base

#### Scenario: Members keep their position relative to the Base
- **WHEN** the user doubles the width of a Base that holds a Crew bar inside it, aligned on its left side
- **THEN** the Crew starts at the same relative place inside the Base, and its width is doubled

#### Scenario: Shrinking the Base shrinks its members
- **WHEN** the user drags the bottom right handle of a Base that holds a Capability Crew towards the top left
- **THEN** the Crew is smaller than before and still lies inside the Base

#### Scenario: An avatar keeps its size and follows by its center
- **WHEN** the user doubles the width and the height of a Base that holds a 20 by 20 avatar
- **THEN** the avatar is still 20 by 20 and the distance from its center to the center of the Base is doubled

#### Scenario: A member stops at its minimum size
- **WHEN** the user shrinks a Base that holds a Crew bar far below the size of the Crew
- **THEN** the Crew is 40 by 40 and its center is at the scaled position

#### Scenario: Escape restores the Base and its members
- **WHEN** the user resizes a Base that holds a Crew, presses Escape, and releases
- **THEN** the Base and the Crew have the size and position they had before the gesture

#### Scenario: Members of another Base do not move
- **WHEN** the user resizes a Base while another Base holds members
- **THEN** the members of the other Base have not moved and have not changed size

#### Scenario: Same width scales the members of a Base horizontally
- **WHEN** the user presses "Same width" on a Base that is twice as wide as the reference and holds a Crew bar
- **THEN** the Crew bar is half as wide, its height has not changed, and its left edge has moved by the same factor as the Base

#### Scenario: With the member scaling off a composed resize keeps the members still
- **WHEN** the user turns the member scaling switch off and presses "Same width" on a Base that holds a Crew bar
- **THEN** the Base is as wide as the reference and the Crew bar has not moved and has not changed size
