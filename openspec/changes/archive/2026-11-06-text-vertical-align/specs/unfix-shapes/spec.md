## ADDED Requirements

### Requirement: The labels of the unFIX shapes can be aligned vertically, top by default

The system SHALL let the user choose the vertical alignment of the label (see "The vertical alignment belongs to the shape and not to its text" in `text-style`) of every unFIX shape that carries a label: the four Base types, the four Turf types (and the old Turf kind that old files still hold, see `document-file`), the seven Crew types and the ten Forum types, and SHALL give each of them **top** as its default, which is the place its label has always had (V4 and "The label is anchored at the top and avoids the pictogram" in `shape-icons`). A kind SHALL get the choice from its definition and not from its key (see `shape-definitions`), so that a kind added later has it as soon as its definition says so. The choice SHALL change nothing else of the shape: not its type, its fill, its orientation, its size, its pictogram or its place in the layering (L1 to L11 in `unfix/02-lire-le-schema.md`). The editor SHALL encode no rule on where a label should sit: the norm establishes no spacing or alignment rule, so every value is allowed for every kind. A new unFIX shape of any of these kinds SHALL be created with no vertical alignment.

#### Scenario: Every label kind draws its label at the top by default
- **WHEN** a shape of each of the 25 label kinds is made with the palette and the type buttons of the Base and Turf toolbars, with a label and no choice of alignment
- **THEN** the first line of each label starts at the top of the default area of its kind, and the document holds no vertical alignment for any of them

#### Scenario: Every label kind accepts the three values
- **WHEN** the user gives a Fully Integrated Base, a Business Unit Turf, a Platform Crew and a Technological Forum, in turn, the middle then the bottom alignment
- **THEN** each label is drawn lower after each choice and each shape keeps its kind, its size and its place in the paint order

#### Scenario: Choosing the alignment keeps the look of the kind
- **WHEN** the user gives a Facilitation Crew and a Capability Crew the bottom alignment
- **THEN** their fills, their outlines, their pictograms and their white labels are unchanged

#### Scenario: The vertical bars and the Forums align inside their own area
- **WHEN** the user gives an Experience Crew and a Regional Forum, each holding a label, the bottom alignment
- **THEN** each label ends above the disc of its pictogram, at the bottom of the default area of its kind
