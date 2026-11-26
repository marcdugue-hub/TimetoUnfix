## ADDED Requirements

### Requirement: A definition names the text size family of its kind

The definition of a kind SHALL name the **text size family** of its text (see "The document gives a text size to each family of elements" in `text-style`), one of eleven: avatar names, Base marker names, Base and Turf titles, Crew titles, Forum titles, Post-its, free texts, free shapes, connector labels, frame names and legend. The four Base types, the four Turf types and the old Turf kind SHALL name the Base and Turf titles; the seven Crews, the Capability Crew included, the Crew titles; the ten Forums the Forum titles; the four avatar kinds and the old Smiling avatar kind the avatar names; the Post-it the Post-its; the free text the free texts; the oval, the rectangle, the diamond and the triangle the free shapes; the connector the connector labels; the frame the frame names; and the legend the legend. The marker part of the four Base types SHALL name the Base marker names, the family of the name drawn below the ring of a marker (see `base-marker`). Every kind that carries text, the frame and the legend SHALL name a family, and no other kind SHALL name one: the four Investment Horizon stars, the lifecycle badge, the four teaming options, the image and the card name none, so that 40 of the 51 kinds name a family. The system SHALL find the family of an element from the definition of its kind and from its mode, never from the name of its kind, so that a new kind that carries text is one new row with its family and needs no change to the rules.

#### Scenario: Every kind with text has a family
- **WHEN** the board is opened and the definitions are read
- **THEN** every kind whose definition carries text, the frame and the legend name a family, the other kinds name none, 40 kinds name one, and every Base type names the Base marker names for its marker

#### Scenario: The Capability Crew is a Crew title
- **WHEN** the definitions are read
- **THEN** the Capability Crew and the Governance Crew name the Crew titles, and the Regional Forum names the Forum titles
