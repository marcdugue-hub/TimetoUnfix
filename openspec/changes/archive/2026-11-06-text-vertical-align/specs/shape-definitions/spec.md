## ADDED Requirements

### Requirement: A definition says whether the text of a kind offers a vertical alignment

The system SHALL say, in the definition of each kind that carries text, whether the vertical alignment of that text can be chosen and what its default is, as an optional part of the text specification of the kind (see "Every kind has a definition"): absent means that the kind offers no choice, present holds the default among **top**, **middle** and **bottom**. The Base, the Turf (the old kind included), the Crew and the Forum kinds SHALL say **top**; the Post-it, the free text and the name of an avatar SHALL say nothing. The rules that read the choice — the command, the toolbar control, the placement of the text, the export — SHALL read this part of the definition and never the key of a kind, so that a new kind offers the choice by adding that part to its row and by no other change. A kind that carries no text SHALL say nothing. The definition SHALL be data only: it SHALL hold no placement rule, which lives with the text box.

#### Scenario: The label kinds opt in with top
- **WHEN** the definitions of the four Base types, the four Turf types and the old Turf kind, the seven Crew types and the ten Forum types are read
- **THEN** each text specification says that the vertical alignment can be chosen and that its default is top

#### Scenario: The kinds whose height follows their text do not opt in
- **WHEN** the definitions of the Post-it, the free text and the four avatar kinds are read
- **THEN** none of their text specifications says that the vertical alignment can be chosen

#### Scenario: A kind opts in by its row alone
- **WHEN** a test table holds a new kind that carries text and says in its row that it offers the vertical alignment with the default middle
- **THEN** the command accepts the three values for a shape of that kind, the text toolbar of the shape shows the group, and the shape with no choice is drawn with the middle default, with no other change in the code

#### Scenario: A kind that carries no text offers none
- **WHEN** the definitions of the stars, the lifecycle badge, the image, the card and the legend are read
- **THEN** none of them offers a vertical alignment
