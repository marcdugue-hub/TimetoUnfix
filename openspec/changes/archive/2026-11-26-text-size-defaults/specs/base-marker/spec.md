## ADDED Requirements

### Requirement: The name of a marker follows the Base marker names size of the document

The name below the ring of a marker (B4 in `unfix/17-regles-implicites.md`) that holds no size of its own SHALL be drawn at the size the document gives to the Base marker names (see "The document gives a text size to each family of elements" in `text-style`), and at 8 when the document gives none; the size of the Base and Turf titles SHALL NOT apply to it. The same Base drawn as a Base SHALL take the size of the Base and Turf titles instead, so that the family follows the mode of the shape and not its kind (see "The mode is a function of the box and nothing is stored"). At a size of the family, the name SHALL be one plain line centred under the ring, drawn beyond both sides of its field when it is wider, visible and never cut, and the marker SHALL keep its 64 by 64 box.

#### Scenario: Marker names at 12 are drawn at 12
- **WHEN** a Base named "Sales" is drawn as a marker, and the user sets the Base marker names size to 12 and the Base and Turf titles size to 20 in the Properties dialog and presses Apply
- **THEN** "Sales" is drawn at 12 under the ring and the marker is still 64 by 64

#### Scenario: Enlarging a marker gives it the title size
- **WHEN** the Base marker names size is 12, the Base and Turf titles size is 20, and the user enlarges the marker "Sales" back to a Base from the Base toolbar
- **THEN** "Sales" is drawn at 20 in the label of the Base
