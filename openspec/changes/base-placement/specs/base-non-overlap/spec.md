# Spec Delta

## MODIFIED Requirements

### Requirement: A created Base is placed beside the Bases it would overlap

The system SHALL, when the non-overlap rule is enabled and the user creates a Base whose footprint would overlap the footprint of another Base, place the new Base to the right of the Bases it would overlap, with its top edge on the top edge of the footprint of the first Base it would overlap — the Base drawn first among those it overlaps — and with a gap of 16 document units between its footprint and theirs. The footprint of an existing Base is its outline plus all the shapes it contains, at every depth, including parts that overhang (B2 in `unfix/17-regles-implicites.md`). When that place would bring the new Base closer than the gap to another Base, the new Base SHALL move further right along the same top line, to the first place where no Base is closer than the gap, and SHALL keep the top edge it was given. The group of shapes moved as one rigid body — a pasted or a duplicated group that holds a Base, see `clipboard` — SHALL follow the same rule, with the top edge of the whole group on the top edge of the footprint of the first Base it would overlap. No existing shape SHALL move. When the rule is disabled, or the click point is free, the Base SHALL be created centered on the click. A shape that is not a Base SHALL always be created centered on the click, over a Base or not, because only Bases are subject to the rule. The gap applies to creation only: dragging keeps stopping at exact contact. The magnet of `grid-snap` SHALL NOT override this placement: the created Base SHALL keep the gap and its top edge and MAY be off the grid.

#### Scenario: A Base created in free space is centered on the click
- **WHEN** the user arms the Base tool and clicks a point where the new Base would touch no other Base
- **THEN** the new Base is centered on the click

#### Scenario: A Base created over another is placed beside it
- **WHEN** the user arms the Base tool and clicks a point inside another Base
- **THEN** the new Base stands to the right of that Base, with a gap of 16 document units from its outline, its top edge on the top edge of that Base's footprint, and the other Base has not moved

#### Scenario: The gap is the padding
- **WHEN** the user clicks inside another Base, level with its center and to the right of it, so that the new Base is placed beside it
- **THEN** the gap between the two outlines is at least 16 and less than 17 document units

#### Scenario: The new Base is pushed away from the Base it would overlap
- **WHEN** the user clicks inside another Base, to the left of its center
- **THEN** the new Base is placed to the right of that Base, never to its left

#### Scenario: Several Bases in the way
- **WHEN** two Bases stand side by side, and the user arms the Base tool and clicks inside the left one, near the edge the two share, so that the new Base would overlap both
- **THEN** the new Base stands to the right of the second Base, with the gap, and its top edge is on the top edge of the footprint of the left Base it overlapped first

#### Scenario: Overhanging members count
- **WHEN** a Base has a Crew bar member that extends beyond its outline, and the user creates a Base at a point that is outside the outline but inside the overhanging part
- **THEN** the new Base stands to the right of the member, with the gap from the member and from the outline

#### Scenario: The top line counts an overhanging member
- **WHEN** a Base holds a Crew bar that extends above its outline, and the user creates a Base inside the outline
- **THEN** the new Base's top edge is on the top edge of the bar, above the top of the outline, and its gap from the Base is the padding

#### Scenario: A nested overhang counts for a created Base
- **WHEN** a Base holds a Turf whose Crew bar extends beyond the outline, and the user creates a Base inside that overhanging part
- **THEN** the new Base keeps the gap from the Crew bar

#### Scenario: With the rule off a Base is created where clicked
- **WHEN** the user turns the non-overlap switch off, arms the Base tool and clicks inside another Base
- **THEN** the new Base is centered on the click and overlaps the other Base

#### Scenario: Other shapes may overlap a Base
- **WHEN** the rule is on and the user creates a Crew bar and a Turf by clicking inside a Base
- **THEN** both are centered on their clicks

#### Scenario: Dragging still stops at contact
- **WHEN** the user drags a Base against another one after creating Bases
- **THEN** the dragged Base stops at exact contact, with no padding

#### Scenario: The placement wins over the magnet
- **WHEN** the magnet is on and the user creates a Base at a point inside another Base
- **THEN** the new Base keeps the gap of the creation padding from the other Base and its top edge is on the top edge of its footprint, even though that place is off the grid
