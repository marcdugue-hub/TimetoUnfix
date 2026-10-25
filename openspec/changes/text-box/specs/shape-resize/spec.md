# Spec Delta

## ADDED Requirements

### Requirement: The text box of a shape scales with the shape

A text box held in fractions of its shape (see `text-box`) SHALL follow the shape when the shape is resized: the box SHALL keep its fractions, the opposite edge of the shape SHALL stay where it is, and the box SHALL have the same relative place and the same relative size in the new box, so that the text is fitted again at the new size and lies inside the box. The same SHALL hold for the members of a Base that are scaled with it (see "The members of a Base are scaled with it"): the text box of a member SHALL keep its fractions of that member, whatever scaling the resize gives the member. An avatar keeps its size when it is not resized, and its name box is held in document units, so its name box SHALL keep its offset from the disc when the avatar moves, when a Base that holds it is resized and when the camera moves. A shape resized down to its minimum size SHALL still hold its text box inside it, and a resized shape SHALL NOT lose, gain or move the text box of another shape. A resize of a shape SHALL NOT change the four numbers of its text box, and one undo of the resize SHALL give the shape its former size, with its text box unchanged.

#### Scenario: The label box of a resized Base scales
- **WHEN** the user moves the label box of a Base and then doubles the width of the Base with its right handle
- **THEN** the distance from the left edge of the Base to the left edge of the box is doubled, the box is twice as wide, the top edge of the Base has not moved, and the label is fitted again

#### Scenario: A member's label box scales with its Base
- **WHEN** a Base holds a Governance Crew whose label box was moved and the user doubles the width of the Base
- **THEN** the Crew is twice as wide and its label box is twice as wide at the same relative place in the Crew, and its label is fitted again

#### Scenario: The avatar name keeps its place when its Base is resized
- **WHEN** a Base holds an avatar whose name box was moved and the user doubles the width and the height of the Base
- **THEN** the avatar is still 20 by 20 and its name box is still at the same offset from its disc

#### Scenario: A shape narrowed keeps its box inside
- **WHEN** the user drags the bottom right handle of a Base that holds a long label far towards its top left corner
- **THEN** the Base is 40 by 40, the four fractions of its text box are unchanged, the box lies inside the Base and the label does not draw outside the box

#### Scenario: The fit follows the scaled box
- **WHEN** the user doubles the width of a Governance Crew whose label box holds a sentence of 10 words
- **THEN** the drawn font size of the label is larger than before the resize, and the whole text lies inside the box
