# Spec Delta

## MODIFIED Requirements

### Requirement: Every kind has a definition

The system SHALL describe each kind of shape by one definition holding its role, its geometric primitive, its layer rank, its default size, its style, the key of its name, whether it carries text (and then how the text is fitted, where it sits relative to the shape, inside it or under it, and whether it is rich or plain), whether it has a pictogram (and then which one, how large and where it is anchored), whether it is an avatar (and then its default face and the look of its discs) and whether it can be resized (and then its minimum size). The role SHALL be one of three: a container (a Base: hit by its outline, carries members, owns a footprint), a member (hit on its whole surface, belongs to a Base, adds to that Base's footprint), or free (hit on its whole surface, no parent, no footprint). A kind whose text sits under the shape SHALL add the box of that text as it is drawn to its hit area while the shape has a text, and only then; the page measures the drawn text and reports its width and height to the system, which never lays text out itself. The system SHALL hit-test, draw, layer, edit and constrain shapes from their definition and not from the name of the kind, so that adding a kind requires a new definition and no change to the rules of interaction. The palette SHALL list the defined kinds in layer order, back to front, grouped by family (see `icon-toolbar`).

#### Scenario: The palette lists the defined kinds
- **WHEN** the board is opened
- **THEN** the palette shows one tile for each of the four Bases, the ten Forums, the Turf, the seven Crews, the avatar and the Post-it, in that order of families, 24 in all

#### Scenario: A free shape is hit on its whole surface
- **WHEN** the user clicks the middle of a Turf, away from its edge
- **THEN** the Turf becomes the only selected shape

#### Scenario: A free shape carries no members and has no footprint
- **WHEN** the user drags a Turf across a Base
- **THEN** the Turf follows the pointer without stopping, and the Base does not move

#### Scenario: A free shape moves alone
- **WHEN** a Turf lies over a Base that has members and the user drags the Turf
- **THEN** only the Turf moves

#### Scenario: Only the kinds that carry text open for editing
- **WHEN** the user double clicks, in turn, the outline of a Base, a Turf, a Crew, a Forum, an avatar and a post-it
- **THEN** each of them opens for editing, since every kind of the table now carries text

#### Scenario: A new kind needs no new rule
- **WHEN** the user creates a Capability Crew inside a Base, selects it, and drags it
- **THEN** it is selected and moved like a Value Stream Crew, and it moves with the Base

#### Scenario: The avatar is a new kind with no new rule
- **WHEN** the user creates an avatar inside a Base, selects it, and drags it
- **THEN** it is selected and moved like a Crew, and it moves with the Base
