# Spec Delta

## ADDED Requirements

### Requirement: A created Base is placed beside the Bases it would overlap

The system SHALL, when the non-overlap rule is enabled and the user creates a Base whose footprint would overlap the footprint of another Base, place the new Base beside the Bases it would overlap, with a gap of at least the creation padding (16 document units) between its footprint and theirs. The footprint of an existing Base is its outline plus all its members, including parts that overhang (B2 in `unfix/17-regles-implicites.md`). The new Base SHALL be moved away from the center of the footprint it would overlap, along the line from that center to the click, as little as it takes to be free, so that it appears close to where the user clicked. No existing shape SHALL move. When the rule is disabled, or the click point is free, the Base SHALL be created centered on the click. A shape that is not a Base SHALL always be created centered on the click, over a Base or not, because only Bases are subject to the rule. The padding applies to creation only: dragging keeps stopping at exact contact.

#### Scenario: A Base created in free space is centered on the click
- **WHEN** the user arms the Base tool and clicks a point where the new Base would touch no other Base
- **THEN** the new Base is centered on the click

#### Scenario: A Base created over another is placed beside it
- **WHEN** the user arms the Base tool and clicks a point inside another Base
- **THEN** the new Base does not overlap that Base, and the other Base has not moved

#### Scenario: The gap is the padding
- **WHEN** the user clicks inside another Base, level with its center and to the right of it, so that the new Base is placed beside it
- **THEN** the gap between the two outlines is at least 16 and less than 17 document units

#### Scenario: The new Base is pushed away from the Base it would overlap
- **WHEN** the user clicks inside another Base, to the right of its center
- **THEN** the new Base is placed to the right of that Base

#### Scenario: Overhanging members count
- **WHEN** a Base has a Crew bar member that extends beyond its outline, and the user creates a Base at a point that is outside the outline but inside the overhanging part
- **THEN** the new Base does not overlap the member and keeps the gap

#### Scenario: Several Bases in the way
- **WHEN** the user clicks a point where the new Base would overlap two Bases at once
- **THEN** the new Base overlaps neither of them, and keeps the gap from both

#### Scenario: With the rule off a Base is created where clicked
- **WHEN** the user turns the non-overlap switch off, arms the Base tool and clicks inside another Base
- **THEN** the new Base is centered on the click and overlaps the other Base

#### Scenario: Other shapes may overlap a Base
- **WHEN** the rule is on and the user creates a Crew bar and a Turf by clicking inside a Base
- **THEN** both are centered on their clicks

#### Scenario: Dragging still stops at contact
- **WHEN** the user drags a Base against another one after creating Bases
- **THEN** the dragged Base stops at exact contact, with no padding
