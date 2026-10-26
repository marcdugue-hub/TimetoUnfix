# Spec Delta

## MODIFIED Requirements

### Requirement: Every kind has a definition

The system SHALL describe each kind of shape by one definition holding whether it is a container, whether it can be contained and how it is hit, its geometric primitive, its layer rank, its default size, its style, the key of its name, whether it carries text (and then how the text is fitted, where it sits relative to the shape, inside it or under it, whether it is rich or plain, and whether it has a second layout: an auto mode with a fixed font whose height follows the wrapped text, and the range of fitted font sizes that a shape of the kind may enter instead), whether it has a pictogram (and then which one, how large and where it is anchored), whether it is an avatar (and then its default face and the look of its discs), whether it casts a shadow (and then whether only when the shape carries a fill, see `shape-shadows`) and whether it can be resized (and then its minimum size). A kind SHALL be a container when the shapes drawn inside it, in front of it, are contained by it: the four Bases, the Turf, the seven Crews and the ten Forums are, and every other kind is not. A kind SHALL be able to be contained when a parent may be given to it: every kind can, except the Post-it, which stays an annotation layer that follows nobody. A kind SHALL be hit inside its closed outline when it is a Base, and on its whole surface otherwise. Containing and being contained SHALL be independent: a Crew contains the avatars and the text drawn on it and is itself contained by the Base or the Turf drawn under it. The system SHALL hit-test, draw, layer, edit and constrain shapes from their definition and not from the name of the kind, so that adding a kind requires a new definition and no change to the rules of interaction, whether the new kind contains, is contained, both or neither. The palette SHALL list the defined kinds in layer order, back to front, grouped by family (see `icon-toolbar`).

#### Scenario: The palette lists the defined kinds
- **WHEN** the board is opened
- **THEN** the palette shows one tile for each of the four Bases, the ten Forums, the Turf, the seven Crews, the avatar, the Post-it and the free text, in that order of families, 25 in all

#### Scenario: A free shape is hit on its whole surface
- **WHEN** the user clicks the middle of a Post-it, which is the only free kind, away from its edge
- **THEN** the Post-it becomes the only selected shape

#### Scenario: A Turf is hit on its whole surface
- **WHEN** the user clicks the middle of a Turf, away from its edge
- **THEN** the Turf becomes the only selected shape

#### Scenario: A container is hit inside its outline
- **WHEN** the user clicks the middle of the ellipse of a Base, away from its members
- **THEN** the Base becomes the only selected shape

#### Scenario: A Turf contains the shapes drawn inside it
- **WHEN** a Turf holds a Crew bar and the user drags the Turf
- **THEN** the Crew bar moves with the Turf

#### Scenario: A free shape carries no members and has no footprint
- **WHEN** the user drags a Post-it, which contains nothing, across a Base
- **THEN** the Post-it follows the pointer without stopping, and the Base does not move

#### Scenario: A free shape moves alone
- **WHEN** a Post-it lies over a Base that has members and the user drags the Post-it
- **THEN** only the Post-it moves

#### Scenario: A contained shape moves without its container
- **WHEN** a Turf holds a Crew bar and the user drags the Crew bar
- **THEN** only the Crew bar moves, and the Turf stays in place

#### Scenario: The Post-it is the only kind that can have no parent
- **WHEN** the user creates a Post-it with its center inside a Crew that lies inside a Base
- **THEN** the Post-it has no parent

#### Scenario: Only the kinds that carry text open for editing
- **WHEN** the user double clicks, in turn, the outline of a Base, a Turf, a Crew, a Forum, an avatar, a post-it and a free text
- **THEN** each of them opens for editing, since every kind of the table now carries text

#### Scenario: A new kind needs no new rule
- **WHEN** the user creates a Capability Crew inside a Base, selects it, and drags it
- **THEN** it is selected and moved like a Value Stream Crew, and it moves with the Base

#### Scenario: The avatar is a new kind with no new rule
- **WHEN** the user creates an avatar inside a Base, selects it, and drags it
- **THEN** it is selected and moved like a Crew, and it moves with the Base

#### Scenario: The free text follows the two layout modes of its definition
- **WHEN** the user creates a free text and types a word, then drags its bottom handle
- **THEN** the first drawing uses the fixed font size of 16 with the height of the wrapped text, and the second uses a fitted font size between 8 and 72, as the definition of the kind says
