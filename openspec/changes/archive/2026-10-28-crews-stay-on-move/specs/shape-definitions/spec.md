## ADDED Requirements

### Requirement: A definition says whether a kind is a Crew or a Forum for the carrying rule

The system SHALL hold, in the role of the definition of every kind, whether the kind is a Crew or a Forum for the carrying rule, that is a kind that neither carries a Crew or a Forum nor is carried by one: the seven Crews and the ten Forums SHALL say so, and the four Bases, the four Turf types, the old Turf kind, the four avatars, the Post-it and the free text SHALL not. The rule "A Crew or a Forum leaves the Crews and Forums it holds in place" of `board-interaction` SHALL read this property of the role and SHALL NOT read the key or the name of a kind, so that a new kind of that class is a new row of the table and no change to a rule. The property is data of the table: it SHALL NOT be written in a document or in a file.

#### Scenario: Every Crew and every Forum says it
- **WHEN** the board is opened
- **THEN** the definitions of the seven Crews and of the ten Forums carry the property, and no other of the 32 definitions does

#### Scenario: A kind of the class leaves its inner Crews in place
- **WHEN** a Forum of the table is dragged over a Crew bar it holds
- **THEN** the Crew bar has not moved, whichever of the ten Forums it is

#### Scenario: The property is not in the file
- **WHEN** a document that holds a Crew bar and a Forum is saved and opened
- **THEN** the document of the new window holds the same shapes and the same fields as before, and no field says that a kind is a Crew or a Forum
