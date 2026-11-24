## ADDED Requirements

### Requirement: The labels of the unFIX shapes take an imposed text size

The system SHALL let the label of every unFIX shape that carries one — the four Base types, the four Turf types (and the old Turf kind), the seven Crew types and the ten Forum types — and the name of a Base drawn as a marker (see `base-marker`) hold an imposed text size (see `text-style`). A label at an imposed size SHALL be drawn at that size and SHALL NOT be fitted to its area; when it does not fit, it SHALL be drawn **beyond the box of its label and beyond the shape, visible and never clipped**, on the board and in the exports, and the shape SHALL keep its size, its fill, its outline, its pictogram, which keeps its fixed size (V5 in `unfix/02-lire-le-schema.md`), and its place in the layering (L1 to L11 in the same file). The editor SHALL encode no rule on the size of a label: the norm gives the label its place (V4) and leaves its content to the client (V11), and establishes no size, so every size from 6 to 200 is allowed for every kind and no warning is shown.

#### Scenario: A Crew label at 30 overflows its box visibly and is not clipped
- **WHEN** a Value Stream Crew of 452 by 44 holds the label "Payments and invoicing" and the user gives it the size 30
- **THEN** the label is drawn at 30, the part of it that lies below the bottom edge of the Crew is drawn and visible, the Crew is still 452 by 44, and its pictogram keeps its size

#### Scenario: A Forum label at an imposed size keeps the double outline
- **WHEN** a Regional Forum holds the label "Europe" and the user gives it the size 40
- **THEN** "Europe" is drawn at 40, the Forum keeps its white card, its double outline and its size

#### Scenario: The name of a Base marker takes an imposed size
- **WHEN** a Base named "Sales" is drawn as a marker and the user gives it the size 12
- **THEN** "Sales" is drawn at 12 under its ring, whole and visible, and the marker is still 64 by 64
