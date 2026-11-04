# Spec Delta

## ADDED Requirements

### Requirement: The box of the export follows the turned outline

The system SHALL compute the box of the export (see `export`) from the turned outline of a Post-it and of a free text, and nothing else of theirs: the four corners of the box turned by the angle about its centre, not the axis-aligned box the shape has before it turns. A turned shape whose turned outline reaches beyond the other shapes SHALL therefore widen or heighten the box on the side where it reaches, and a turned shape SHALL never be cut by the box. An angle that a file gives a shape of a kind that does not rotate SHALL NOT change the box, as it changes no other rule (see "Only a Post-it and a free text rotate"). The turned shape SHALL be drawn in the file turned by its angle about its centre, with its text turned with it, as the board draws it.

#### Scenario: A turned Post-it widens the box
- **WHEN** the document holds one 200 by 200 Post-it, and the box of an SVG export is read, then the Post-it is turned to 45 degrees and the box is read again
- **THEN** the second box is about 83 units wider and about 83 units higher than the first, centered on the same point, and both keep a margin of 32 units around the outline

#### Scenario: A turned Post-it is not cut by the box
- **WHEN** a Post-it carries the angle 30 and the user exports an SVG
- **THEN** the four corners of the turned Post-it are inside the view box with at least 32 units to spare

#### Scenario: An angle on a Crew does not change the box
- **WHEN** a document that gives a Governance Crew the angle 30 is opened and an SVG is exported
- **THEN** the view box is the one of the upright Crew bar plus 32 units on each side
